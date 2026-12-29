---
name: lark-event
version: 1.0.0
description: "Lark 이벤트 구독: WebSocket 장기 연결로 Lark 이벤트(메시지, 연락처 변경, 캘린더 변경 등)를 실시간 수신해 NDJSON을 stdout으로 출력한다. compact Agent 친화 형식, 정규식 라우팅, 파일 출력을 지원한다. 사용자가 Lark 이벤트를 실시간으로 수신하거나 이벤트 기반 파이프라인을 구축해야 할 때 사용한다."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli event --help"
---

# event (v1)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽어 인증, 권한 처리, 안전 규칙을 파악하세요.

## Shortcuts(우선 사용 권장)

Shortcut은 자주 쓰는 작업을 상위 수준으로 감싼 것이다(`lark-cli event +<verb> [flags]`). Shortcut이 있는 작업은 Shortcut을 우선 사용한다.

| Shortcut | 설명 |
|----------|------|
| [`+subscribe`](references/lark-event-subscribe.md) | Subscribe to Lark events via WebSocket long connection (read-only, NDJSON output); bot-only; supports compact agent-friendly format, regex routing, file output |
