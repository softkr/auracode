# Mermaid 차트 경로

이 장면은 DSL 경로와 상호 배타적이다.

| | DSL 경로 | Mermaid 경로 |
|---|---|---|
| 중간 형식 | JSON(WBDocument) | Mermaid 텍스트(.mmd 파일) |
| 레이아웃 제어 | 정밀 제어(x/y 좌표, Flex) | parser-kit이 자동 배치 |
| 시각 커스터마이즈 | 완전 제어 가능(색, 글꼴 크기, 둥근 모서리 등) | 제한적(Mermaid 문법) |
| 참조 모듈 | references/ + 해당 scene | 이 파일만 |

## 적용 조건

다음 중 하나를 만족하면 사용한다:
- 사용자가 "Mermaid로" 또는 "Mermaid로 출력해"를 명확히 요청
- 사용자가 Mermaid 문법 텍스트를 직접 붙여 넣음
- 차트 유형이 마인드맵, 시퀀스 다이어그램, 클래스 다이어그램, 원형 차트(자동 라우팅)

## CLI 사용법

```bash
npx -y @larksuite/whiteboard-cli@^0.2.0 -i ./diagrams/{name}.mmd -o ./diagrams/{name}.png
```

## 마인드맵 (Mindmap)

```mermaid
mindmap
  root((주제))
    분기A
      하위 항목A1
      하위 항목A2
    분기B
      하위 항목B1
    분기C
```

## 시퀀스 다이어그램 (Sequence Diagram)

```mermaid
sequenceDiagram
    participant A as 브라우저
    participant B as 서버
    participant C as 데이터베이스
    A->>B: 데이터 요청
    B->>C: 조회
    C-->>B: 결과 반환
    B-->>A: 데이터 응답
```

메시지 유형:
- `->>` 실선 화살표(동기 요청)
- `-->>` 점선 화살표(응답/비동기)
- `-x` x가 붙은 화살표(실패)

## 클래스 다이어그램 (Class Diagram)

```mermaid
classDiagram
    class Animal {
        +String name
        +int age
        +makeSound()
    }
    class Dog {
        +fetch()
    }
    Animal <|-- Dog
```

## 원형 차트 (Pie Chart)

```mermaid
pie title 분포
    "범주A" : 40
    "범주B" : 30
    "범주C" : 20
    "범주D" : 10
```

## 순서도 (Flowchart)

> [!WARNING]
> **순서도에는 Mermaid 경로를 권장하지 않습니다!**
> 복잡한 분기, 복합 노드, 고충실도 카드 스타일이 있는 순서도는 **DSL 경로**를 우선해야 합니다(`scenes/flowchart.md` 참조). 사용자가 Mermaid 코드를 명확히 주었거나, 장면 자체가 아주 단순한 글자 흐름일 때만 이 경로를 사용합니다.

적용 대상: 아주 단순한 글자 노드 판단 업무 흐름.

```mermaid
flowchart TD
    A([시작]) --> B{조건 판단}
    B -->|예| C[처리 단계]
    B -->|아니요| D[다른 단계]
    C --> E([종료])
    D --> E
```

### 제약과 규범

- **노드 글자 ≤ 8자**(넘으면 반드시 줄여 쓰고, 필요하면 범례로 설명)
- 판단 노드(마름모)에는 조건 키워드만 쓰고 긴 설명은 쓰지 않음
- 단계 수 ≤ 12(넘으면 단계를 합치거나 하위 흐름으로 분리)
- 표준 순서도 기호 준수: 시작/종료는 스타디움형 또는 원형 `A([시작])`, 판단은 마름모 `B{판단}`, 단계는 직사각형 `C[단계]`

### 문법 참조

방향: `TD`(위→아래), `LR`(왼→오른쪽), `BT`(아래→위), `RL`(오른→왼쪽)

노드 형태: `A[직사각형]`, `A(둥근 모서리)`, `A{마름모}`, `A((원형))`, `A([스타디움])`, `A[[서브루틴]]`

연결선: `-->`(실선), `-.->`(점선), `==>`(굵은 선), `-->|라벨|`(라벨 포함)

## State Diagram

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Processing : 요청 수신
    Processing --> Success : 처리 성공
    Processing --> Failed : 처리 실패
    Success --> [*]
    Failed --> Idle : 재시도
```

## 그 밖에 지원하는 차트 유형

- **간트 차트**: `gantt`
- **ER 다이어그램**: `erDiagram`
- **Git 브랜치 그래프**: `gitGraph`

## 유의 사항

- JSON이 아닌 순수 Mermaid 텍스트를 출력하고 DSL과 섞지 않음
- 노드 글자에 특수 문자가 있으면 큰따옴표로 감쌈: `A["(괄호)를 포함한 글자"]`
- `subgraph`는 논리 그룹화에 사용
- Mermaid 순서도 스타일은 기본적인 수준이며 노드 안에 복잡한 배치를 중첩할 수도 없다. 복잡한 흐름은 DSL을 우선하고(`scenes/flowchart.md` 참조), 아주 단순한 글자 흐름이거나 사용자가 Mermaid 코드를 명시적으로 줄 때만 Mermaid를 쓴다.
