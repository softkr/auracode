# drive reactions

> **Prerequisite:** first read [`../SKILL.md`](../SKILL.md) to understand the Drive comment card model, the counting rules for comments/replies and the `file_token` / `file_type` rules, then read [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and safety rules.

Handles reactions (likes, emoji, count per emoji, who reacted with what, adding/removing emoji) on document comments / replies. It is not a common situation, but the rules are fairly concentrated: when querying, add `need_reaction=true` only when the user clearly needs reaction information; writing is done uniformly with `drive file.comment.reply.reactions update_reaction`; and the object operated on is always `reply_id`.

> [!IMPORTANT]
> **Only the enum values defined in the "Full `reaction_type` list" below in this document may be used for `reaction_type`.**
> Do not fill it in freely, do not make one up on the spot from natural language, and do not rewrite the mixed-case values in the list into another letter case. When writing is needed, pick one from the enum below and pass it exactly as is.

## When to use

- The user explicitly asks to check the reactions (emoji) on comments / replies.
- The user wants to see which emoji a comment card has, count each emoji, or see who reacted with what.
- The user wants to add / remove a reaction on a comment or reply.

## Query rules

- `drive file.comments list`, `drive file.comments batch_query` and `drive file.comment.replys list` can all query reaction information by specifying `need_reaction`.
- Add `need_reaction` only when the user clearly needs reaction information. If the user cares only about comment bodies, reply bodies or the number of comments / replies, do not add it by default.
- To iterate over comment cards and fetch reactions too: use `drive file.comments list`.
- To check reactions in batch when you know the comment IDs: use `drive file.comments batch_query` and put `need_reaction=true` in the request body.
- To keep paging through and fetching the reply reactions of a comment card: use `drive file.comment.replys list`.
- If some `item.has_more=true` returned by `drive file.comments list` and the user wants the complete reply reaction data, you must keep adding `need_reaction=true` to every subsequent page of `drive file.comment.replys list`.

## Query examples

```bash
# Iterate over comment cards and fetch reactions too
lark-cli drive file.comments list \
  --params '{"file_token":"<DOC_TOKEN>","file_type":"docx","need_reaction":true}'

# Batch query comment card reactions when the comment_id is known
lark-cli drive file.comments batch_query \
  --params '{"file_token":"<DOC_TOKEN>","file_type":"docx"}' \
  --data '{"comment_ids":["<COMMENT_ID>"],"need_reaction":true}'

# Keep paging through the replies of a comment card and fetch reactions too
lark-cli drive file.comment.replys list \
  --params '{"file_token":"<DOC_TOKEN>","comment_id":"<COMMENT_ID>","file_type":"docx","need_reaction":true}'
```

## Write rules

- Use `drive file.comment.reply.reactions update_reaction` to add / remove a reaction.
- The request MUST include the correct `file_type`, and `action=add|delete`, `reply_id` and `reaction_type` are passed in the body.
- The object `update_reaction` operates on is `reply_id`, not `comment_id`.
- If the user asks to add or remove a reaction on "this comment", you usually need to find the `reply_id` of the first reply of that comment card and operate on it.

## Write examples

```bash
# Add a like reaction to a reply
lark-cli drive file.comment.reply.reactions update_reaction \
  --params '{"file_token":"<DOC_TOKEN>","file_type":"docx"}' \
  --data '{"action":"add","reply_id":"<REPLY_ID>","reaction_type":"THUMBSUP"}'

# Delete the existing DONE reaction of a reply
lark-cli drive file.comment.reply.reactions update_reaction \
  --params '{"file_token":"<DOC_TOKEN>","file_type":"docx"}' \
  --data '{"action":"delete","reply_id":"<REPLY_ID>","reaction_type":"DONE"}'
```

> [!CAUTION]
> `update_reaction` is a write operation. Confirm the intent of the user before running it, and by default do not react with emoji on behalf of the user.

## Rules for using `reaction_type`

- `reaction_type` MUST be an enum string defined by the platform, and it is case-sensitive.
- Do not arbitrarily convert mixed-case values to all uppercase. For example, `Yes`, `No`, `Get`, `EatingFood`, `CheckMark` and `CrossMark` must all be passed with their original values.
- **Do not invent a `reaction_type` that is not in the list, and do not fabricate a new enum undefined by the platform from a natural-language description**.
- When the user gives a natural-language meaning (for example "like", "in progress", "confirm"), you may choose the existing value in the enum list below that is closest in meaning. If it is an approximate mapping, tell the user clearly when executing.

## Common meaning associations

- `Yes`: confirm / agree / approve.
- `No`: reject / disagree / negate.
- `DONE`: completed / handled.
- `Typing`: typing / in progress / following up (approximate meaning).
- `OK`: understood / received / confirm.
- `THUMBSUP`: like / endorse.
- `LGTM`: looks fine / OK to proceed.

## Full `reaction_type` list

The following enum is maintained according to the current Drive comment reaction guidelines; keep the values exactly as they are when using them:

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

## See also

- [lark-drive](../SKILL.md) -- all Drive commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
