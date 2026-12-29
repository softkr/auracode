
# drive +download

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Lark Drive에서 파일을 로컬로 다운로드한다.

## 명령

```bash
# 지정 경로로 다운로드
lark-cli drive +download --file-token boxbc_xxx --output ./report.pdf

# token만 주면 기본으로 현재 디렉터리에 같은 이름의 파일로 저장
lark-cli drive +download --file-token boxbc_xxx
```

## URL 해석

Lark 파일 URL에서 token 추출:

```
https://xxx.feishu.cn/drive/file/boxbc_xxx
                                  ^^^^^^^^^
                                  file_token
```

## 참고

- [lark-drive](../SKILL.md) -- Drive 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터
