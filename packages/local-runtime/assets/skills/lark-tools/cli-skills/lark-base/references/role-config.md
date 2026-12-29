# Lark Base 역할 권한 구성 상세

> **돌아가기**: [SKILL.md](../SKILL.md) | **관련**: [role-create](lark-base-role-create.md) · [role-update](lark-base-role-update.md) · [role-get](lark-base-role-get.md)

이 문서는 `+role-create`와 `+role-update`에서 `--json` 파라미터를 구성할 때 참고하도록 역할 권한(AdvPermBaseRoleConfig)의 전체 JSON 구조를 자세히 설명한다.

## 📋 목차

- [최상위 구조 (AdvPermBaseRoleConfig)](#최상위-구조-advpermbaseroleconfig)
- [역할 유형 (RoleType)](#역할-유형-roletype)
- [Base 수준 권한 (BaseRuleMap)](#base-수준-권한-baserulemap)
- [대시보드 권한 (DashboardRule)](#대시보드-권한-dashboardrule)
- [문서 권한 (DocxRule)](#문서-권한-docxrule)
- [테이블 권한 (TableRule)](#테이블-권한-tablerule)
    - [테이블 수준 권한 (TablePerm)](#테이블-수준-권한-tableperm)
    - [뷰 권한 (ViewRule)](#뷰-권한-viewrule)
    - [필드 권한 (FieldRule)](#필드-권한-fieldrule)
    - [레코드 권한 (RecordRule)](#레코드-권한-recordrule)
    - [필터 조건 (FilterRuleGroup)](#필터-조건-filterrulegroup)
- [기본 권한 전략과 리스크 관리 규칙](#기본-권한-전략과-리스크-관리-규칙)
    - [기본 비활성 항목](#기본-비활성-항목)
    - [권한 대상 선택](#권한-대상-선택)
    - [레코드 작업 기본 전략](#레코드-작업-기본-전략)
    - [field_perms 구성 SOP](#field_perms-구성-sop)
    - [뷰 권한 기본 전략](#뷰-권한-기본-전략)

---

## 최상위 구조 (AdvPermBaseRoleConfig)

```json
{
  "role_name": "재무 심사자",
  "role_type": "custom_role",
  "base_rule_map": { "copy": false, "download": false },
  "table_rule_map": { "주문 테이블": { "perm": "edit", "...": "..." } },
  "dashboard_rule_map": { "영업 현황판": { "perm": "read_only" } },
  "docx_rule_map": { "문서A": { "perm": "edit", "allow_download": true } }
}
```

| 필드 | 유형 | 필수 | 설명 |
|------|------|----|------|
| `role_name` | string | 예  | 역할 이름. 비워 둘 수 없음 |
| `role_type` | string | 예  | 역할 유형. [RoleType](#역할-유형-roletype) 참고 |
| `base_rule_map` | map\<string, bool\> | 예  | Base 수준 권한. [BaseRuleMap](#base-수준-권한-baserulemap) 참고 |
| `table_rule_map` | map\<string, TableRule\> | 아니요  | 테이블 권한. key는 테이블 이름 |
| `dashboard_rule_map` | map\<string, DashboardRule\> | 아니요  | 대시보드 권한. key는 대시보드 이름 |
| `docx_rule_map` | map\<string, DocxRule\> | 아니요  | 문서 권한(단일 제품 모드만). key는 문서 이름 |

---

## 역할 유형 (RoleType)

| 값 | 설명 |
|------|------|
| `editor` | 시스템 역할: 편집자 |
| `reader` | 시스템 역할: 뷰어 |
| `custom_role` | 커스텀 역할 |

**주의**:
- 생성 API(`+role-create`)는 `custom_role`만 지원한다
- 업데이트 API(`+role-update`)는 `editor` / `reader` / `custom_role`을 지원한다

---

## Base 수준 권한 (BaseRuleMap)

1. 기본값은 모두 `false`이며, 활성화해야 할 때 `true`로 설정한다.
2. 역할을 추가하거나 수정할 때 이 필드를 기본으로 포함해야 하며, 사용자가 명시적으로 요청하지 않았는데 `true`로 설정하는 것은 **엄격히 금지**한다.

```json
{
  "base_rule_map": {
    "copy": true,
    "download": false
  }
}
```

| Key | 설명 |
|-----|------|
| `copy` | Base 내용 복사 허용 |
| `download` | Base의 사본 만들기, 다운로드, 인쇄 허용 |

---

## 대시보드 권한 (DashboardRule)

```json
{
  "dashboard_rule_map": {
    "영업 현황판": { "perm": "read_only" },
    "내부 데이터": { "perm": "no_perm" }
  }
}
```

| 필드 | 유형 | 설명 |
|------|------|------|
| `perm` | string | 대시보드 권한 |

**perm 선택 값**:

| 값 | 설명 |
|----|------|
| `read_only` | 읽기만 가능 |
| `no_perm` | 권한 없음 |

---

## 문서 권한 (DocxRule)

> ⚠️ 단일 제품 모드(`is_base_solo = true`)에서만 사용할 수 있다.

```json
{
  "docx_rule_map": {
    "문서A": { "perm": "edit", "allow_download": true },
    "문서B": { "perm": "read_only" }
  }
}
```

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `perm` | string | 예 | 문서 권한 |
| `allow_download` | bool | 아니요 | 다운로드/내보내기 허용 여부 |

**perm 선택 값**:

| 값 | 설명 |
|----|------|
| `edit` | 편집 가능 |
| `read_only` | 읽기만 가능 |
| `no_perm` | 권한 없음 |

---

## 테이블 권한 (TableRule)

```json
{
  "table_rule_map": {
    "주문 테이블": {
      "perm": "edit",
      "view_rule": { "..." : "..." },
      "record_rule": { "..." : "..." },
      "field_rule": { "..." : "..." }
    },
    "사용자 테이블": {
      "perm": "read_only"
    }
  }
}
```

| 필드 | 유형 | 설명 |
|------|------|------|
| `perm` | string | 테이블 수준 권한. [TablePerm](#테이블-수준-권한-tableperm) 참고 |
| `view_rule` | ViewRule | 뷰 권한 구성 |
| `record_rule` | RecordRule | 레코드 권한 구성 |
| `field_rule` | FieldRule | 필드 권한 구성 |

**주의**: `perm`이 `no_perm`이면 `view_rule`, `record_rule`, `field_rule`은 모두 설정할 필요가 없다.

---

### 테이블 수준 권한 (TablePerm)

| 값 | 설명 |
|----|------|
| `manage` | 관리 가능 |
| `edit` | 편집 가능 |
| `read_only` | 읽기만 가능 |
| `no_perm` | 권한 없음(이 경우 뷰, 레코드, 필드 권한을 설정할 수 없음) |

---

### 뷰 권한 (ViewRule)

```json
{
  "view_rule": {
    "allow_edit": true,
    "visibility": {
      "all_visible": false,
      "visible_views": ["표 뷰", "칸반 뷰"]
    }
  }
}
```

| 필드 | 타입 | 설명                         |
|------|------|----------------------------|
| `allow_edit` | bool | 뷰 추가, 삭제, 수정 가능. 언급이 없으면 기본값 `false` |
| `visibility` | object | 보이는 뷰 구성                    |
| `visibility.all_visible` | bool | 전체 표시 여부                     |
| `visibility.visible_views` | []string | 표시할 뷰 이름 목록                  |

**⚠️ 핵심 규칙: `view_rule`은 반드시 `allow_edit`과 `visibility` 두 필드를 모두 포함해야 하며 하나라도 빠지면 안 된다.**

`view_rule`을 출력할 때는 **반드시** 다음 전체 구조를 사용하고, 시나리오에 맞는 템플릿을 고른다:

```json
// 상황 A: 사용자가 뷰 편집/추가/삭제 가능을 요청 → allow_edit을 true로 설정
{
  "view_rule": {
    "allow_edit": true,
    "visibility": {
      "all_visible": true
    }
  }
}

// 상황 B: 사용자가 특정 뷰를 언급하지 않았고 뷰 편집도 요청하지 않음 → 전체 표시, 편집 불가
{
  "view_rule": {
    "allow_edit": false,
    "visibility": {
      "all_visible": true
    }
  }
}

// 상황 C: 사용자가 특정 뷰를 언급 → 지정한 뷰만 표시
{
  "view_rule": {
    "allow_edit": false,
    "visibility": {
      "all_visible": false,
      "visible_views": ["표 뷰", "칸반 뷰"]
    }
  }
}
```

**주의**:
- `all_visible`이 `false`이면 `visible_views`는 비워 둘 수 없으며 표시할 뷰를 하나 이상 지정해야 한다
- `biz_type`이 `query_form_view`인 뷰는 `visible_views`에 넣을 수 없다(표시 여부를 구성할 수 없음)

---

### 필드 권한 (FieldRule)

```json
{
  "field_rule": {
    "field_perm_mode": "specify",
    "field_perms": {
      "금액": "edit",
      "비고": "read",
      "비밀번호": "no_perm"
    },
    "allow_edit_and_modify_option_fields": [],
    "allow_edit_and_download_file_fields": []
  }
}
```

| 필드 | 유형 | 설명 |
|------|------|------|
| `field_perm_mode` | string | 필드 권한 모드 |
| `field_perms` | map\<string, string\> | 필드 이름 → 권한. `field_perm_mode`가 `specify`일 때만 유효 |
| `allow_edit_and_modify_option_fields` | []string | 옵션 추가/삭제/수정을 허용할 필드 이름 목록 |
| `allow_edit_and_download_file_fields` | []string | 첨부 파일 다운로드를 허용할 필드 이름 목록 |

**field_perm_mode 선택 값**:

| 값 | 설명 |
|----|------|
| `all_edit` | 모든 필드 편집 가능. 단, 옵션은 추가/삭제/수정 불가 |
| `all_read` | 모든 필드 읽기 가능 |
| `specify` | 필드 권한 지정(`field_perms`와 옵션 추가/삭제/수정 권한을 추가로 설정 가능) |
| `no_perm` | 권한 없음 |

**field_perms에서 개별 필드의 권한 값**:

| 값 | 설명 |
|----|------|
| `edit` | 편집 가능(추가 및 읽기 권한 포함) |
| `create` | 추가 가능(읽기 권한 포함) |
| `read` | 읽기 가능 |
| `no_perm` | 권한 없음 |

**⚠️ field_perms 중요 규칙**:
1. 쓰기 전에 반드시 필드의 `type`을 먼저 확인한다
2. Formula / Lookup / AutoNumber 유형 필드는 `read` 또는 `no_perm`으로 **반드시 강제** 강등하며, `edit` 설정은 **엄격히 금지**한다
3. 시스템 필드 4개를 제외한 모든 필드를 반드시 출력한다
4. `allow_edit_and_modify_option_fields`: 사용자가 "옵션 추가/삭제/수정 허용"을 명시적으로 요청한 경우에만 구성하며, 그렇지 않으면 반드시 빈 배열 `[]`이어야 한다. SingleSelect / MultiSelect 유형만 지원하며 **Stage(단계) 유형 필드를 포함하는 것은 엄격히 금지**한다
5. `allow_edit_and_download_file_fields`: 사용자가 요청하지 않으면 설정하지 않으며, `field_perm_mode`가 `specify`일 때만 설정할 수 있다

---

### 레코드 권한 (RecordRule)

```json
{
  "record_rule": {
    "record_operations": ["add"],
    "edit_filter_rule_group": {
      "conjunction": "and",
      "filter_rules": [
        {
          "conjunction": "and",
          "filters": [
            {
              "field_name": "부서",
              "operator": "is",
              "filter_values": ["재무팀"]
            }
          ]
        }
      ]
    },
    "other_record_all_read": true
  }
}
```

| 필드 | 유형 | 설명 |
|------|------|------|
| `record_operations` | []string | 레코드 작업 권한. `TablePerm = edit`일 때만 유효 |
| `edit_filter_rule_group` | FilterRuleGroup | 편집 가능한 레코드의 필터 조건. 범위가 모든 레코드이면 이 필드는 비움 |
| `other_record_all_read` | bool | 모든 레코드를 읽을 수 있는지 여부. 모두 읽을 수 있으면 `true`, 그 외에는 `false` |
| `read_filter_rule_group` | FilterRuleGroup | 읽을 수 있는 레코드의 추가 필터 규칙. 읽기 범위와 편집 범위가 다를 때만 설정(`other_record_all_read = false`가 전제) |

**record_operations 선택 값**:

| 값 | 설명 |
|----|------|
| `add` | 레코드 추가 가능 |
| `delete` | 레코드 삭제 가능 |

---

### 필터 조건 (FilterRuleGroup)

```json
{
  "conjunction": "and",
  "filter_rules": [
    {
      "conjunction": "and",
      "filters": [
        {
          "field_name": "부서",
          "operator": "is",
          "field_type": "SingleSelect",
          "filter_values": ["재무팀"]
        }
      ]
    }
  ]
}
```

**FilterRuleGroup 구조**:

| 필드 | 유형 | 설명 |
|------|------|------|
| `conjunction` | string | 논리 접속어: `and` / `or` |
| `filter_rules` | []FilterRule | 필터 규칙 배열 |

**FilterRule 구조**:

| 필드 | 유형 | 설명 |
|------|------|------|
| `conjunction` | string | 논리 접속어. 기본값 `and` |
| `filters` | []Filter | 필터 조건 배열 |

**Filter 구조**:

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `field_name` | string | 예 | 필드 이름. `can_filter`가 `true`인 필드만 가능. `field_type`이 `CreatedUser`이면 반드시 비움 |
| `operator` | string | 예 | 연산자. 아래 표 참고 |
| `field_type` | string | 예 | 필드 유형. 지원 대상: SingleSelect / MultiSelect / User / CreatedUser / Stage / Number 계열 필드(진행 막대, 평점, 통화 포함) 및 일부 Formula / LookUp 필드(`can_filter = true` 기준) |
| `reference_type` | string | 조건부 | 참조 유형. `field_type`이 수식 또는 참조 필드이면 반드시 값을 지정하고, 그 외에는 지정할 수 없음 |
| `filter_values` | []string | 조건부 | 필터 값. `operator`가 `isEmpty` / `isNotEmpty`이면 설정하지 않고, `field_type`이 `User`일 때도 설정할 필요 없음. 그 외에는 반드시 설정. 값은 옵션의 `name` |
| `field_ui_type` | string | 조건부 | 이 필드에 값이 있으면 반드시 작성 |
| `is_invalid` | bool | 아니요 | 필터 조건의 유효성 판단 |

**operator 선택 값**:

| 값 | 설명 |
|----|------|
| `is` | 같음 |
| `isNot` | 같지 않음 |
| `contains` | 포함 |
| `doesNotContain` | 포함하지 않음 |
| `isEmpty` | 비어 있음 |
| `isNotEmpty` | 비어 있지 않음 |
| `isGreater` | 초과 |
| `isGreaterEqual` | 이상 |
| `isLess` | 미만 |
| `isLessEqual` | 이하 |

**주의**:
- `field_type`, `field_ui_type`, `reference_type`은 역할을 생성/업데이트할 때 서버의 filterFiller가 자동으로 채우므로, 클라이언트는 보통 `field_name`, `operator`, `filter_values`만 전달하면 된다

---

## 기본 권한 전략과 리스크 관리 규칙

역할 구성 JSON을 만들 때는 **기본 거부 및 최소 권한** 전략을 따른다. 사용자가 명시적으로 언급하지 않은 권한은 일절 열지 않으며, "합리적 추측"이나 "일반적인 관행"을 이유로 권한 범위를 임의로 넓히지 않는다.

### 기본 비활성 항목

다음 기능은 사용자가 명시하지 않으면 **기본적으로 비활성**이다:

| 기능 | 기본값 | 활성 조건 |
|------|--------|----------|
| 언급되지 않은 테이블에 대한 모든 접근 | `no_perm` | 사용자가 해당 테이블을 명시적으로 언급 |
| 대시보드 접근 | 구성하지 않음 | 사용자가 해당 대시보드를 명시적으로 언급 |
| `base_rule_map.copy` | `false` | 사용자가 "복사 허용"을 명시적으로 요청 |
| `base_rule_map.download` | `false` | 사용자가 "다운로드/인쇄/사본 허용"을 명시적으로 요청 |
| `record_operations`의 `delete` | 포함하지 않음 | 사용자가 "삭제 허용"이라고 명시하거나 강한 의미의 표현("완전 관리", "삭제와 수정 가능")을 사용 |

---

### Editor / Reader의 권한 상한 규칙
1. Editor와 Reader는 권한 구성을 수정할 수 있지만 다음 상한 제약이 함께 적용된다:
2. Reader의 어떤 권한 항목도 「읽기만 가능」을 넘을 수 없다
3. Reader는 편집, 추가, 삭제 관련 권한을 일절 가질 수 없다. Editor의 권한은 수정할 수 있지만 그 기능 범위는 고급 권한 기능이 상한이다.

### 권한 대상 선택

**주의**:
- 사용자가 명확히 가리킨 권한 대상에 대해서만 구성을 생성한다(명시한 테이블 이름, 대시보드 이름, 또는 "현재 테이블", "이 표"처럼 하나의 대상으로 해석할 수 있는 지칭)
- 업무 상식, 직무, 이름의 유사성, 다른 역할의 과거 구성을 근거로 권한 대상을 추론하거나 넓히는 것은 **엄격히 금지**한다
- 사용자가 명시적으로 언급하지 않은 대상에는 어떤 권한 구성도 생성하지 않으며 `no_perm`으로 간주한다

---

### 레코드 작업 기본 전략

**주의**:
- 사용자가 언급하지 않으면 기본적으로 `add`를 포함하고 `delete`는 포함하지 않는다
- 읽기 범위는 기본적으로 편집 범위에 맞춘다: 사용자가 편집 범위만 설명하고 읽기 범위를 말하지 않으면 읽기 범위를 편집 범위와 같게 유지하며 임의로 넓히지 않는다
- 읽기 범위와 편집 범위가 같으면 `read_filter_rule_group`을 생성해서는 **안 된다**. `other_record_all_read = false`, `read_filter_rule_group = null`로 설정한다

**⚠️ 레코드 작업 제한**:
1. `perm`이 `read_only`이면 `record_rule.record_operations`는 **비워 두어야만 한다**
2. 동기화 테이블(`is_sync = true`)은 레코드 추가와 삭제를 **엄격히 금지**한다

---

### field_perms 구성 SOP

`field_perms`를 생성할 때는 모호한 "상속" 개념에 의존하는 것을 **엄격히 금지**하며, 반드시 다음 단계에 따라 실행한다:

| 단계 | 작업 | 설명 |
|------|------|------|
| 1. 기준 설정 | `perm = edit` → 모든 필드를 `"edit"`로 사전 설정. `perm = read_only` → 모두 `"read"`로 사전 설정 | `base_table_info`의 전체 필드 기준 |
| 2. 물리적 강등 | Formula / Lookup / AutoNumber 및 시스템 필드 → `"read"`로 강제 강등 | 변경 불가 필드는 `edit` 설정 엄격 금지 |
| 3. 사용자 덮어쓰기 | 사용자가 특정 권한을 **명시적으로 지정한** 필드에만 `no_perm` / `read` / `create` 적용 | 명시하지 않은 필드는 기준값 유지 |
| 4. 필터 오판 방지 | `filter_rules`에 쓰는 필드의 기준값이 `"edit"`이고 사용자가 강등을 요청하지 않았으면 → **`"edit"` 유지** | 필터 조건은 필드의 편집 가능 여부에 영향을 주지 않음 |
| 5. 필터 의존 폴백 | `filter_rules`에 나오는 필드는 누락을 **허용하지 않으며** 권한은 최소 `"read"` | 최종 검증 단계 |

**⚠️ field_perm_mode 선택 규칙**:
1. 사용자가 "모든 필드", "전체 필드"처럼 전체를 뜻하는 표현을 쓰고 옵션 추가/삭제/수정을 요청하지 않으면 **반드시** `all_edit` / `all_read`를 사용하며, 필드별 `specify`로 바꾸는 것은 **엄격히 금지**한다
2. 다음 경우에만 `specify`를 사용한다: 사용자가 필드 수준의 차등 요구를 명확히 제시했거나, 필드마다 목표 권한이 뚜렷이 다르거나, 옵션 추가/삭제/수정 권한 구성을 명확히 요청한 경우
3. 시스템 필드의 강제 제약에 따른 자동 강등은 차이로 **보지 않으며** `specify`를 유발하지 않는다
4. "~만", "~만 가능", "일부" 같은 한정 표현이 있으면 범위 밖의 필드는 그 한정어의 반대 방향으로 설정한다

**⚠️ 동기화 테이블 제한**: `is_sync = true`인 테이블은 필드를 `edit` 또는 `create`로 설정하는 것을 **엄격히 금지**한다

---

### 뷰 권한 기본 전략

**판단 절차(반드시 순서대로 실행하고 해당하면 중단)**:

1. **먼저 사용자가 특정 뷰 이름을 언급했는지 판단한다**("칸반 뷰 표시", "간트 차트 편집 불가" 등)
  - **예** → `all_visible = false`. `visible_views`에는 사용자가 "표시"라고 명시한 뷰 이름(viewID 아님)만 포함하며, 언급하지 않은 뷰는 보이지 않는 것으로 간주
  - **아니요**(사용자가 어떤 뷰도 언급하지 않음) → `all_visible = true`
2. `allow_edit`의 기본값은 `false`이며, 사용자가 "뷰 편집 가능", "뷰 추가/삭제 가능", "뷰 관리 가능"을 명확히 요청한 경우에만 `true`로 설정한다. `true`로 설정해도 `visibility` 필드는 **반드시** 포함해야 한다(뷰 권한 상황 A 참고)
3. `all_visible`이 `false`이면 `visible_views`는 **비워 둘 수 없으며** 뷰를 하나 이상 포함해야 한다

**❌ 흔한 오류 — `visibility` 필드 누락:**
```json
// 오류! visibility 누락
{ "view_rule": { "allow_edit": false } }
```
**✅ 올바른 작성법:**
```json
// 전체 표시라도 visibility를 반드시 명시해야 한다
{ "view_rule": { "allow_edit": false, "visibility": { "all_visible": true } } }
```

---

### 필드 유형과 필터 연산자의 강한 제약 관계

필드를 레코드 필터 조건에 사용할 때 필드 유형(FieldType)과 사용 가능한 연산자(Operator)는 고정된 결합 관계를 갖는다:

**User / CreatedUser 유형 필드:**
- `contains` 연산자만 사용 가능
- `is`, `isNot` 같은 정확 일치 연산자는 사용 불가
- 필터 조건에 구체적인 값을 쓸 필요 없음(시스템이 현재 멤버를 자동 매칭)

**SingleSelect, Stage 유형 필드:**
- `is`와 `isNot` 연산자는 **단일 옵션** 매칭에만 사용할 수 있으며 여러 값에는 사용 불가
- 사용자가 "필드 값이 특정 옵션 하나와 같다/다르다"라고 표현하면(예: "근태 상태가 출근이 아님"), Agent는 반드시 `is` / `isNot`을 사용하고 filter_values에는 단일 값만 넣어야 한다.
- 사용자가 "필드 값이 여러 옵션의 집합과 같다/다르다"라고 표현하면(예: "학력이 전문대졸과 기타가 아님"), Agent는 반드시 `contains` / `doesNotContain`을 사용하고 여러 옵션을 filter_values에 넣어야 한다.
- `contains` / `doesNotContain`의 filter_values에는 여러 값을 넣을 수 있으며 OR 관계를 뜻한다

**MultiSelect 유형 필드:**
- `is` / `isNot`: filter_values에 여러 옵션 입력 허용
  - operator = is이고 A, B를 선택하면 해당 필드가 A와 B를 **동시에 포함**한다는 의미(A&B)이며, "A와 같거나 B와 같음"이 아니다
  - 사용자가 "옵션 중 하나라도 포함"이라고 표현하면 contains로 구현하는 것 외에, is를 사용하고 filter_rules.conjunction = or를 함께 써서 구현할 수도 있다
- `contains` / `doesNotContain`: "옵션 중 하나라도 포함/어느 것도 포함하지 않음"을 표현하며 filter_values에 여러 옵션을 넣을 수 있다(시스템은 "하나라도 일치"로 처리). "A와 같거나 B와 같음"을 표현하려면 여러 필터 조건으로 나누고 「또는」으로 결합해야 한다.

**백분율 필드**
- query의 "숫자" 필터 조건에 백분율이 포함되면 사용자가 준 수치를 그대로 옮긴다(백분율은 모두 소수로 바꿈). 예를 들어 "20%보다 큼"은 "0.2보다 큼", "xx율이 60보다 작음"은 "0.6보다 작음"이 된다.

### 필터에 사용되는 필드의 field_perms 권한 필수 요건

어떤 필드(시스템 필드에는 이 요건이 없음)가 「특정 조건을 만족하는 레코드」의 필터 조건에 사용되면, 시스템은 현재 테이블 권한과 레코드 권한에 따라 다음의 **변경 불가 제약**을 자동으로 적용한다:

**필터 필드의 읽기/쓰기 일관성:**
- 테이블 권한이 edit이고 필드 유형이 【편집 가능 필드】에 속하면, 사용자가 명시적으로 강등을 요청하지 않는 한 필터 필드는 edit 권한을 유지해야 한다.
- 필드가 필터 조건에 사용된다는 이유로 read로 강등하는 것은 엄격히 금지한다. 필터 조건은 필드가 보이기만 하면 되며 읽기 전용을 요구하지 않는다.

**레코드를 추가할 때의 필드 최소 권한:**
- 레코드 권한에 「레코드 추가 가능」이 포함된 경우에만, 레코드를 추가할 때 필터 조건 필드를 올바르게 쓸 수 있도록 필드가 최소한 추가 가능(create)이어야 한다.
- 현재 레코드 권한이 「읽기만 가능」이면 이 제약은 적용되지 않는다.

**필드의 편집 가능(edit) 여부는 강제 요건이 아니며**, 구체적인 권한 설계에 따라 결정되고 infra의 강제 제약 범위에 속하지 않는다.

위와 같이 시스템이 자동으로 적용한 필드 권한은 수동으로 취소하거나 낮출 수 없다.