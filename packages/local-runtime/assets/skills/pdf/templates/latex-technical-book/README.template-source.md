# 한국어 기술 출판물 LaTeX 템플릿

한국어 기술서 출판용 LaTeX 템플릿으로, 컴퓨터 과학 교재, 알고리즘서, 시스템 설계서, 실무 엔지니어링 전문서에 적합하다. 템플릿은 B5
/ 16절에 가까운 `176mm × 250mm` 크기를 사용해 A4보다 정식 한국어 기술서 견본에 가깝다.

## 컴파일

```bash
latexmk -xelatex -interaction=nonstopmode main.tex
```

또는 수동으로:

```bash
xelatex main.tex
bibtex main
makeindex main
xelatex main.tex
xelatex main.tex
```

## 파일 구조

```text
technical-book-latex-template/
├── main.tex
├── references.bib
├── frontmatter/
│   ├── copyright.tex
│   └── preface.tex
├── chapters/
│   ├── chapter01.tex
│   ├── chapter02.tex
│   └── chapter03.tex
├── backmatter/
│   └── appendix.tex
└── figures/
```

## 주요 특징

- B5 / 16절 한국어 기술서 판형: `176mm × 250mm`.
- 양면 조판이며 장은 기본적으로 오른쪽 페이지에서 시작한다.
- 한국어 환경 이름: 정의, 정리, 예, 핵심 안내, 흔한 오해, 연습문제, 이 장의 더 읽을거리.
- 알고리즘 의사코드, 코드 목록, 표, 참고문헌, 색인을 지원한다.
- `hyperref`로 클릭 가능한 목차와 참조를 생성한다.

## 정식 출판 전 권장 사항

출판사에 정식으로 넘기기 전에 판형, 판면, 여백, 글꼴 라이선스, ISBN, 판권지, CIP 정보, 도표 해상도, 인쇄 재단 여분 규격을 확인한다.

## 현재 스타일

이 템플릿은 `harness-book` 완성본과 같은 기술 출판 스타일로 갱신했으며, 범용 자리표시 내용은 유지한다.

- O'Reilly / 기술 동물 표지 스타일로, 기본은 TikZ 동물 선화 자리표시를 쓴다. 이전 표지는
  `\maketechbooktitleClassic`으로 남겨 두며 기본적으로 컴파일하지 않는다.
- 목차 번호와 쪽 번호는 빨간색으로 강조하고, 본문 목차 글자는 검은색을 유지한다.
- 본문에는 첫 글자 내려쓰기, 인용 상자, 안내 상자, 도식 상자, 저채도 코드 강조, 자동 줄 바꿈되는 인라인 코드 경로 등의 스타일이 있다.
- 머리말에는 현재 소절 제목만 표시하고, 꼬리말에는 책 제목, 출판 표지, 쪽 번호를 표시한다.

정식 출간 시에는 `main.tex`의 도서 메타데이터, 머리말, 장 파일, 표지 삽화를 교체하는 것을 권장한다.
