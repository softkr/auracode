# Anti-Patterns — Aura에서 실제로 본 skill 반례

> 이 목록은 외부에서 베낀 것이 아니라, Aura 프로젝트에서 실제로 본 skill 실패 사례에서 추린 것이다. 각 항목에 "왜 안티패턴인가 + 어떻게 고칠 것인가"를 적었다.

## 1. `.env` / `.env.example` / `.gitignore`를 기본으로 만든다

**반례 출처**: 이전 버전의 `{{DATA_DIR}}/skills/skill-creator/SKILL.md`가 `.env.example`을 default scaffold로 삼았다.

**왜 안티패턴인가**:
- 대부분의 skill은 외부 자격 증명이 필요 없다(예: `pdf`, `mavis`)
- 근거 없이 `.env`를 만들면 사용자에게 "반드시 설정해야 한다"는 착각을 준다
- `.gitignore`는 저장소 수준의 관심사이므로 skill 패키지에 넣으면 안 된다

**고치는 법**: skill이 실제로 API key 같은 외부 자격 증명을 필요로 할 때에만 만든다. skill을 만들 때 "외부 설정이 필요한가요?"를 먼저 확인한다.

## 2. README.md / CHANGELOG.md / INSTALLATION.md를 skill 디렉터리에 넣는다

**반례 출처**: 외부 marketplace에서 가져온 skill(일부 ClawHub skill 등)은 같은 디렉터리에 `.md` 파일이 5개 있었다.

**왜 안티패턴인가**:
- skill 디렉터리는 LLM이 읽는 것이지 사람에게 보여 주는 제품 문서가 아니다
- README/CHANGELOG/INSTALLATION은 사람 사용자를 위한 것이라 모델 context를 잡아먹는다
- 모델은 이 파일들을 읽어야 할지 알 수 없어 token을 낭비한다

**고치는 법**: skill 패키지에는 LLM 실행에 필요한 파일만 둔다. 버전 변화 정보는 git history에 두고, 사용 설명은 SKILL.md의 `When to use`에 적는다.

## 3. ALWAYS / NEVER / MUST로 모델을 옭아맨다

**반례**:
```markdown
## Procedure
1. ALWAYS read the entire codebase first
2. NEVER use any tool other than Read
3. MUST output JSON
```

**왜 안티패턴인가**:
- ALWAYS/NEVER를 잔뜩 읽은 모델은 글자 그대로의 규칙에 과적합해 판단력을 잃는다
- why를 설명하지 않으면, 모델은 경계 상황에서 경직되게 실행하거나 아예 포기한다
- 합리적인 예외("이번에는 작은 패치만 필요하고 codebase 전체를 읽을 필요는 없다" 등)를 만나면 모델이 막힌다

**고치는 법**: "왜 이렇게 하는지"와 "그러지 않으면 생기는 결과"를 적는다. 예:
```markdown
1. 먼저 codebase의 대략적인 구조를 읽는다(근거 없는 가정으로 파일을 잘못 고치지 않기 위해)
2. Read를 우선 쓰고, 필요하면 Grep도 쓸 수 있다(Read는 느리지만 정확하고, Grep은 빠르지만 누락될 수 있다)
3. JSON 형식으로 출력한다. 하위 스크립트가 파싱하기 때문이다. JSON이 맞지 않으면(예: 순수 서술형 답변) markdown으로 바꾸되, 마지막에 "출력 형식: markdown"이라고 분명히 밝힌다
```

## 4. description에 키워드만 쌓는다

**반례**:
```yaml
description: PDF, text, extract, OCR, parse, document, file, read
```

**왜 안티패턴인가**:
- "언제 쓰는지"를 말하지 않아, LLM이 키워드만 맞으면 맥락과 상관없이 트리거한다
- "언제 쓰지 않는지"를 말하지 않아, 비슷한 skill(pdf 등)과 트리거가 충돌한다

**고치는 법**: `description-rubric.md`를 참고하며, What + When + Near misses를 반드시 포함한다.

## 5. skill 패키지 하나에 sub-skill / sub-agent를 여러 개 넣는다

**반례**: 외부에서 베껴 온 skill의 디렉터리에 `agents/`, `sub-skills/`, `commands/`, `hooks/`가 통째로 있었다.

**왜 안티패턴인가**:
- skill은 단일 기능 패키지이지 mini-platform이 아니다
- sub-skill이 많으면 트리거가 모호해져 LLM이 무엇을 활성화할지 모른다
- Aura에는 다중 agent 협업을 처리하는 Team Engine이 이미 있으므로 skill 안에 또 만들 필요가 없다

**고치는 법**: skill 하나에 명확한 기능 하나. 여러 agent 협업이 필요하면 Team Engine plan을 쓰고 skill 안에 넣지 않는다.

## 6. SKILL.md가 지나치게 길고(>500줄) 전부 메인 파일에 넣는다

**반례 출처**: 일부 커뮤니티 skill은 SKILL.md가 1000줄을 넘고, 사고 모델 11개 / 4-tier 복잡도 같은 메타 이론을 담았다.

**왜 안티패턴인가**:
- skill이 트리거되면 이 1000줄이 전부 context에 들어가 사용자 대화 공간을 밀어낸다
- 메타 이론의 상당수는 skill 작성자를 위한 것이지 실행하는 LLM을 위한 것이 아니다

**고치는 법**: SKILL.md 본문은 500줄 이하로 하고, 자세한 참고 자료는 `references/<topic>.md`로 분리하며, 메인 파일에서 "references/foo.md 참고"로 참조한다. LLM은 필요할 때 읽는다.

## 6.5 SKILL.md를 README / 튜토리얼 / API 문서처럼 쓴다

**반례**: 메인 파일이 "What this tool does", "How it works", "Command line usage", "As a Python module"로 가득하고, 긴 예시 명령 목록까지 붙어 있다.

**왜 안티패턴인가**:
- skill은 다른 모델이 실행하는 것이지 사람이 읽는 제품 설명이 아니다
- 배경 소개, 기능 안내, 모듈 예시는 정말 중요한 실행 규약을 희석한다
- 이런 내용은 frontmatter의 트리거 정보와 중복되기 가장 쉬워 context만 낭비한다

**고치는 법**:
- `description`은 "언제 트리거하고 / 어떤 경우에는 트리거하지 않는지"에 답한다
- 본문에는 procedure / output contract / failure handling / 아주 적은 수의 canonical examples만 남긴다
- 세부 사항이 필요하면 모델이 스크립트, `--help`, `references/`를 읽게 하는 편을 우선한다

## 7. Python 도구 체인을 쓴다(Aura 생태계와 불일치)

**반례**: 외부에서 베껴 온 skill에 `requirements.txt`, Python 스크립트, `pip install`이 필요한 의존성이 들어 있었다.

**왜 안티패턴인가**:
- Aura daemon / CLI는 Node.js / TypeScript ESM이다
- Python 의존성을 들이면 사용자 환경이 복잡해진다
- 대부분의 skill에 필요한 스크립트(검증, 집계)는 Node.js + 내장 fs로 충분하다

**고치는 법**: 스크립트는 Node.js로 작성하고 서드파티 npm 패키지에 의존하지 않는다(Aura가 원래 설치해 둔 것은 예외).

## 8. 외부 skill의 스크립트/템플릿/schema를 그대로 Aura에 넣는다

**반례**: 업스트림 skill-creator의 `quick_validate.py` / `evals.json` schema를 복사해 이름만 바꿔 그대로 썼다.

**왜 안티패턴인가**:
- 외부 schema는 외부 생태계(Python/외부 coding agent)에 맞춰 설계되어 Aura와 호환되지 않을 수 있다
- 베껴 와서 돌아간다 해도 "낯선 이식 장기"다. 이후 유지보수에서 왜 이렇게 썼는지 알 수 없다
- Aura 고유의 맥락(Team Engine, scratchpad, agent system)에는 다른 설계가 필요하다

**고치는 법**: 아이디어는 참고할 수 있지만 파일마다 Aura의 실제 필요에 맞춰 직접 구현한다. 자세한 내용은 `when-to-bundle-scripts.md` 참고.

## 9. "이 skill이 왜 존재하는지"를 설명하지 않는다

**반례**: frontmatter `description`이 빈약하고 본문도 곧장 `## Procedure`로 들어가, 트리거 경계가 불분명하다.

**왜 안티패턴인가**:
- LLM이 skill을 열지는 주로 `description`을 보고 결정한다
- `description`이 기능 경계와 near misses를 분명히 하지 않으면, 모델이 트리거를 놓치거나 잘못 트리거한다

**고치는 법**: What / When / Near misses를 먼저 `description`에 적는다. 본문에는 정말 필요할 때에만 입력 요구 사항을 보충하고, 트리거 목록을 다시 베끼지 않는다.

## 10. 외부 설치 스크립트 / install.sh에 기본으로 의존한다

**반례**: `install.sh`가 사용자의 `~/.bashrc` / `~/.zshrc`를 자동으로 수정했다.

**왜 안티패턴인가**:
- skill은 프로토콜 산출물이므로 부작용이 있으면 안 된다
- 사용자는 shell config 수정에 극도로 민감하다
- Aura가 알아서 skill을 발견해 로드하므로 install 스크립트가 필요 없다

**고치는 법**: skill 패키지에 install.sh를 넣지 않는다. 외부 의존성이 정말 필요하면 SKILL.md의 `## Setup`(이번에 필요할 때에만 두는 절)에 "직접 X를 해 주세요"라고 분명히 적는다.

## 11. Shell 명령을 bash 버전만 쓰고 Windows 대응을 하지 않는다

**반례 출처**: 초기 skill은 `python3 scripts/xxx.sh | grep "Page size"` 같은 bash 명령만 적어 Windows 사용자는 실행할 수 없었다.

**왜 안티패턴인가**:
- Aura는 Windows에서 PowerShell로 명령을 바로 실행하며, Unix 폴백 계층이 없다
- `python3`(Windows에서는 보통 `python`), `grep`, `sed`, `/tmp/` 등은 PowerShell에 없거나 동작이 다르다
- 사용자가 skill 하나를 돌리려고 명령을 직접 번역해야 해서는 안 된다

**고치는 법**: skill에 shell 명령, 스크립트 호출, `python3` 참조가 있으면 `## Windows (win32) platform notes` 단락을 추가해 PowerShell 동등 명령이나 크로스 플랫폼 대안을 제공한다. 순수 절차 skill은 건너뛰어도 된다.
