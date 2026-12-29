# Aura Code Plugin V1 — 선택적 Host Binding 확장

Host Binding은 manifest V1의 선택 속성으로, Plugin이 “Host가 이미 제공하는 네이티브 기능 하나를 재사용하고 싶다”고 선언할 수 있게 합니다.
의존성과 매핑 요청만 기술할 뿐, 기능 구현을 담지 않고, 추가 프로세스를 시작하지 않으며, Host의 버전, surface
및 보안 정책을 우회하지도 않는다. 이 속성을 선언하지 않은 플러그인의 동작은 바뀌지 않는다.

## 1. 패키지 구조

```text
<plugin-name>/
  .aura-plugin/plugin.json
  bindings/<binding-name>.binding.json
  skills/<skill-name>/SKILL.md
  <icon>
```

manifest는 선택 배열 `hostBindings`로 Binding 파일을 참조한다. 생략하거나 빈 배열이면 선언하지 않은 것이다. 경로는 다음과 일치해야 한다.
`bindings/<name>.binding.json`, 같은 참조를 중복할 수 없다.

## 2. Binding V1

Binding 파일은 [`host-binding-v1.schema.json`](../../schemas/plugins/host-binding-v1.schema.json)을 따른다.

```json
{
  "schemaVersion": 1,
  "bindingId": "browser-control",
  "logicalToolName": "browser.control",
  "hostCapability": { "id": "browser.use", "version": 1 },
  "requiredSkills": ["control-in-app-browser"],
  "allowedSurfaces": ["interactive"]
}
```

- `bindingId`: 패키지 안에서 안정적이고 고유한 Binding 식별자. 런타임은 이것으로
  `plugin:<plugin-name>:<bindingId>` 참조를 생성한다.
- `logicalToolName`: 패키지 안의 논리 기능 이름. 패키지 안에서만 중복을 판정하며, 모델 `tools[]`의 도구 이름으로 직접 쓰지 않는다.
- `hostCapability`: Host 계약의 id와 정수 버전. 일치하는 Adapter의 존재 여부는 Host가 결정한다.
- `requiredSkills`: 같은 manifest에 이미 선언된 Skill name을 정확히 참조해야 하며, 대소문자를 구분하고, 다음과 일치해야 한다.
  `[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*`, 최대 128자. 이 Skill들이 현재 Turn에서 사용 가능할 때에만
  Binding이 해석된다.
- `allowedSurfaces`: V1은 `interactive`만 허용하며, 다른 surface는 기본적으로 fail closed다.

같은 패키지의 `bindingId`와 `logicalToolName`은 각각 고유하다. 알 수 없는 필드, 알 수 없는 surface, 누락된 Skill,
중복 값이 있으면 패키지 전체를 거부한다.

## 3. 호출마다 여전히 안전 검사를 통과해야 한다

현재 Host에 일치하는 capability가 없으면 Binding은 어떤 도구도 만들지 않으며, 패키지의 다른 기능은 정상 동작한다.
도구가 보이거나 플러그인이 설치되었다고 해서 현재 동작이 승인된 것은 아니다. Host는 실제 대상 도구 이름과 실제 인자에 대해
PreToolUse, 권한 검사, 호출 출처 기록을 수행한 뒤 Adapter를 호출한다. 알 수 없는 참조는 실패를 반환하며, 오류 메시지는
내부 레지스트리의 다른 도구를 나열하지 않는다.
