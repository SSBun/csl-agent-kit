---
legacy: true
task_id: brainstorm-stronger-tips-compliance
reason: historical
source_sha256: 78d70ae238bbc38e92a98d12df286af3cf6428c171b3bf217e59ad226a1999fd
---

# Brainstorm Stronger Tips Compliance

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/brainstorm-stronger-tips-compliance/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/brainstorm-stronger-tips-compliance/original.md)

```
# Brainstorm Stronger Tips Compliance

## Plan

- [x] Clarify whether “more positive” refers to saving tips or complying with already injected tips.
- [x] Compare compliance-strength designs while preserving explicit confirmation before every write.
- [x] Agree on the desired execution semantics and document the validated design only if requested.

## Review

- Confirmed that saved tips are mandatory whenever applicable but remain below system, developer, and explicit current-turn user instructions.
- Kept exact-preview and explicit-confirmation requirements before every write.
- Defined tips as normalized, single-line, single-behavior persistent instructions.
- Agreed limits: 120 characters per tip, 20 tips, and 2,000 total tip characters.
- Agreed to inject the complete current tips block before every agent turn, plus session start and post-compaction/resume.
- No standalone design document was requested or written.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Clarify whether “more positive” refers to saving tips or complying with already injected tips."
  },
  {
    "id": "s2",
    "description": "Compare compliance-strength designs while preserving explicit confirmation before every write."
  },
  {
    "id": "s3",
    "description": "Agree on the desired execution semantics and document the validated design only if requested."
  }
]
```
