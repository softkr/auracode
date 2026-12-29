import type { AgentMessage, StreamFn } from "@earendil-works/pi-agent-core";
import type { Api, AssistantMessage, Context, Message, Model, ToolResultMessage, UserMessage } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";

import { maskSecretsInMessages, maskSecretsInText } from "../../../src/pi-turn-runner/outbound-secret-mask.js";
import { projectAgentMessagesForModel } from "../../../src/pi-turn-runner/outbound-message-normalizer.js";
import { withOutboundSecretMask } from "../../../src/pi-turn-runner/llm.js";

// Fixture values are documented examples or obviously synthetic.
const OPENAI_STYLE_KEY = `sk-${"x".repeat(24)}`;
const GITHUB_TOKEN = `ghp_${"x".repeat(36)}`;
const AWS_KEY_ID = "AKIAIOSFODNN7EXAMPLE";
const JWT = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVP-mB92K27uhbUJU1p1r";
const VISA_TEST_NUMBER = "4111 1111 1111 1111";
const LUHN_INVALID_NUMBER = "4111 1111 1111 1112";

describe("maskSecretsInText", () => {
  it.each([
    ["OpenAI/Anthropic style key", `use ${OPENAI_STYLE_KEY} here`, "use [REDACTED:token] here"],
    ["GitHub token", `push with ${GITHUB_TOKEN}`, "push with [REDACTED:token]"],
    ["AWS access key id", `id=${AWS_KEY_ID}`, "id=[REDACTED:token]"],
    ["JWT", `auth ${JWT}`, "auth [REDACTED:token]"],
  ])("masks %s", (_label, input, expected) => {
    expect(maskSecretsInText(input)).toBe(expected);
  });

  it("masks a complete and a truncated private key block", () => {
    const complete = "-----BEGIN OPENSSH PRIVATE KEY-----\nAAAA\n-----END OPENSSH PRIVATE KEY-----";
    expect(maskSecretsInText(`key:\n${complete}\nend`)).toBe("key:\n[REDACTED:private-key]\nend");
    expect(maskSecretsInText("-----BEGIN PRIVATE KEY-----\nMIIE")).toBe("[REDACTED:private-key]");
  });

  it("masks Bearer tokens and Basic authorization values", () => {
    expect(maskSecretsInText("Authorization: Bearer abcDEF123456.tok")).toBe(
      "Authorization: Bearer [REDACTED:credential]",
    );
    expect(maskSecretsInText("Authorization: Basic dXNlcjpwYXNzd29yZA==")).toBe(
      "Authorization: Basic [REDACTED:credential]",
    );
    expect(maskSecretsInText("Authorization: abc123secretvalue")).toBe(
      "Authorization: [REDACTED:credential]",
    );
  });

  it("masks key=value and JSON credential assignments", () => {
    expect(maskSecretsInText("export GITHUB_TOKEN=hunter22abc")).toBe(
      "export GITHUB_TOKEN=[REDACTED:credential]",
    );
    expect(maskSecretsInText('{"password": "hunter22abc", "name": "x"}')).toBe(
      '{"password": "[REDACTED:credential]", "name": "x"}',
    );
    expect(maskSecretsInText("API key: s3cretvalue")).toBe("API key: [REDACTED:credential]");
  });

  it("leaves code identifiers and type annotations readable", () => {
    const code = [
      "getApiKey: (provider) => (provider === turn.llm.model.provider ? turn.llm.apiKey : undefined),",
      "apiKey: turn.llm.apiKey,",
      "let seenToken = fallback;",
      "token: string | undefined",
      "password: ReturnType<typeof readPassword>",
      "const authorization = buildAuthorization(config.headers);",
      "staticAuthorization: resolveStaticAuthorization(config.headers),",
    ].join("\n");
    expect(maskSecretsInText(code)).toBe(code);
  });

  it("masks credentials embedded in a URL", () => {
    expect(maskSecretsInText("postgres://app:s3cretpw@db.internal:5432/main")).toBe(
      "postgres://[REDACTED:credential]@db.internal:5432/main",
    );
  });

  it.each([
    'DB_PASSWORD="hunter22abc"',
    '{"client_secret":"hunter22abc"}',
    '"Authorization": "Basic hunter22abc"',
  ])("masks %s at every JSON escaping depth", (text) => {
    const once = JSON.stringify({ out: text });
    for (const value of [text, once, JSON.stringify(once)]) {
      expect(maskSecretsInText(value)).not.toContain("hunter22abc");
      expect(maskSecretsInText(value)).toContain("[REDACTED:credential]");
    }
  });

  it.each([
    "redis://:hunter22abc@localhost:6379",
    '"Authorization": "token hunter22abc"',
    "DB_PASS=hunter22abc",
    "MYSQL_PWD='hunter-abc'",
    "SECRET_KEY_BASE=hunter22abc",
    "API_KEY_PROD=hunter22abc",
    "ACCESS_TOKEN_V2=hunter22abc",
  ])("masks the credential in %s", (text) => {
    expect(maskSecretsInText(text)).toMatch(/\[REDACTED:credential\]/);
    expect(maskSecretsInText(text)).not.toMatch(/hunter/);
  });

  it.each(["glpat-", "npm_", "sk_" + "live_", "rk_" + "live_", "xapp-"])("masks a bare %s token", (prefix) => {
    expect(maskSecretsInText(`value ${prefix}${"x1".repeat(18)}`)).toBe("value [REDACTED:token]");
  });

  it("leaves names that only resemble credentials readable", () => {
    const code = [
      "MAX_TOKEN_COUNT=4096",
      "TOKEN_URL=https://auth.example.test/v2",
      "PWD=/work/app1",
      "tests_pass: 1234",
      "bypass=mode1234",
      "npm_config_registry=https://registry.example.test",
      "see http://localhost:8080/a@b",
    ].join("\n");
    expect(maskSecretsInText(code)).toBe(code);
    expect(maskSecretsInText(JSON.stringify({ code }))).toBe(JSON.stringify({ code }));
  });

  it("masks Korean resident registration numbers and Luhn-valid card numbers", () => {
    // 900101-1234568 has a valid check digit; ...567 does not.
    expect(maskSecretsInText("주민번호 900101-1234568")).toBe("주민번호 [REDACTED:rrn]");
    expect(maskSecretsInText("주민번호 900101-1234567")).toBe("주민번호 900101-1234567");
    // Check digit is valid, but month 13 does not exist.
    expect(maskSecretsInText("901301-1234565")).toBe("901301-1234565");
    expect(maskSecretsInText("AWS AGPAIOSFODNN7EXAMPLE")).toBe("AWS [REDACTED:token]");
    expect(maskSecretsInText(`card ${VISA_TEST_NUMBER}`)).toBe("card [REDACTED:card]");
  });

  it("masks a token value only when it mixes letters and digits", () => {
    expect(maskSecretsInText("token: abc123xyz")).toBe("token: [REDACTED:credential]");
    expect(maskSecretsInText("토큰: 500")).toBe("토큰: 500");
    expect(maskSecretsInText("토큰: 500개")).toBe("토큰: 500개");
    expect(maskSecretsInText("token: 500")).toBe("token: 500");
  });

  it("masks Korean particle-form passwords without digits", () => {
    expect(maskSecretsInText("비밀번호는 correcthorse입니다")).toBe("비밀번호는 [REDACTED:credential]입니다");
    expect(maskSecretsInText("비밀번호 찾기 방법")).toBe("비밀번호 찾기 방법");
  });

  it("masks Korean landline numbers with separators", () => {
    expect(maskSecretsInText("사무실 02-123-4567")).toBe("사무실 [REDACTED:phone]");
    expect(maskSecretsInText("팩스 031-123-4567")).toBe("팩스 [REDACTED:phone]");
  });

  it("masks passport and bank account numbers only after their labels", () => {
    expect(maskSecretsInText("여권번호: M12345678")).toBe("여권번호: [REDACTED:passport]");
    expect(maskSecretsInText("여권 사진을 올렸어요")).toBe("여권 사진을 올렸어요");
    expect(maskSecretsInText("계좌번호 110-123-456789")).toBe("계좌번호 [REDACTED:account]");
    expect(maskSecretsInText("계좌 잔액 5000원")).toBe("계좌 잔액 5000원");
  });

  it("leaves ordinary text, Luhn-invalid numbers and placeholders alone", () => {
    const prose = [
      "tokenizer: fast",
      "max_tokens: 4096",
      "design=dark&lang=ko",
      `order ${LUHN_INVALID_NUMBER}`,
      "Basic understanding of the codebase",
      "[REDACTED:credential] already masked",
      "loopback 127.0.0.1 and public 8.8.8.8",
      "version 1.10.0.5",
    ].join("\n");
    expect(maskSecretsInText(prose)).toBe(prose);
  });

  it("masks email addresses, including ones written next to Korean text", () => {
    expect(maskSecretsInText("email dana@example.com")).toBe("email [REDACTED:email]");
    expect(maskSecretsInText("문의: dana.kim+work@example.co.kr입니다")).toBe(
      "문의: [REDACTED:email]입니다",
    );
  });

  it("keeps emails and private addresses in file-reading results, but masks secrets there", () => {
    const readResult = {
      role: "toolResult",
      toolCallId: "call-1",
      toolName: "read",
      content: [
        {
          type: "text",
          text: `git config user.email=dev@example.com\nhost 10.0.12.7\nAPI_KEY=abc123xyz`,
        },
      ],
      isError: false,
      timestamp: 1,
    } as unknown as ToolResultMessage;
    const [masked] = maskSecretsInMessages([readResult]);
    const text = (masked as ToolResultMessage).content[0] as { text: string };
    expect(text.text).toBe(
      "git config user.email=dev@example.com\nhost 10.0.12.7\nAPI_KEY=[REDACTED:credential]",
    );
  });

  it("masks emails and private addresses in other tool results and in user text", () => {
    const bashResult = {
      role: "toolResult",
      toolCallId: "call-2",
      toolName: "bash",
      content: [{ type: "text", text: "contact dev@example.com at 10.0.12.7" }],
      isError: false,
      timestamp: 2,
    } as unknown as ToolResultMessage;
    const userText = { role: "user", content: "메일 dev@example.com", timestamp: 3 } as UserMessage;
    const [maskedBash, maskedUser] = maskSecretsInMessages([bashResult, userText]);
    expect((maskedBash as ToolResultMessage).content[0]).toEqual({
      type: "text",
      text: "contact [REDACTED:email] at [REDACTED:private-ip]",
    });
    expect((maskedUser as UserMessage).content).toBe("메일 [REDACTED:email]");
  });

  it("masks RFC 1918 private addresses", () => {
    expect(maskSecretsInText("db at 10.0.12.7")).toBe("db at [REDACTED:private-ip]");
    expect(maskSecretsInText("gw 172.16.0.1 and 192.168.1.20")).toBe(
      "gw [REDACTED:private-ip] and [REDACTED:private-ip]",
    );
    expect(maskSecretsInText("172.32.0.1 is public")).toBe("172.32.0.1 is public");
  });

  it("masks Korean credential labels and prose", () => {
    expect(maskSecretsInText("비밀번호: s3cret9")).toBe("비밀번호: [REDACTED:credential]");
    expect(maskSecretsInText("비밀번호는 abc1234입니다")).toBe("비밀번호는 [REDACTED:credential]입니다");
    expect(maskSecretsInText("API 키: abc123def")).toBe("API 키: [REDACTED:credential]");
    expect(maskSecretsInText("암호 991122 로 바꿨어요")).toBe("암호 [REDACTED:credential] 로 바꿨어요");
  });

  it("masks Korean mobile numbers, including full-width digits and dashes", () => {
    expect(maskSecretsInText("연락처 010-1234-5678입니다")).toBe("연락처 [REDACTED:phone]입니다");
    expect(maskSecretsInText("+82 10 1234 5678")).toBe("[REDACTED:phone]");
    expect(maskSecretsInText("연락처 ０１０－１２３４－５６７８")).toBe("연락처 [REDACTED:phone]");
  });

  it("masks full-width resident and card numbers", () => {
    expect(maskSecretsInText("주민번호 ９００１０１－１２３４５６８")).toBe("주민번호 [REDACTED:rrn]");
    expect(maskSecretsInText("카드 ４１１１１１１１１１１１１１１１ 등록")).toBe("카드 [REDACTED:card] 등록");
  });

  it("leaves Korean prose, timestamps and order numbers readable", () => {
    const prose = [
      "비밀번호 변경 방법을 알려주세요",
      "암호화 방식을 설명해 주세요",
      "토큰 사용량 1200개",
      "2026년 12월 29일 오후 3시에 배포합니다",
      "주문번호 1798506969194",
    ].join("\n");
    expect(maskSecretsInText(prose)).toBe(prose);
  });

  it("is idempotent, so replayed history masks identically every request", () => {
    const once = maskSecretsInText(`token=abcdef1234 ${OPENAI_STYLE_KEY}`);
    expect(maskSecretsInText(once)).toBe(once);
  });
});

describe("maskSecretsInMessages", () => {
  it("masks text blocks and leaves thinking, tool-call arguments and images untouched", () => {
    const assistant: AssistantMessage = {
      role: "assistant",
      content: [
        { type: "thinking", thinking: `plan with ${OPENAI_STYLE_KEY}`, thinkingSignature: "sig" },
        { type: "text", text: `key is ${OPENAI_STYLE_KEY}` },
        { type: "toolCall", id: "call-1", name: "bash", arguments: { command: `echo ${OPENAI_STYLE_KEY}` } },
      ],
    } as unknown as AssistantMessage;
    const toolResult: ToolResultMessage = {
      role: "toolResult",
      toolCallId: "call-1",
      toolName: "read",
      content: [
        { type: "text", text: `GITHUB_TOKEN=${GITHUB_TOKEN}` },
        { type: "image", data: "AAAA", mimeType: "image/png" },
      ],
      isError: false,
      timestamp: 1,
    } as unknown as ToolResultMessage;
    const user: UserMessage = { role: "user", content: `paste: ${AWS_KEY_ID}`, timestamp: 0 } as UserMessage;

    const [maskedUser, maskedAssistant, maskedResult] = maskSecretsInMessages([user, assistant, toolResult]);

    expect(maskedUser).toEqual({ ...user, content: "paste: [REDACTED:token]" });
    const maskedAssistantContent = (maskedAssistant as AssistantMessage).content;
    expect(maskedAssistantContent[0]).toEqual(assistant.content[0]);
    expect(maskedAssistantContent[1]).toEqual({ type: "text", text: "key is [REDACTED:token]" });
    expect(maskedAssistantContent[2]).toEqual(assistant.content[2]);
    const maskedResultContent = (maskedResult as ToolResultMessage).content;
    expect(maskedResultContent[0]).toEqual({ type: "text", text: "GITHUB_TOKEN=[REDACTED:token]" });
    expect(maskedResultContent[1]).toEqual(toolResult.content[1]);
  });

  it("does not mutate the input messages", () => {
    const user = { role: "user", content: `k=${OPENAI_STYLE_KEY}`, timestamp: 0 } as Message;
    const before = structuredClone(user);
    maskSecretsInMessages([user]);
    expect(user).toEqual(before);
  });
});

describe("projectAgentMessagesForModel secret masking", () => {
  const model = {
    id: "fixture-model",
    name: "fixture-model",
    api: "openai-completions",
    provider: "custom_provider:fixture",
    baseUrl: "https://example.invalid/v1",
    reasoning: false,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 200_000,
    maxTokens: 1_024,
  } as unknown as Model<any>;

  it("masks the provider-bound copy and keeps canonical history intact", () => {
    const history: AgentMessage[] = [
      { role: "user", content: `my key ${OPENAI_STYLE_KEY}`, timestamp: 1 } as UserMessage,
    ];
    const snapshot = structuredClone(history);

    const projected = projectAgentMessagesForModel(history, model);

    expect(JSON.stringify(projected.messages)).not.toContain(OPENAI_STYLE_KEY);
    expect(JSON.stringify(projected.messages)).toContain("[REDACTED:token]");
    expect(history).toEqual(snapshot);
  });
});

describe("withOutboundSecretMask", () => {
  it("masks the context handed to the provider stream", () => {
    let sent: Context | undefined;
    const inner = ((_model: unknown, context: Context) => {
      sent = context;
      return undefined;
    }) as unknown as StreamFn;
    withOutboundSecretMask(inner)({} as Model<Api>, {
      systemPrompt: "ok",
      messages: [{ role: "user", content: "key AKIAIOSFODNN7EXAMPLE", timestamp: 1 }],
    }, undefined);
    expect(sent?.messages[0]).toMatchObject({ content: "key [REDACTED:token]" });
  });
});
