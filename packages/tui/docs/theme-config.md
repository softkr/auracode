# 테마 설정 가이드

aura TUI의 색상은 **이름 있는 테마**가 결정하며, 각 테마는 어두운 팔레트와 밝은 팔레트를 함께 제공한다. 터미널 배경의 밝기는 기본적으로
터미널 증거로 자동 감지하며, `/theme`은 그 위에서 테마 전환, 밝기 고정, 직접 작성한 테마 파일 사용을 지원한다.

## TL;DR

`/theme`을 입력하면 테마 패널이 열린다.

- `↑` / `↓`로 커서를 옮기면 해당 색상을 **실시간 미리보기**한다. `Enter`는 저장 후 즉시 적용하고, `Esc` / `Ctrl+C`는 취소하고 패널을 열 때의 테마로 되돌린다.
- `a`는 「자동 / 밝게 / 어둡게」를 순환한다. 자동 모드는 터미널 감지 결과를 따르며, 고정하면 터미널 증거가 덮어쓰지 않는다.
- 각 행 오른쪽은 색상 막대이고, 패널 하단에는 현재 모양, 테마 출처, 설명을 표시한다.
- 테마 선택은 런타임 데이터 디렉터리의 `tui/tui-settings.json`에 쓴다. 쓰기에 실패하면 패널이 열린 채 안내하며, 현재 선택은 사라지지 않는다.
- `/theme`은 `search-only` 명령이다. `/theme`을 직접 입력해 쓸 수 있고 명령 검색에서도 찾을 수 있지만, 기본 slash 목록에는 나타나지 않는다.

## 내장 테마

| 테마 ID | 이름 | 특징 |
| --- | --- | --- |
| `aura` | Aura Code | 기본 테마. 한국 도자기의 색: 백자색 글자, 청자색 강조와 성공, 황토색 명령과 경고, 청화색 코드와 링크. 철화의 붉은색은 실패, 삭제된 줄, 위험한 상태에만 사용 |

`aura`는 유일한 내장 테마이며 어두운 버전과 밝은 버전을 모두 완전히 정의하므로, 터미널이 밝은 배경으로 바뀌어도 색 누락이나 불일치가 생기지 않는다.
다른 색상은 아래의 사용자 정의 테마 파일을 사용한다. 설정에 저장된 이전 내장 테마(`midnight`, `graphite`, `aurora`)는
`aura`로 돌아간다.

내장 테마의 본문 색과 `line` 비텍스트 색은 다음을 충족해야 한다.
[WCAG AA 대비](./tui-foundation.md#테마와-터미널-기능) 기준(본문 4.5:1, 비텍스트 3:1)이며,
`packages/tui/test/unit/tui/theme/palettes.test.ts`가 모든 테마, 모든 모양에 대해 회귀 검증한다.
`eye-comfort.test.ts`는 내장 테마의 채도와 대비 상한을 고정해 눈에 자극적인 색이 들어오지 않게 한다.

## 설정 위치

- 파일: `~/.aura/tui/tui-settings.json`(런타임 데이터 디렉터리의 `tui/tui-settings.json`).
- 키: `theme`, 값은 테마 ID 또는 모양을 고정하는 `테마ID/light`, `테마ID/dark`다.

```json
{
  "tuiMode": "regular",
  "theme": "my-theme"
}
```

`theme`과 `tuiMode`는 같은 파일에 쓰며, 하나를 써도 다른 하나를 덮어쓰지 않는다. 파일의 알 수 없는 키도 그대로 보존한다.
알 수 없는 `theme` 값은 기본 테마로 돌아가며 시작을 막지 않는다.

## 사용자 정의 테마 파일

Aura Code는 런타임 데이터 디렉터리의 `tui/themes/*.json`에서 사용자 테마를 읽는다.

- 파일 하나가 모양 하나를 제공한다. `my-theme.json`은 어두운 모양, `my-theme-light.json`은 밝은 모양을 제공하며, 두 파일의
  `name`이 같으면 선택 가능한 테마 하나가 된다.
- 제공하지 않은 모양은 기본 테마의 해당 모양 팔레트를 쓰므로, 어두운 파일만 작성해도 정상 동작한다.
- 파일 이름은 임의의 `.json`이면 되고 테마 ID는 파일 안의 `name`에서 가져온다. `name`은 `/`를 포함할 수 없고 내장 테마
  ID와 같을 수도 없다(내장 테마가 우선하며, 충돌한 파일은 무시하고 로드 문제에 보고한다).
- **핫 리로드**: 사용 중인 사용자 정의 테마 파일을 편집하면 저장 즉시 적용되며 재시작이 필요 없다.

### 파일 형식

```json
{
  "name": "my-theme",
  "label": "My Theme",
  "description": "A custom Aura Code palette",
  "appearance": "dark",
  "vars": {
    "brand": "#68c0ff",
    "gray": "#949494"
  },
  "colors": {
    "brand": "brand",
    "signal": "brand",
    "accent": "brand",
    "text": "#d6d6d6",
    "muted": "gray",
    "line": "gray"
  },
  "syntax": {
    "text": "#cdd6f4",
    "mauve": "#cba6f7",
    "overlay2": "#9399b2"
  }
}
```

| 필드 | 필수 | 설명 |
| --- | --- | --- |
| `name` | 예 | 테마 ID, `[a-z0-9][a-z0-9._-]{0,63}` |
| `appearance` | 예 | `dark` 또는 `light` |
| `label` / `description` | 아니요 | 패널에 표시하는 이름과 설명 |
| `vars` | 아니요 | 재사용할 수 있는 색상 별칭 |
| `colors` | 예 | UI 색상 객체. 덮어쓸 필드만 써도 됨 |
| `syntax` | 아니요 | 구문 강조 색상표. 쓰지 않은 색조는 기본 테마를 따름 |

`colors`와 `syntax`의 값은 다음 중 하나다.

- **hex 리터럴**: `"#68c0ff"` 또는 세 자리 축약형 `"#6cf"`.
- **`vars` 참조**: `colors` / `syntax`에 `vars`에서 정의한 별칭 이름을 쓴다.
- **빈 문자열** `""`: 터미널 기본색을 사용한다.

`vars`의 값은 hex 리터럴이나 빈 문자열만 가능하다. **중첩 참조는 지원하지 않는다**(`vars.a`가 다른 `vars` 키를 가리킬 수 없다).
이런 작성은 로드할 때 거부하며, 구체적인 경로를 짚는 오류를 낸다.

`colors` 필드는 일부만 써도 되며 나머지는 기본 테마의 해당 모양 값을 따른다. 따라서 새 테마는 차이만 기술하면 된다.

### 사용 가능한 필드

`colors`는 다음 22개 키를 지원한다.

`brand`、`wordmarkHighlight`、`wordmarkShadow`、`signal`、`orbit`、`accent`、`markdownHeading`、
`markdownCode`、`markdownLink`、`userMessageBg`、`surfaceBg`、`diffAddedBg`、`diffRemovedBg`、`text`、`muted`、
`dim`、`border`、`line`、`success`、`warning`、`error`。

`syntax`는 다음 13개 색조를 지원한다.

`blue`、`flamingo`、`green`、`mauve`、`overlay2`、`peach`、`pink`、`red`、`sapphire`、`subtext0`、
`teal`、`text`、`yellow`。

사용자 정의 테마는 내장 테마의 대비 회귀 검증에 포함되지 않는다. 터미널이 16색만 지원하면 UI 색상은 터미널 의미 색상에 매핑하고,
구문 색상은 고정 ANSI16 매핑을 사용한다(내장 테마와 동일).

## 터미널 기능과 하향 처리

테마는 감지한 terminal capability를 소비할 뿐, 어떤 업무 의미도 바꾸지 않는다.

- 배경 밝기는 OSC 11 조회 결과를 우선하고, 다음은 터미널의 DEC 2031 보고, 마지막은 `COLORFGBG`다.
- 모양을 고정하면(`/theme`에서 `a`를 누르거나 설정에 `테마ID/dark`를 작성) 터미널 증거가 더는 모양을 바꾸지 않는다.
- ANSI16 / 256 / truecolor를 단계적으로 낮추며, 색상을 지원하지 않아도 텍스트 계층은 유지한다.
