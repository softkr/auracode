---
name: lark-contact
version: 1.0.0
description: "Lark Contacts: query the organization structure and member information and search for employees. Get detailed information about the current or a specified user, and search employees by keyword (name/email/mobile number). Use when the user needs to view personal information, find a colleague's open_id or contact details, search employees by name, or query the department structure."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli contact --help"
---

# contact (v1)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

## Shortcuts (recommended first)

A Shortcut is a high-level wrapper for a frequent operation (`lark-cli contact +<verb> [flags]`). Prefer the Shortcut for any operation that has one.

| Shortcut | Description |
|----------|------|
| [`+search-user`](references/lark-contact-search-user.md) | Search users (results sorted by relevance) |
| [`+get-user`](references/lark-contact-get-user.md) | Get user info (omit user_id for self; provide user_id for specific user) |

