/**
 * compute 안에서 ripgrep 실행: argv를 하나씩 shell-quote해 명령 문자열로 이어 `process.exec`에 넘기며,
 * harness 호스트에서 rg를 spawn하지 않는다(cloud-sandbox의 파일은 ComputePod에만 있음).
 *
 * 비스트리밍 Compute(streamingOutput = false)가 줄 정규식 상한이 있는 검색(glob 등)을 실행할 때,
 * 샌드박스에 node가 있으면 샌드박스 로컬에서 「줄 정규식 일치 + 개수/바이트 자르기」만 해서 rg를 일찍 끝낸다.
 * 보존 디렉터리 제외는 부정 `--iglob=!/<rel>/**`로 rg에 맡긴다(호스트 쪽의 guard.isReserved 폴백은 유지).
 * .gitignore 의미를 깨지 않으면서 샌드박스 스크립트와 호스트 쪽의 경로 해석 중복도 없앤다.
 */
import { shellQuote } from '@mavis/agent-tools/shell-quote';

/** compute 안 rg의 기본 시간 초과. v1 클라우드 sandbox-rg-runner에 맞춘다. */
export const RG_TIMEOUT_MS = 30_000;

export const RG_STREAM_CFG_ENV = 'MAVIS_RG_STREAM_CFG';

export interface RgStreamFilterConfig {
  readonly args: readonly string[];
  readonly reSrc: string;
  readonly reFlags: string;
  readonly maxLines: number | null;
  readonly maxBytes: number;
}

/** 데스크톱 runRg와 샌드박스 스트리밍 스크립트가 함께 쓰는 줄 정규화: 끝의 CR을 없애고 백슬래시를 슬래시로 바꾼다. */
export function normalizeRgMatchLine(line: string): string {
  return line.replace(/\r$/, '').replaceAll('\\', '/');
}

/** g/y 같은 상태를 가진 정규식 플래그를 벗겨, 줄별 test 결과가 호출 순서와 무관하게 한다. */
export function statelessRegex(regex: RegExp): RegExp {
  const flags = regex.flags.replace(/[gy]/g, '');
  return flags === regex.flags ? regex : new RegExp(regex.source, flags);
}

const STREAM_RG_NODE_SCRIPT = [
  'const LF = String.fromCharCode(10), CR = String.fromCharCode(13), BS = String.fromCharCode(92);',
  'const fail = (e) => { process.stderr.write(String(e && e.stack ? e.stack : e) + LF); process.exit(2); };',
  'process.on("uncaughtException", fail);',
  'try {',
  'const { spawn } = require("node:child_process");',
  'const { StringDecoder } = require("node:string_decoder");',
  `const cfg = JSON.parse(process.env.${RG_STREAM_CFG_ENV} || "{}");`,
  'const env = { ...process.env };',
  `delete env.${RG_STREAM_CFG_ENV};`,
  'const re = cfg.reSrc ? new RegExp(cfg.reSrc, String(cfg.reFlags || "").replace(/[gy]/g, "")) : null;',
  'const child = spawn("rg", cfg.args || [], { stdio: ["ignore", "pipe", "inherit"], env });',
  'const decoder = new StringDecoder("utf8");',
  'let rem = "", lines = 0, bytes = 0, capped = false, killTimer = null;',
  'const stopChild = () => {',
  '  if (capped) return;',
  '  capped = true;',
  '  child.stdout.destroy();',
  '  child.kill("SIGTERM");',
  '  killTimer = setTimeout(() => { try { child.kill("SIGKILL"); } catch {} }, 200);',
  '  killTimer.unref();',
  '};',
  'const norm = (l) => (l.endsWith(CR) ? l.slice(0, -1) : l).split(BS).join("/");',
  'const onLine = (l) => {',
  '  if (capped) return;',
  '  if (re && !re.test(norm(l))) return;',
  '  const out = l + LF;',
  '  const nb = Buffer.byteLength(out, "utf8");',
  '  process.stdout.write(out);',
  '  bytes += nb;',
  '  lines += 1;',
  '  if (bytes > cfg.maxBytes || (cfg.maxLines !== null && lines >= cfg.maxLines)) stopChild();',
  '};',
  'child.on("error", (e) => {',
  '  if (killTimer) clearTimeout(killTimer);',
  '  process.stderr.write(String(e && e.message ? e.message : e) + LF);',
  '  process.exitCode = 127;',
  '});',
  'child.stdout.on("data", (chunk) => {',
  '  if (capped) return;',
  '  const parts = (rem + decoder.write(chunk)).split(LF);',
  '  rem = parts.pop() || "";',
  '  for (const l of parts) { onLine(l); if (capped) break; }',
  '});',
  'child.on("close", (code, signal) => {',
  '  if (killTimer) clearTimeout(killTimer);',
  '  if (!capped) {',
  '    const tail = rem + decoder.end();',
  '    if (tail) onLine(tail);',
  '  }',
  '  if (capped) {',
  '    process.exitCode = 0;',
  '  } else if (code === null) {',
  '    process.stderr.write("ripgrep terminated by signal " + (signal || "unknown") + LF);',
  '    process.exitCode = 137;',
  '  } else {',
  '    process.exitCode = code;',
  '  }',
  '});',
  '} catch (e) { fail(e); }',
].join('\n');

export function rgCommand(args: readonly string[]): string {
  return ['rg', ...args].map(shellQuote).join(' ');
}

export function streamingRgCommand(args: readonly string[]): string {
  const fallback = rgCommand(args);
  const nodeCheck =
    "NODE_OPTIONS= node -e 'process.exit(parseInt(process.versions.node,10)>=16?0:1)' >/dev/null 2>&1";
  return `if command -v node >/dev/null 2>&1 && ${nodeCheck}; then NODE_OPTIONS= exec node -e ${shellQuote(STREAM_RG_NODE_SCRIPT)}; else exec ${fallback}; fi`;
}
