---
legacy: true
task_id: repo-map-project-specific-formats
reason: historical
source_sha256: 901032bbdcba4eac1661b5dada838704413fb2cef70d8820e4d630042be9aaba
---

# Repo Map Project-Specific Formats

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/repo-map-project-specific-formats/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/repo-map-project-specific-formats/original.md)

```
# Repo Map Project-Specific Formats

## Plan

- [x] Update `repo-map` so it chooses report format by project kind.
- [x] Add an iOS/native repo-map example.
- [x] Keep the generic example for non-native or unclear project types.
- [x] Record the project-specific format lesson.
- [x] Validate the updated skill and examples.

## Review

- Updated `skills/repo-map/SKILL.md` to identify project kind before choosing the output format.
- Added `skills/repo-map/references/repo-map-apple-example.md`.
- Kept `repo-map-web-example.md` as the web-specific format.
- The iOS/native example now focuses on app targets, Swift modules, app entry, navigation, SwiftUI state, key types, persistence/networking boundaries, and XCTest hooks.
- Recorded the correction in `tasks/lessons.md`.

Verification performed:

- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/repo-map`
- `test -f skills/repo-map/references/repo-map-apple-example.md`
- `rg -n 'repo-map-apple-example.md|iOS|macOS|SwiftUI|UIKit|AppKit|XCTest|Project kind|App Targets And Modules|App Entry And Navigation|State And Data Flow|Persistence, Networking, And Side Effects|project kind|web/backend|项目类型|apple' skills/repo-map/SKILL.md skills/repo-map/references/repo-map-apple-example.md tasks/lessons.md tasks/todo.md`
- `git diff --check`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Update `repo-map` so it chooses report format by project kind."
  },
  {
    "id": "s2",
    "description": "Add an iOS/native repo-map example."
  },
  {
    "id": "s3",
    "description": "Keep the generic example for non-native or unclear project types."
  },
  {
    "id": "s4",
    "description": "Record the project-specific format lesson."
  },
  {
    "id": "s5",
    "description": "Validate the updated skill and examples."
  }
]
```
