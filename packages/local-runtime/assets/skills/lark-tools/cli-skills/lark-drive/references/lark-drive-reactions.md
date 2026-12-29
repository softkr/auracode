# drive reactions

> **전제 조건:** 먼저 [`../SKILL.md`](../SKILL.md)를 읽어 Drive 댓글 카드 모델, 댓글 수/답글 수 집계 기준, `file_token` / `file_type` 규칙을 파악하고, 이어서 [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽어 인증, 전역 파라미터, 안전 규칙을 파악하세요.

문서 댓글 / 답글의 reaction(좋아요, 이모지, 이모지별 개수, 누가 무엇을 눌렀는지, 이모지 추가/삭제)을 처리한다. 흔한 상황은 아니지만 규칙이 비교적 모여 있다: 조회할 때는 사용자가 reaction 정보를 명확히 필요로 할 때만 `need_reaction=true`를 붙이고, 쓰기는 `drive file.comment.reply.reactions update_reaction`으로 통일하며, 작업 대상은 항상 `reply_id`다.

> [!IMPORTANT]
> **`reaction_type`은 이 문서 아래 "전체 `reaction_type` 목록"에 정의된 열거 값만 사용할 수 있다.**
> 자유롭게 채우지 말고, 자연어를 바탕으로 즉석에서 지어내지 말고, 목록의 mixed-case 값을 다른 대소문자 형태로 고쳐 쓰지도 마세요. 쓰기가 필요하면 아래 열거에서 원본 그대로 골라 전달해야 합니다.

## 사용 시점

- 사용자가 댓글 / 답글의 reaction(이모지) 확인을 명확히 요청한 경우.
- 사용자가 어떤 댓글 카드에 어떤 이모지가 있는지, 이모지별 개수를 집계하거나, 누가 무엇을 눌렀는지 보려는 경우.
- 사용자가 댓글이나 답글에 reaction을 추가 / 삭제하려는 경우.

## 조회 규칙

- `drive file.comments list`, `drive file.comments batch_query`, `drive file.comment.replys list`는 모두 `need_reaction`을 지정해 reaction 정보를 조회할 수 있다.
- `need_reaction`은 사용자가 reaction 정보를 명확히 필요로 할 때만 붙인다. 사용자가 댓글 본문, 답글 본문, 댓글 수 / 답글 수에만 관심이 있으면 기본적으로 붙이지 않는다.
- 댓글 카드를 순회하면서 reaction도 함께 가져오기: `drive file.comments list` 사용.
- 댓글 ID를 알고 reaction을 일괄 확인하기: `drive file.comments batch_query`를 사용하고 요청 본문에 `need_reaction=true`를 넣는다.
- 어떤 댓글 카드의 reply reaction을 페이지를 넘겨 계속 가져오기: `drive file.comment.replys list` 사용.
- `drive file.comments list`가 반환한 어떤 `item.has_more=true`이고 사용자가 전체 reply reaction 데이터를 원하면, 이후 `drive file.comment.replys list`의 모든 페이지에 `need_reaction=true`를 계속 붙여야 한다.

## 조회 예시

```bash
# 댓글 카드를 순회하며 reaction도 함께 가져오기
lark-cli drive file.comments list \
  --params '{"file_token":"<DOC_TOKEN>","file_type":"docx","need_reaction":true}'

# comment_id를 알 때 댓글 카드 reaction 일괄 조회
lark-cli drive file.comments batch_query \
  --params '{"file_token":"<DOC_TOKEN>","file_type":"docx"}' \
  --data '{"comment_ids":["<COMMENT_ID>"],"need_reaction":true}'

# 어떤 댓글 카드의 replies를 계속 넘기며 reaction도 함께 가져오기
lark-cli drive file.comment.replys list \
  --params '{"file_token":"<DOC_TOKEN>","comment_id":"<COMMENT_ID>","file_type":"docx","need_reaction":true}'
```

## 쓰기 규칙

- reaction을 추가 / 삭제할 때는 `drive file.comment.reply.reactions update_reaction`을 사용한다.
- 요청에는 반드시 올바른 `file_type`을 넣고, body에 `action=add|delete`, `reply_id`, `reaction_type`을 전달한다.
- `update_reaction`의 작업 대상은 `comment_id`가 아니라 `reply_id`다.
- 사용자가 "이 댓글"에 reaction을 달거나 지워 달라고 하면, 보통 해당 댓글 카드의 첫 reply의 `reply_id`를 찾아 작업해야 한다.

## 쓰기 예시

```bash
# 어떤 reply에 좋아요 reaction 추가
lark-cli drive file.comment.reply.reactions update_reaction \
  --params '{"file_token":"<DOC_TOKEN>","file_type":"docx"}' \
  --data '{"action":"add","reply_id":"<REPLY_ID>","reaction_type":"THUMBSUP"}'

# 어떤 reply의 기존 DONE reaction 삭제
lark-cli drive file.comment.reply.reactions update_reaction \
  --params '{"file_token":"<DOC_TOKEN>","file_type":"docx"}' \
  --data '{"action":"delete","reply_id":"<REPLY_ID>","reaction_type":"DONE"}'
```

> [!CAUTION]
> `update_reaction`은 쓰기 작업이다. 실행 전에 반드시 사용자의 의도를 확인하고, 기본으로 사용자 대신 이모지를 누르지 않는다.

## `reaction_type` 사용 규칙

- `reaction_type`은 반드시 플랫폼이 정의한 열거 문자열을 전달해야 하며 대소문자를 구분한다.
- mixed-case 값을 임의로 전부 대문자로 바꾸지 않는다. 예를 들어 `Yes`, `No`, `Get`, `EatingFood`, `CheckMark`, `CrossMark`는 모두 원래 값 그대로 전달해야 한다.
- **목록에 없는 `reaction_type`을 지어내지 말고, 자연어 설명을 바탕으로 플랫폼에 정의되지 않은 새 열거를 만들어 내지도 않는다**.
- 사용자가 자연어 의미(예: "좋아요", "처리 중", "확인")를 주면 아래 열거 목록에서 의미가 가장 가까운 기존 값을 고를 수 있다. 근사 매핑이면 실행할 때 사용자에게 명확히 알려야 한다.

## 흔한 의미 연상

- `Yes`: 확인 / 동의 / 승인.
- `No`: 거절 / 반대 / 부정.
- `DONE`: 완료함 / 처리함.
- `Typing`: 입력 중 / 처리 중 / 후속 조치 중(근사 의미).
- `OK`: 알겠음 / 접수 / 확인.
- `THUMBSUP`: 좋아요 / 인정.
- `LGTM`: 문제없어 보임 / 계속 진행해도 됨.

## 전체 `reaction_type` 목록

다음 열거는 현재 Drive 댓글 reaction 지침에 따라 관리하며, 사용할 때는 원본 그대로 유지한다:

```text
ANGRY, APPLAUSE, ATTENTION, AWESOME, BEAR, BEER, BETRAYED, BIGKISS
BLACKFACE, BLUBBER, BLUSH, BOMB, CAKE, CHUCKLE, CLAP, CLEAVER
COMFORT, CRAZY, CRY, CUCUMBER, DETERGENT, DIZZY, DONE, DONNOTGO
DROOL, DROWSY, DULL, DULLSTARE, EATING, EMBARRASSED, ENOUGH, ERROR
EYESCLOSED, FACEPALM, FINGERHEART, FISTBUMP, FOLLOWME, FROWN, GIFT, GLANCE
GOODJOB, HAMMER, HAUGHTY, HEADSET, HEART, HEARTBROKEN, HIGHFIVE, HUG
HUSKY, INNOCENTSMILE, JIAYI, JOYFUL, KISS, LAUGH, LIPS, LOL
LOOKDOWN, LOVE, MONEY, MUSCLE, NOSEPICK, OBSESSED, OK, PARTY
PETRIFIED, POOP, PRAISE, PROUD, PUKE, RAINBOWPUKE, ROSE, SALUTE
SCOWL, SHAKE, SHHH, SHOCKED, SHOWOFF, SHY, SICK, SILENT
SKULL, SLAP, SLEEP, SLIGHT, SMART, SMILE, SMIRK, SMOOCH
SMUG, SOB, SPEECHLESS, SPITBLOOD, STRIVE, SWEAT, TEARS, TEASE
TERROR, THANKS, THINKING, THUMBSUP, TOASTED, TONGUE, TRICK, UPPERLEFT
WAIL, WAVE, WELLDONE, WHAT, WHIMPER, WINK, WITTY, WOW
WRONGED, XBLUSH, YAWN, YEAH, FIREWORKS, BULL, CALF, AWESOMEN
2021, CANDIEDHAWS, REDPACKET, FORTUNE, LUCK, FIRECRACKER, Yes, No
Get, LGTM, Lemon, EatingFood, Hundred, MinusOne, ThumbsDown, Fire
OKR, Drumstick, BubbleTea, Loudspeaker, Pin, Coffee, Alarm, Trophy
Music, Typing, Pepper, CheckMark, CrossMark
```

## 참고

- [lark-drive](../SKILL.md) -- Drive 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터
