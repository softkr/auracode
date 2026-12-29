# drive +import

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

로컬 파일(Word, TXT, Markdown, Excel 등)을 가져와 Lark 온라인 클라우드 문서(docx, sheet, bitable)로 변환한다. 내부적으로 `POST /open-apis/drive/v1/import_tasks` API로 가져오기 작업을 만들고, shortcut 안에서 `GET /open-apis/drive/v1/import_tasks/:ticket`을 제한 횟수만큼 폴링한다.

> [!IMPORTANT]
> 사용자가 "로컬 Excel / CSV를 Base / bitable 문서로 가져와 줘"라고 하면 첫 단계에서 반드시 `drive +import --type bitable`을 사용해야 한다.
> 이것은 Drive 가져오기 상황이며, `lark-base`의 테이블 생성 / 레코드 쓰기 상황이 아니다.
> 가져오기가 끝나 새 문서의 `token` / `url`을 얻은 뒤에야 이후의 필드, 레코드, 뷰 같은 테이블 내부 작업을 `lark-cli base +...`로 전환한다.

## 명령

```bash
# Markdown을 새 버전 문서(docx)로 가져오기
lark-cli drive +import --file ./README.md --type docx

# Excel을 스프레드시트(sheet)로 가져오기
lark-cli drive +import --file ./data.xlsx --type sheet

# Excel을 Base(bitable)로 가져오기
lark-cli drive +import --file ./crm.xlsx --type bitable --name "고객 대장"

# 지정 폴더로 가져오고, 가져온 뒤의 파일 이름 지정
lark-cli drive +import --file ./data.csv --type bitable --folder-token <FOLDER_TOKEN> --name "가져온 테이블"

# 내부 호출 체인 미리 보기(업로드 -> 작업 생성 -> 폴링)
lark-cli drive +import --file ./README.md --type docx --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--file` | 예 | 로컬 파일 경로. 파일 확장자로 `file_extension`을 자동 추론한다. 파일은 해당 형식의 가져오기 크기 제한을 만족해야 하며, 20MB를 넘지만 허용 범위 안이면 자동으로 분할 업로드로 전환한다 |
| `--type` | 예 | 가져올 대상 클라우드 문서 형식. 선택 값: `docx` (새 버전 문서), `sheet` (스프레드시트), `bitable` (Base) |
| `--folder-token` | 아니요 | 대상 폴더 token. 전달하지 않으면 요청의 `point.mount_key`가 빈 문자열이 되며, Import API는 이를 Drive 루트 디렉터리로 가져오기로 해석한다 |
| `--name` | 아니요 | 가져온 온라인 클라우드 문서 이름. 전달하지 않으면 로컬 파일 이름에서 확장자를 뺀 값을 기본으로 쓴다 |

## 동작 설명

- **전체 실행 흐름**: 이 shortcut은 내부에 전체 흐름을 감싸고 있다:
  1. 원본 파일을 자동 업로드해 `file_token`을 얻는다:
     - 20MB 이하: 소재 업로드 API `POST /open-apis/drive/v1/medias/upload_all` 호출
     - 20MB 초과: 분할 업로드 `upload_prepare -> upload_part -> upload_finish`로 자동 전환
  2. `import_tasks` API를 호출해 가져오기 작업을 시작하며, 로컬 파일에서 확장자를 자동 추출해 마운트 지점(`mount_point`) 파라미터를 구성한다
  3. 가져오기 작업 상태를 자동 폴링한다. 내장 폴링 시간 안에 완료되면 가져오기 결과를 바로 반환하고, 완료되지 않으면 `ticket`, 현재 상태, 후속 조회 명령을 반환한다
- **기본 루트 디렉터리 동작**: `--folder-token`을 전달하지 않으면 shortcut은 빈 `point.mount_key`를 그대로 두며, Lark Import API는 이를 "호출자의 루트 디렉터리로 가져오기"로 본다.

### 지원하는 파일 유형 변환

로컬 파일 확장자와 대상 클라우드 문서 유형의 대응 관계는 다음과 같다:

| 로컬 파일 확장자 | 가져올 수 있는 유형 | 설명 |
|--------------|---------|------|
| `.docx`, `.doc` | `docx` | Microsoft Word 문서 |
| `.txt` | `docx` | 일반 텍스트 파일 |
| `.md`, `.markdown`, `.mark` | `docx` | Markdown 문서 |
| `.html` | `docx` | HTML 문서 |
| `.xlsx` | `sheet`, `bitable` | Microsoft Excel 표 |
| `.xls` | `sheet` | Microsoft Excel 97-2003 표 |
| `.csv` | `sheet`, `bitable` | CSV 데이터 파일 |

> [!IMPORTANT]
> 사용자가 말로 하는 "Base" / "bitable"은 명령에서는 모두 `--type bitable`에 대응한다.
>
> 파일 확장자와 대상 문서 유형이 맞아야 하며, 그렇지 않으면 검증 오류를 반환한다:
> - 문서류 파일(.docx, .doc, .txt, .md, .html)은 `docx`로**만** 가져올 수 있다
> - `.xlsx` / `.csv` 파일은 `sheet`나 `bitable`로**만** 가져올 수 있다
> - `.xls` 파일은 `sheet`로**만** 가져올 수 있다
> - 예: `.csv` 파일은 `docx`로 가져올 수 없고, `.md` 파일은 `sheet`로 가져올 수 없다

> [!IMPORTANT]
> `lark-cli drive +import --as bot`처럼 온라인 문서를 **앱 신원(bot)으로 가져와 만든** 경우, 어떤 결과가 **최종 온라인 문서 대상을 반환한** 뒤에 CLI는 **현재 CLI 사용자에게 해당 리소스의 `full_access`(관리 가능 권한)를 자동 부여하려고 시도한다**.
>
> 이 자동 승인이 발동하는 시점은 두 가지다:
> - `drive +import`의 내장 폴링 시간 안에 완료되면 `+import`에서 바로 자동 승인한다
> - `drive +import`가 먼저 `ready=false` / `timed_out=true`를 반환하고 이후 `lark-cli drive +task_result --scenario import --ticket <TICKET>`를 실행하면, 그 조회가 최종 온라인 문서 대상을 처음 받을 때 자동 승인한다
>
> 최종 온라인 문서 대상을 받은 그 결과에서만 `permission_grant` 필드를 반환해 승인 결과를 명확히 알려 준다:
> - `status = granted`: 현재 CLI 사용자가 해당 가져오기 결과의 관리 가능 권한을 받았다
> - `status = skipped`: 로컬에 사용할 수 있는 현재 사용자 `open_id`가 없거나 현재 결과에 승인할 대상이 아직 없어 자동 승인하지 않는다. 사용자에게 먼저 `lark-cli auth login`을 완료하게 한 뒤, AI / agent가 앱 신원(bot)으로 현재 사용자에게 권한을 부여하도록 안내할 수 있다
> - `status = failed`: 가져오기는 성공해 최종 온라인 문서를 반환했지만 사용자 자동 승인에 실패했다. 실패 원인이 함께 오며, 나중에 다시 시도하거나 bot 신원으로 해당 문서를 계속 처리하라고 안내한다
>
> `permission_grant.perm = full_access`는 해당 리소스에 "관리 권한"이 부여되었음을 뜻한다.
>
> **owner 이전을 임의로 실행하지 마세요.** 사용자가 owner를 자신에게 이전해야 한다면 반드시 별도로 확인하세요.

### 파일 크기 제한

확장자와 대상 유형의 일치 외에도, `drive +import`는 로컬 업로드 전에 형식별 크기 제한을 검증한다:

| 로컬 파일 확장자 | 가져오기 대상 | 크기 상한 |
|--------------|---------|---------|
| `.docx`, `.doc` | `docx` | 600MB |
| `.txt` | `docx` | 20MB |
| `.md`, `.mark`, `.markdown` | `docx` | 20MB |
| `.html` | `docx` | 20MB |
| `.xlsx` | `sheet`, `bitable` | 800MB |
| `.csv` | `sheet` | 20MB |
| `.csv` | `bitable` | 100MB |
| `.xls` | `sheet` | 20MB |

- 파일이 해당 상한을 넘으면 shortcut은 실제 업로드 전에 바로 검증 오류를 반환한다.
- "20MB를 넘으면 자동으로 분할 업로드로 전환"은 업로드 경로가 multipart로 바뀐다는 뜻일 뿐, 모든 형식이 20MB 초과 파일 가져오기를 허용한다는 뜻은 아니다.

- 가져오기 작업 실행이 실패하면 실패 시점의 `job_status`와 오류 정보를 반환한다.
- 내장 폴링이 시간 초과됐지만 작업이 아직 처리 중이면 shortcut은 성공으로 반환하며 다음을 포함한다:
  - `ready=false`
  - `timed_out=true`
  - `next_command`: 그대로 복사해 실행할 수 있는 후속 조회 명령. 예: `lark-cli drive +task_result --scenario import --ticket <TICKET>`
- `--as bot`을 쓰고 내장 폴링 시간 안에 최종 온라인 문서를 받았다면, 출력에 `permission_grant`가 추가되어 현재 CLI 사용자에게 관리 가능 권한을 자동 부여했는지 알려 준다.
- `--as bot`을 썼지만 현재 `ready=false`만 반환되면 아직 `permission_grant`를 반환하지 않는다. 반환값의 `next_command`를 계속 실행하고, `drive +task_result --scenario import`가 최종 문서를 받은 뒤 자동 승인이 발동하길 기다려야 한다.
- 지원하지 않는 파일 확장자면 실행 시 검증 오류가 발생한다.

### 시간 초과 후 계속 조회

`+import`의 내장 폴링 시간이 끝났는데 작업이 완료되지 않았으면, 반환 결과의 `ticket`으로 계속 조회한다:

```bash
lark-cli drive +task_result --scenario import --ticket <TICKET>
```

여기서 최종적으로 `ready=true`가 반환되고 `--as bot`을 썼다면, 결과에 `permission_grant`가 추가되어 현재 CLI 사용자에게 관리 가능 권한을 자동 부여했는지 알려 준다.

> [!CAUTION]
> `drive +import`는 **쓰기 작업**이다 —— 실행 전에 반드시 사용자의 의도를 확인한다.

## 참고

- [lark-drive](../SKILL.md) -- Drive 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터
