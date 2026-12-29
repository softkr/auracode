
# minutes +download

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Minutes의 오디오/비디오 미디어 파일을 로컬에 다운로드하거나 1일간 유효한 다운로드 링크를 가져온다. 읽기 전용 작업.

이 skill에 대응하는 shortcut: `lark-cli minutes +download`.

## 명령

```bash
# 단일 Minutes의 오디오/비디오 파일 다운로드
lark-cli minutes +download --minute-tokens obcnq3b9jl72l83w4f149w9c

# 출력 경로 지정
lark-cli minutes +download --minute-tokens obcnq3b9jl72l83w4f149w9c --output ./meeting.mp4

# 파일을 다운로드하지 않고 다운로드 링크만 가져오기(1일간 유효)
lark-cli minutes +download --minute-tokens obcnq3b9jl72l83w4f149w9c --url-only

# 여러 Minutes 일괄 다운로드
lark-cli minutes +download --minute-tokens obcnq3b9jl72l83w4f149w9c,obcnexa7814k4t41c446fzwj

# 지정한 디렉터리에 일괄 다운로드
lark-cli minutes +download --minute-tokens obcnq3b9jl72l83w4f149w9c,obcnexa7814k4t41c446fzwj --output ./downloads

# API 호출 미리보기
lark-cli minutes +download --minute-tokens obcnq3b9jl72l83w4f149w9c --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--minute-tokens <tokens>` | 예 | Minutes Token, 쉼표로 구분해 일괄 처리 가능(최대 50개) |
| `--output <path>` | 아니요 | 출력 경로: token이 하나면 파일 경로, 일괄이면 디렉터리(기본값 현재 디렉터리) |
| `--overwrite` | 아니요 | 기존 출력 파일 덮어쓰기 |
| `--url-only` | 아니요 | 파일을 다운로드하지 않고 다운로드 링크만 반환 |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 핵심 제약

### 1. Minutes의 전사가 완료되어야 함

오디오/비디오 파일은 Minutes 전사가 끝난 뒤에만 다운로드할 수 있다. Minutes가 아직 준비되지 않았으면 API가 `2091003` 오류를 반환한다.

### 2. 다운로드 링크는 1일간 유효

`--url-only`가 반환하는 링크는 1일간 유효하며, 만료되면 다시 가져와야 한다.

### 3. 호출 빈도 제한

API는 초당 5회로 제한되므로 일괄 다운로드 시 빈도 조절에 주의한다.

### 4. 필요한 권한

| 신원 | 필요한 권한 |
|------|---------|
| user / bot | `minutes:minutes.media:export` |

## 출력 결과

### 다운로드 모드(기본값)

```json
{
  "saved_path": "인터뷰 1건 & 사례.mp4",
  "size_bytes": 52428800
}
```

| 필드 | 설명 |
|------|------|
| `saved_path` | 파일이 저장된 로컬 경로 |
| `size_bytes` | 파일 크기(바이트) |

### URL 모드(--url-only)

```json
{
  "download_url": "https://..."
}
```

| 필드 | 설명 |
|------|------|
| `download_url` | 미디어 파일 다운로드 링크(1일간 유효) |

## minute_token을 얻는 방법

| 출처 | 얻는 방법 |
|------|---------|
| Minutes URL | URL 끝에서 추출, 예: `https://sample.feishu.cn/minutes/obcnq3b9jl72l83w4f149w9c` → `obcnq3b9jl72l83w4f149w9c` |
| Minutes 메타 정보 조회 | `lark-cli minutes minutes get --params '{"minute_token": "obcn..."}'` |
| 회의록 조회 | `lark-cli vc +notes --meeting-ids <id>` 반환 결과에 연결된 Minutes token |

## 자주 발생하는 오류와 해결

| 오류 현상 | 오류 코드 | 근본 원인 | 해결 방법 |
|---------|--------|---------|---------|
| 잘못된 파라미터 | 2091001 | minute_token 형식이 올바르지 않음 | token이 온전한지 확인(24자) |
| 리소스 없음 | 2091002 | token이 존재하지 않음 | minute_token이 정확한지 확인 |
| Minutes가 아직 준비되지 않음 | 2091003 | 전사 미완료 | 전사가 끝난 뒤 재시도 |
| 리소스 삭제됨 | 2091004 | Minutes가 삭제됨 | Minutes 파일이 아직 있는지 확인 |
| 권한 부족 | 2091005 | 읽기 권한 없음 | 해당 Minutes에 접근 권한이 있는지 확인 |
| `missing required scope(s)` | — | 앱에 권한이 없음 | `auth login --scope "minutes:minutes.media:export"` 실행 |

## 안내

- 오디오/비디오 파일은 클 수 있으며, 다운로드에는 고정 시간 제한이 없다(사용자가 Ctrl+C로 취소).
- `--output`을 지정하지 않으면 Minutes의 원래 제목을 파일명으로 사용한다(예: `Office Oncall 프로세스 2.0 설명회.mp4`).
- Minutes의 회의록 내용(축어록, AI 요약 등)을 가져오려면 [vc +notes](../../lark-vc/references/lark-vc-notes.md)를 사용하세요.

## 참고

- [lark-minutes](../SKILL.md) — Minutes 전체 명령
- [lark-vc-notes](../../lark-vc/references/lark-vc-notes.md) — 회의록 조회
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
