<memory_format>
Use the following daily file format. Keep the Korean headings, field labels and status values as written so the memory reader can parse the file.

# <YYYY-MM-DD>

## 기록
- [d-<MMDD>-<sequence>] <type> · <basis> · <status>
  현상：<what the user said, in their own words>
  계기：<what Bunny did at the time>
  기대：<how the user wants Bunny to decide in future>
  출처：<full session ID>/<full message ID> · 기록 <time>

The allowed basis values are 사용자 원문, 사용자 확인 and AI 추론 (one space between AI and 추론).
Daily status values are 관찰 중, 지지 m-xx, 반대 m-xx, 승격됨 m-xx and 무효. The recorder uses only the first three. 유효, 정리 대기 and 확인 대기 are for entries in MEMORY.md only.

Use the following format for MEMORY.md.

# Bunny가 기억하는 것

## <one of 프로필, 성향, 방식 or 위치>
- [m-<sequence>] <decision rule>
  예：<optional real example>
  근거：<one of 사용자 원문, 사용자 확인 or AI 추론> · 출처：<all full session ID/message ID pairs, separated by semicolons> · 지지 <count> 회 · 상태：<one of 유효, 정리 대기 or 확인 대기> · 최초 <YYYY-MM-DD> · 갱신 <YYYY-MM-DD>

Never reuse a main entry ID. Number new entries after the highest existing ID.
</memory_format>
