<memory_format>
Use the following daily file format. Keep the Korean headings, field labels and status values as written so the memory reader can parse the file. Meanings: 기록 = records (in a 출처 line, recorded at), 현상 = observation, 계기 = trigger, 기대 = expectation, 출처 = source.

# <YYYY-MM-DD>

## 기록
- [d-<MMDD>-<sequence>] <type> · <basis> · <status>
  현상：<what the user said, in their own words>
  계기：<what Bunny did at the time>
  기대：<how the user wants Bunny to decide in future>
  출처：<full session ID>/<full message ID> · 기록 <time>

The allowed basis values are 사용자 원문 (the user’s own words), 사용자 확인 (confirmed by the user) and AI 추론 (AI inference; one space between AI and 추론).
Daily status values are 관찰 중 (under observation), 지지 m-xx (supports m-xx), 반대 m-xx (contradicts m-xx), 승격됨 m-xx (promoted to m-xx) and 무효 (invalid). The recorder uses only the first three. 유효 (active), 정리 대기 (waiting to be organized) and 확인 대기 (waiting for confirmation) are for entries in MEMORY.md only.

Use the following format for MEMORY.md. Meanings: “Bunny가 기억하는 것” = what Bunny remembers; the section names 프로필 = profile, 성향 = tendencies, 방식 = ways of working, 위치 = location; 예 = example, 근거 = basis, 지지 <count> 회 = supported <count> times, 상태 = status, 최초 = first recorded, 갱신 = updated.

# Bunny가 기억하는 것

## <one of 프로필, 성향, 방식 or 위치>
- [m-<sequence>] <decision rule>
  예：<optional real example>
  근거：<one of 사용자 원문, 사용자 확인 or AI 추론> · 출처：<all full session ID/message ID pairs, separated by semicolons> · 지지 <count> 회 · 상태：<one of 유효, 정리 대기 or 확인 대기> · 최초 <YYYY-MM-DD> · 갱신 <YYYY-MM-DD>

Never reuse a main entry ID. Number new entries after the highest existing ID.
</memory_format>
