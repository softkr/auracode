# whiteboard +query(화이트보드 조회)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

화이트보드 내용을 조회하며, 미리보기 이미지로 내보내기, PlantUML/Mermaid 코드 추출, Lark OpenAPI 네이티브 화이트보드 노드 형식 가져오기를 지원한다.

## 파라미터

| 매개변수                   | 필수 | 설명                                                                     |
|----------------------|----|------------------------------------------------------------------------|
| `--whiteboard-token` | 예  | 화이트보드 token, 화이트보드 읽기 권한이 필요                                                    |
| `--output_as`        | 예  | 출력 형식: `image`(미리보기 이미지), `code`(PlantUML/Mermaid 코드), `raw`(OpenAPI 네이티브 화이트보드 노드 형식) |
| `--output`           | 아니요  | 출력 경로. `--output_as image`일 때 필수. `--output_as code/raw`일 때는 선택이며, 지정하지 않으면 터미널에 바로 출력 |
| `--overwrite`        | 아니요  | 기존 파일 덮어쓰기, 기본값 false                                                     |

## 출력 형식

- `image`: 미리보기 이미지
- `code`: PlantUML/Mermaid 코드. 화이트보드에 PlantUML/Mermaid 그림이 정확히 하나만 있을 때만 코드를 내보낼 수 있으며, 그렇지 않으면 반환값에서 없음/노드가 여러 개임을 알려 준다.
- `raw`: Lark OpenAPI 네이티브 화이트보드 노드 형식. 이 json 형식은 복잡한 레이아웃이나 내용을 직접 편집하기에 적합하지 않으므로, 간단한 텍스트 내용/색상 같은 세부 수정이 필요할 때만 사용을 권장한다. 더 복잡한 설계/수정이 필요하면 [lark-whiteboard-cli](../lark-whiteboard-cli/SKILL.md) 참조를 권장한다.

## 예시

### 예시 1: 화이트보드를 미리보기 이미지로 내보내기

```bash
lark-cli whiteboard +query \
  --whiteboard-token "wbcnxxxxxxxx" \
  --output_as image \
  --output ./preview.png
```

### 예시 2: 화이트보드의 코드를 추출해 바로 출력

```bash
lark-cli whiteboard +query \
  --whiteboard-token "wbcnxxxxxxxx" \
  --output_as code
```

### 예시 3: 화이트보드 원본 노드 구조를 파일로 내보내기

```bash
lark-cli whiteboard +query \
  --whiteboard-token "wbcnxxxxxxxx" \
  --output_as raw \
  --output ./nodes.json \
  --overwrite
```
