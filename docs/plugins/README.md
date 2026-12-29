# Aura Code Plugin 작성하기

이 문서는 외부 작성자를 위한 입문 경로입니다. 아무것도 없는 상태에서 설치 가능한 Plugin 패키지까지 다룹니다. 목표는 여러분이 로컬에서
먼저 형식을 검증해, 다른 사람이 설치할 때에야 문제가 드러나는 일을 막는 것입니다.

## 1. 먼저 환경 확인하기

```bash
git clone https://github.com/softkr/auracode.git
cd auracode
bun install
bun run verify --profile docs
```

마지막 항목은 반드시 먼저 통과해야 합니다. 이 저장소 자체의 공개 경계를 검증하는 것으로, 통과하면 환경이 올바르다는 뜻입니다.
이것이 전체 경로의 신뢰 기준점입니다.

## 2. Plugin 패키지 만들기

Plugin 하나는 독립된 디렉터리이며, 루트에 `.aura-plugin/plugin.json`이 반드시 있어야 합니다.

```text
my-plugin/
  .aura-plugin/plugin.json
  skills/research/SKILL.md
  my-tool.mcp.json
```

최소 manifest:

```json
{
  "schemaVersion": 1,
  "name": "my-plugin",
  "version": "0.1.0",
  "description": "이 Plugin이 무엇을 하는지 한 문장으로 설명합니다.",
  "author": "이름 또는 조직",
  "icon": "icon.png",
  "category": "Code",
  "exampleQueries": ["이것으로 구체적인 일 하나 하기"],
  "mcpServers": ["my-tool.mcp.json"],
  "skills": ["skills/research/SKILL.md"]
}
```

`name`은 디렉터리 이름과 같아야 합니다. `category`는 `Office`, `Studio`, `Design & Sites`,
`Code`、`Business`、`Sales`、`Productivity`、`Science & Healthcare`、`Education`、`Other`。
`mcpServers`, `skills`, `hooks` 중 적어도 하나는 비어 있지 않아야 합니다.

전체 필드와 제약은 [Plugin 패키지 형식 V1](package-format-v1.md)을 참고하세요.

## 3. 로컬 검증

```bash
bun tools/plugins/validate-plugin.mjs path/to/my-plugin
```

또는 저장소 스크립트를 사용하세요.

```bash
bun run check:plugin path/to/my-plugin
```

다음을 검사합니다.

- manifest가 `schemas/plugins/plugin-v1.schema.json`을 만족하는지
- 참조된 MCP / Host Binding 파일이 존재하고 각 schema를 만족하는지, Hook 파일이 존재하는지
- 각 Skill의 frontmatter에 디렉터리와 일치하는 `name`과 비어 있지 않은 `description`이 있는지
- 경로가 V1에서 허용하는 portable ASCII path인지(절대 경로, `..`, 백슬래시, Windows 예약 이름 금지)

종료 코드 `0`은 통과, `1`은 문제 발견, `2`는 사용법 오류를 뜻합니다.

## 4. 설치와 공유

패키지를 공개 GitHub 저장소에 올리면 다른 사람이 명령 하나로 설치할 수 있습니다.

```bash
aura plugin add https://github.com/<owner>/<repo>
```

플러그인은 설치 즉시 활성화되며, 명령은 설치한 commit과 포함된 Skill, MCP server, 하위 에이전트, Hook 개수를 출력합니다. 이후에는
`aura plugin list`, `aura plugin disable <name>`, `aura plugin remove <name>`으로 관리합니다.
Aura Code에는 공식 플러그인 마켓이 없고 서드파티 패키지를 심사하지도 않습니다. 설치하기 전에 패키지 내용을 직접 확인하세요.

## 5. 이 검증이 다루지 않는 것

다음 검사는 `validate-plugin.mjs`가 아니라 설치할 때 실행됩니다.

- archive 크기와 entry 상한, `content_digest` 계산
- icon의 실제 바이트 검증
- Skill, Hook, MCP가 실제로 실행되는지 여부

따라서 검증 통과는 패키지의 **형식이 올바르다**는 뜻일 뿐, **내용이 적합하다**는 뜻은 아닙니다.

## 6. 참고

| 주제 | 문서 |
| --- | --- |
| 패키지 형식, 경로 계약, 안전 상한, digest | [package-format-v1.md](package-format-v1.md) |
| Host Binding 확장 | [host-bindings.md](host-bindings.md) |
| JSON Schema | `schemas/plugins/` |
| 경로와 digest 참조 벡터 | `test-vectors/plugins/` |
