# 이탈리아 비자 신청서 작성 안내 - {{APPLICANT_NAME}}

작성된 PDF를 생성했습니다: `{{OUTPUT_PDF}}`

## 자료에서 추출해 작성한 정보

- 성명: `{{SURNAME_PINYIN}} / {{GIVEN_PINYIN}}`
- 여권 번호: `{{PASSPORT_NUMBER}}`
- 생년월일: `{{DOB_DD_MM_YYYY}}`
- 출생지: `{{PLACE_OF_BIRTH}}`
- 현재 직업: `{{OCCUPATION_EN}}`
- 고용주: `{{EMPLOYER_EN}}`; 전화 `{{EMPLOYER_PHONE}}`
- 여행 목적: Tourism
- 목적국: Italy
- 최초 입국지: `ITALY - {{FIRST_ENTRY_CITY_EN}}`
- 입국일: `{{ARRIVAL_DD_MM_YYYY}}`
- 출국일: `{{DEPARTURE_DD_MM_YYYY}}`
- 체류 일수: `{{DURATION_DAYS}}`
- 첫날 숙소: `{{FIRST_HOTEL_NAME_ADDRESS}}`
- 비용 부담: 신청인 본인

## 누락/본인이 보충해야 할 정보

다음 정보는 제공된 자료에 명확히 나와 있지 않아 임의로 지어내지 않았습니다.

1. 여권 발급일, 만료일, 발급 기관.
2. 자택 주소, 실제 연락처 전화번호, 이메일.
3. 현재 국적, 출생 국가, 출생 시 국적.
4. 성별, 혼인 상태, 신분증 번호.
5. 최근 3년간 솅겐 비자 발급 여부, 지문 채취 여부와 관련 날짜.
6. 호텔 전화/팩스, 이메일. 이후 숙소 상세 목록도 모두 작성하려면 보충이 필요합니다.
7. 교통/숙박 선결제, 현금/신용카드 등 구체적인 지원 방식의 증빙 정보.
8. 신청 장소와 날짜, 서명(36/37번 항목과 마지막 서명란은 본인이 자필로 작성해야 합니다).
9. 사진(사진란은 보통 AcroForm 필드가 아니므로 직접 붙이거나 업로드해야 합니다).
10. 해당하는 경우: EU/유럽경제지역/스위스 가족 구성원 정보.
11. 미성년자의 보호자 정보. 신청인이 성인이면 보통 해당하지 않습니다.

## 검증 기록

- 대상 양식은 AcroForm으로 확인되어 필드 이름과 쪽 번호로 기입했으며, 추가 페이지나 표지는 사용하지 않았습니다.
- 출력 PDF는 `pdfinfo` / `pdftotext`로 읽을 수 있고, 원본 양식의 페이지 수와 페이지 크기를 유지합니다.
- 확인한 주요 필드: `{{SURNAME_PINYIN}}`, `{{GIVEN_PINYIN}}`, `{{PASSPORT_NUMBER}}`, `{{DOB_DD_MM_YYYY}}`, `{{OCCUPATION_EN}}`, `{{ARRIVAL_DD_MM_YYYY}}`, `{{DEPARTURE_DD_MM_YYYY}}`, `ITALY - {{FIRST_ENTRY_CITY_EN}}`, `{{DURATION_DAYS}}`.
