# prompt-hasher

Prompt bodies drift. A trailing space, a CRLF checkout, or a pasted character is enough to make two "identical" prompts hash differently, which makes cache keys and regression notes unreliable. prompt-hasher folds the text first and then prints one JSONL record per file.

## Why normalize before hashing

- Raw bytes change with the editor, the operating system, and the clipboard.
- Line endings and trailing spaces carry no meaning in a prompt.
- Unicode compatibility forms (NFKC) merge full-width and combining variants.
- Lowercasing stays opt-in because some prompts are case sensitive.

## Usage

```sh
node --experimental-strip-types src/cli.ts prompts/*.md
```

```json
{"path":"prompts/summarize.md","bytes":412,"lines":14,"sha256":"9f1c...","short":"41ab7c0d9e22","normalized_sha256":"41ab...","options":{"newline":"lf","trimTrailing":true,"collapseBlank":true,"unicode":true,"lowercase":false}}
```

## Behaviour and edge cases

- Directories are walked recursively; only `.md` files are picked up and dotfiles are skipped.
- Records are sorted by path, so the output is stable across machines.
- A body that is already normalized hashes the same as its normalized twin.
- Empty files still produce a record with `lines: 0`.
- `--newline keep` disables line ending conversion but leaves the other steps on.

## Flags

| flag | effect |
| --- | --- |
| `--out <file>` | write records to a file instead of stdout |
| `--short <n>` | digest prefix length, 6 to 64 |
| `--newline <mode>` | `lf`, `crlf`, or `keep` |
| `--no-trim` | keep trailing whitespace |
| `--no-collapse` | keep blank line runs |
| `--no-unicode` | skip NFKC folding |
| `--lowercase` | fold case before hashing |

## Caveats

- Hashing is not signing; two people can produce the same digest on purpose.
- The record shape has no version field yet, so treat field changes as breaking.
- Prompt directories are read one file at a time, there is no parallelism.

## Tests

```sh
npm test
```
