# 합성 예시: 이탈리아 비자 AcroForm 작성

이 사례는 PDF 필드 매핑만 시연한다. 인물, 증명서, 고용주, 연락처 정보는 모두 합성 데이터이며 실제 신청에 제출할 수 없다. 원본 PDF를 유지한 채 기존 AcroForm 필드에 기록한다. 정식 양식에 표지나 설명 페이지를 추가하지 않는다.

예시 파일:

- `../templates/form-fill-acroform/cases/italy-schengen-visa-example/field_values.case.json`
- `../templates/form-fill-acroform/cases/italy-schengen-visa-example/extract_pdfs_key_info.py`
- `../templates/form-fill-acroform/cases/italy-schengen-visa-example/USER-FINAL-SUMMARY.template.md`

## 사용 절차

1. `fill probe`로 AcroForm이 있는지 판단한다. 없으면 forms-guide의 overlay 절차로 처리한다.
2. `fill inspect`로 전체 필드 이름, 쪽 번호, 유형, 최대 길이, checkbox/radio의 선택 가능 값을 가져온다. 양식마다 다시 확인하며 예시 필드 이름을 그대로 가져다 쓰지 않는다.
3. 사용자가 제공한 자료에서 정보를 추출한다. 모르는 값은 비워 둔다. 예시의 `EXAMPLE PERSON`, `TEST00000`, 자리표시 연락처는 모두 출처가 있는 데이터로 바꾼다.
4. 날짜는 양식 요구에 맞게 변환하고, Latin-only 필드에는 해당하는 라틴 문자 표기를 쓴다. 원래 값, 출처, 변환 근거를 기록한다.
5. `qname`과 `page_no`로 필드를 특정한다. 같은 짧은 필드 이름이 서로 다른 부모 노드에 속할 수 있으므로 짧은 이름만으로 쓰지 않는다.
6. `fill apply`를 호출해 필드를 쓰고 쪽수, 가독성, 필드 값을 검증한다. 잘못된 필드, 잘못된 쪽 번호, 유효하지 않은 옵션은 오류를 내야 한다.
7. `fill rasterize`로 페이지마다 글자와 체크 상태를 확인한다. 사진, 서명 등 AcroForm이 아닌 항목은 본인이 직접 해야 할 일로 나열한다.
8. PDF와 별도의 작성 설명을 출력하고 누락 정보를 나열한다. 실행하지 않은 시각 검사를 통과했다고 주장하지 않는다.

이름, 여권 번호, 주소, 연락처는 사용자가 지정한 로컬 작업 디렉터리에만 두며, 스킬 사례나 제출 자료로 저장하지 않는다. 작성된 PDF는 소스 저장소에 커밋하지 않는다.
