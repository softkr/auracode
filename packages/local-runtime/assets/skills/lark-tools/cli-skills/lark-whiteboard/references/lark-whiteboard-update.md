# whiteboard +update(화이트보드 업데이트)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

화이트보드 내용을 업데이트하며, 세 가지 입력 형식을 지원한다:

- `raw`: Lark OpenAPI 네이티브 화이트보드 노드 형식, 직접 편집은 권장하지 않음.
- `plantuml`: PlantUML 코드
- `mermaid`: Mermaid 코드

입력 내용은 파이프로 stdin에서 읽거나 `--source`로 파일을 지정할 수 있다.

## 파라미터

| 매개변수                   | 필수 | 설명                                         |
|----------------------|----|--------------------------------------------|
| `--whiteboard-token` | 예  | 화이트보드 token, 화이트보드 편집 권한이 필요                       |
| `--idempotent-token` | 아니요  | 멱등 token, 업데이트 작업의 멱등성을 보장, 최소 길이 10자              |
| `--overwrite`        | 아니요  | 덮어쓰기 업데이트, 업데이트 전에 기존 내용을 모두 삭제, 기본값 false                |
| `--source`           | 예  | 입력할 화이트보드 내용, `@path`로 파일에서 읽거나 `-`로 stdin에서 읽기 지원 |
| `--input_format`     | 아니요  | 입력 형식: `raw`, `plantuml`, `mermaid`, 기본값 `raw`  |

### raw(OpenAPI 네이티브 화이트보드 노드 형식)로 작성하기

**json 문법을 직접 생성하는 방식으로 raw 형식의 Lark OpenAPI 네이티브 화이트보드 노드 매개변수를 작성하지 마세요**

마인드맵, 시퀀스 다이어그램, 클래스 다이어그램, 원형 차트, 순서도 등의 차트는 Mermaid/PlantUML 문법으로 그리는 것을 권장한다.

아키텍처 다이어그램, 조직도, 스윔레인 다이어그램, 비교도, 피시본 다이어그램, 세로 막대 차트, 꺾은선 차트, 트리 차트, 퍼널 차트, 피라미드 다이어그램, 순환/플라이휠 다이어그램, 마일스톤 또는 그 밖의 비교적 복잡한 차트를 그려야 할 때는 [lark-whiteboard-cli](../lark-whiteboard-cli/SKILL.md)를 참조해
whiteboard-cli 도구로 작성하는 것을 권장한다.

## 예시

### 예시 1: PlantUML 코드로 화이트보드 업데이트(stdin에서 읽기)

```bash
# PlantUML 코드 작성
cat > diagram.puml << 'EOF'
@startuml
Alice -> Bob: Hello
Bob -> Alice: Hi
@enduml
EOF

# 파이프로 명령에 전달
cat diagram.puml | lark-cli whiteboard +update \
  --whiteboard-token <화이트보드Token> \
  --input_format plantuml --source -\
  --overwrite --yes --as user
```

### 예시 2: Mermaid 코드로 화이트보드 업데이트(파일에서 읽기)

```bash
# Mermaid 코드 작성
cat > diagram.mmd << 'EOF'
graph TD
    A[시작] --&gt; B{판단}
    B --&gt;|예| C[처리]
    B --&gt;|아니요| D[종료]
    C --&gt; D
EOF

# 파일에서 읽어 업데이트
lark-cli whiteboard +update \
  --whiteboard-token <화이트보드Token> \
  --input_format mermaid \
  --source @./diagram.mmd \
  --overwrite --yes --as user
```

### 예시 3: whiteboard-cli로 화이트보드 DSL을 직접 사용해 화이트보드 업데이트

whiteboard-cli 도구의 구체적인 사용법은 [../lark-whiteboard-cli/SKILL.md](../lark-whiteboard-cli/SKILL.md)를 참조한다

```bash
# whiteboard-cli로 OpenAPI 형식을 생성해 파이프로 전달
npx -y @larksuite/whiteboard-cli@^0.1.0 --to openapi -i <화이트보드 DSL> --format json | lark-cli whiteboard +update \
  --whiteboard-token <화이트보드Token> \
  --input_format raw --source -\
  --overwrite --yes --as user
```

### 예시 4: whiteboard-cli로 화이트보드 DSL에서 Raw 형식 Json을 생성하고, 이를 사용해 화이트보드 업데이트

whiteboard-cli 도구의 구체적인 사용법은 [../lark-whiteboard-cli/SKILL.md](../lark-whiteboard-cli/SKILL.md)를 참조한다

```bash
# whiteboard-cli로 OpenAPI 형식을 생성해 파이프로 전달
npx -y @larksuite/whiteboard-cli@^0.1.0 --to openapi -i <화이트보드 DSL> -o ./temp.json

lark-cli whiteboard +update \
  --whiteboard-token <화이트보드Token> \
  --input_format raw \
  --source @./temp.json \
  --overwrite --yes --as user
```
