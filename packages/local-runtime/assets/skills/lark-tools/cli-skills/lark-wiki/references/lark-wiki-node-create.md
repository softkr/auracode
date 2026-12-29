# wiki +node-create

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Lark 위키에 새 노드를 만들고 대상 지식 공간을 자동으로 해석한다. 이 shortcut은 네이티브 `wiki.nodes.create`를 일상 사용에 더 알맞게 감싼 것이다: `space_id`를 직접 지정할 수도 있고, 부모 노드에서 소속 공간을 자동으로 역조회할 수도 있다. `user` 신원에서 `--space-id`와 `--parent-node-token`을 모두 생략하면 개인 위키 `my_library`로 자동 폴백한다.

## 명령

```bash
# 개인 위키 루트 디렉터리에 docx 노드 생성(user 신원은 기본으로 my_library에 폴백)
lark-cli wiki +node-create \
  --title "프로젝트 계획"

# 지정한 지식 공간에 docx 노드 생성
lark-cli wiki +node-create \
  --space-id <SPACE_ID> \
  --title "프로젝트 계획"

# 지정한 부모 노드 아래에 하위 노드 생성
lark-cli wiki +node-create \
  --parent-node-token <PARENT_NODE_TOKEN> \
  --title "반복 기록"

# 개인 위키에 만들도록 명시 지정(user 신원 전용; bot은 `--space-id my_library` 미지원)
lark-cli wiki +node-create \
  --space-id my_library \
  --title "학습 노트"

# 바로 가기 노드 생성(shortcut)
lark-cli wiki +node-create \
  --parent-node-token <PARENT_NODE_TOKEN> \
  --node-type shortcut \
  --origin-node-token <ORIGIN_NODE_TOKEN> \
  --title "원본 문서 바로 가기"

# docx가 아닌 유형의 노드 생성
lark-cli wiki +node-create \
  --space-id <SPACE_ID> \
  --obj-type sheet \
  --title "주간 보고 데이터"

# 내부 호출 체인 미리 보기
lark-cli wiki +node-create \
  --title "Roadmap" \
  --dry-run
```

## 반환값

성공하면 JSON 객체를 반환하며, 주요 필드는 다음과 같다:

- `resolved_space_id`: 최종적으로 생성에 사용한 실제 지식 공간 ID
- `resolved_by`: 공간 해석 출처, `explicit_space_id`, `parent_node_token`, `my_library` 중 하나
- `node_token`: 새로 만든 위키 노드 token
- `obj_token`: 노드에 연결된 객체 token
- `obj_type`: 노드에 연결된 객체 유형
- `node_type`: 노드 유형
- `title`: 노드 제목
- `permission_grant`(선택): `--as bot`일 때만 반환하며, 현재 CLI 사용자에게 관리 가능 권한을 자동 부여했는지 알려 준다

> [!IMPORTANT]
> 노드를 **앱 신원(bot)으로 생성**한 경우(예: `lark-cli wiki +node-create --as bot`), 생성에 성공하면 CLI는 **현재 CLI 사용자에게 해당 위키 노드의 `full_access`(관리 가능 권한)를 자동 부여하려고 시도**한다.
>
> 앱 신원으로 생성하면 결과에 `permission_grant` 필드가 추가로 반환되어 승인 결과를 명확히 알려 준다.
> - `status = granted`: 현재 CLI 사용자가 해당 위키 노드의 관리 가능 권한을 획득함
> - `status = skipped`: 로컬에 사용할 수 있는 현재 사용자 `open_id`가 없어 자동 승인하지 않음. 사용자에게 먼저 `lark-cli auth login`을 완료하도록 안내한 뒤, AI / agent가 앱 신원(bot)으로 현재 사용자에게 계속 권한을 부여하게 할 수 있음
> - `status = failed`: 노드는 생성됐지만 사용자 자동 승인에 실패함. 실패 원인이 함께 담기며, 나중에 다시 시도하거나 bot 신원으로 해당 노드를 계속 처리하라고 안내
>
> `permission_grant.perm = full_access`는 해당 리소스에 "관리 가능 권한"이 부여됐음을 뜻한다
>
> **owner 이전을 임의로 실행하지 마세요.** 사용자가 owner를 자신에게 이전해야 한다면 반드시 별도로 확인하세요.

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--space-id` | 아니요 | 대상 지식 공간 ID. `user` 신원은 특수 값 `my_library`를 전달해 개인 위키를 나타낼 수 있으며, `bot` 신원은 이 값을 지원하지 않음 |
| `--parent-node-token` | 아니요 | 부모 위키 노드 token. 전달하면 해당 노드 아래에 새 노드를 생성 |
| `--title` | 아니요 | 노드 제목 |
| `--node-type` | 아니요 | 노드 유형, 기본값 `origin`. 선택 가능한 값: `origin`, `shortcut` |
| `--obj-type` | 아니요 | 노드에 대응하는 객체 유형, 기본값 `docx`. 선택 가능한 값: `sheet`, `mindnote`, `bitable`, `docx`, `slides` |
| `--origin-node-token` | 아니요 | `--node-type=shortcut`일 때 필수이며, 바로 가기가 가리키는 원본 노드 token |

## 공간 해석 규칙

- **우선순위**: `--space-id` > `--parent-node-token` > `my_library`
- **명시적 space**: `--space-id`를 전달하면 shortcut은 해당 공간을 바로 사용. 값이 `my_library`이면 `user` 신원에서만 가능하며, 먼저 `GET /open-apis/wiki/v2/spaces/my_library`를 호출해 실제 `space_id`로 해석
- **부모 노드 추론**: `--space-id` 없이 `--parent-node-token`을 전달하면, 먼저 `GET /open-apis/wiki/v2/spaces/get_node`로 부모 노드를 가져온 뒤 `space_id`를 읽음
- **개인 위키 폴백**: `user` 신원에서 `--space-id`와 `--parent-node-token`을 모두 전달하지 않으면 `my_library`를 자동 해석
- **bot 신원 제한**: `bot` 신원은 "개인 위키" 폴백 의미가 없고 `--space-id my_library` 명시 전달도 지원하지 않음. 실제 `space_id` 또는 `--parent-node-token`을 사용할 것

## shortcut 노드 규칙

- `--node-type=shortcut`이면 `--origin-node-token`을 함께 제공해야 함
- `--node-type=origin`이면 `--origin-node-token`을 전달할 수 없음
- `shortcut` 노드는 위키 안의 바로 가기 입구일 뿐이며, 실제로 참조되는 노드는 `--origin-node-token`으로 지정

## 일관성 검증

- `--space-id`와 `--parent-node-token`을 함께 전달하면, shortcut은 부모 노드가 속한 공간이 `--space-id`와 일치하는지 검증
- 두 값에서 해석한 공간이 다르면 명령은 바로 검증 오류를 반환하고 생성을 계속하지 않음
- `my_library`의 경우 `user` 신원에서도 먼저 실제 `space_id`를 해석한 뒤 이 검증을 수행

## 동작 설명

- **기본 객체 유형**: `--obj-type`을 전달하지 않으면 기본으로 `docx` 노드 생성
- **기본 노드 유형**: `--node-type`을 전달하지 않으면 기본으로 일반 노드 `origin` 생성
- **dry-run 구성**:
  - `--title`만 전달: `my_library` 해석 + 노드 생성의 두 단계 호출을 표시
  - `--parent-node-token`만 전달: "부모 노드 조회 -> 노드 생성"의 두 단계 호출을 표시
  - `my_library`와 부모 노드가 모두 필요할 때: 세 단계 호출 체인을 표시
- **bot 자동 승인**: `--as bot`을 사용하면 결과에 `permission_grant`가 추가로 담기며, 새 노드의 관리 가능 권한이 현재 CLI 사용자에게 자동 부여됐는지 설명
- **출력 결과**: 성공하면 `resolved_space_id`, `resolved_by`, `node_token`, `obj_token`, `obj_type`, `node_type`, `title` 등의 필드를 반환해 후속 작업에 편리

## 권장 상황

- 사용자가 "내 위키에 페이지 하나 새로 만들어 줘"라고 하면 `lark-cli wiki +node-create --title "..."`를 우선 사용
- 사용자가 부모 페이지 링크나 `parent_node_token`을 이미 주었다면 `--parent-node-token`을 우선 전달해 shortcut이 공간을 자동 도출하게 함
- 위키 바로 가기를 만들어야 하면 `--node-type shortcut --origin-node-token <token>` 사용

> [!CAUTION]
> `wiki +node-create`는 **쓰기 작업**이며, 실행 전에 사용자 의도를 반드시 확인해야 한다.

## 참고

- [lark-wiki](../SKILL.md) -- 위키 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터
