# Project instructions

## Interaction logging (required)
Log **every** interaction in this folder to `claude-log.md` (append-only):
- For each user request, append a section headed with the date/time, the user's prompt (verbatim),
  and a concise summary of the actions taken, files changed, and the outcome/answer.
- Append at the end of each turn; never rewrite or delete earlier entries.
- This applies to every session, now and in the future.
- Keep this format: the About page (`#site-log`) parses it via `packages/claude-log/`, newest first:
  `## YYYY-MM-DD — Session N` once per session, then per request `### Prompt — HH:MM`, the prompt as a `> ` quote,
  and `### Actions` with bullet points.

## Project
BARC2 is a modern, multi-page redesign of http://bellevuearc.org/ (Bellevue Amateur Radio Club) in Lektor,
built from all the content of the sibling `../LektorBARC` clone.
- List and table data lives in JSON databags under `databags/`, rendered by templates; don't hard-code it in pages.
- Prose lives in `content/**/contents.lr`.
- `_mirror/` holds the original site's HTML for reference only.
