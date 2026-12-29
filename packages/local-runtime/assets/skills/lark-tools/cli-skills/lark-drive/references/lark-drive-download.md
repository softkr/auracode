
# drive +download

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Downloads a file from Lark Drive to the local machine.

## Commands

```bash
# Download to a specified path
lark-cli drive +download --file-token boxbc_xxx --output ./report.pdf

# If only the token is given, save by default as a file of the same name in the current directory
lark-cli drive +download --file-token boxbc_xxx
```

## URL parsing

Extracting the token from a Lark file URL:

```
https://xxx.feishu.cn/drive/file/boxbc_xxx
                                  ^^^^^^^^^
                                  file_token
```

## See also

- [lark-drive](../SKILL.md) -- all Drive commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters
