---
name: save-markdown-docs
description: Save Markdown documents to a specified directory.
when_to_use: Use when the user asks to save a generated Markdown plan, report, or implementation guide to a document directory.
version: 1.0
update_date: 2026-07-08
do_not_use_when:
  - The user only asks for an in-chat summary and does not ask to save a file.
  - The output file is not Markdown.
---

# SOP: Save Markdown Documents to a Directory

## 1. Purpose

Choose an exact destination, prevent accidental overwrites, verify the saved document, and report a traceable result.

## 2. Scope

Apply when:

- The user requests a saved Markdown plan, report, guide, audit result, or other document.
- The user specifies a directory, or a current project/user preference supplies a clear default.

Do not apply when:

- The user wants only a chat summary.
- The output is not Markdown.
- The task involves publication, deployment, deletion, or bulk overwrites.

## 3. Agent Rules

- Resolve the complete destination before writing. Include directory, filename, and `.md` extension.
- Obtain explicit overwrite permission if the file exists.
- Do not use a temporary or guessed directory to avoid an unresolved destination.
- After writing, verify that the file exists and is readable.
- Include its absolute path and verification result in the final response.

## 4. Procedure

1. Resolve the destination. If no filename is supplied, derive a short kebab-case name from the task title. Ask if the directory is unclear.
2. Check write risks. Ask before creating a missing directory or overwriting an existing file.
3. Write the final Markdown. Read its beginning, check size, or use an equivalent readability check.
4. Report the absolute path and checks performed.

## 5. Exceptions

| Condition | Action |
| --- | --- |
| The directory is missing | Ask whether to create it. Stop until confirmed. |
| The file exists | Show its exact path and request overwrite confirmation. Stop until confirmed. |
| The filename is unclear | Propose a short kebab-case name and request confirmation. |
| Writing fails | Report the path and system error. Do not choose another directory. |
| Verification fails | Report the failed check. Do not claim a successful save. |

## 6. Completion Criteria

- [ ] The target `.md` file exists.
- [ ] Its content is readable.
- [ ] The final response includes its absolute path.
- [ ] The final response states verification methods or results.
