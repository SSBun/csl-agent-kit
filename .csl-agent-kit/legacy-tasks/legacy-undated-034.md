---
legacy: true
task_id: legacy-undated-034
reason: historical
source_sha256: 5d58d162be02235a909be856817b5088c6dab99673e4aa6d6e5b4e9465abda03
---

# 新增内置 Code Style SOP 与 Swift 模板

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/legacy-undated-034/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/legacy-undated-034/original.md)

```
# 新增内置 Code Style SOP 与 Swift 模板

## 计划

- [x] 创建跨语言的内置 `code-style` 规则型 SOP，并明确不与 API 设计、架构或业务规则混用。
- [x] 创建首个 Swift 参考模板 `skills/sop-manager/references/code-style/swift.swift`。
- [x] 验证 SOP 候选路由、Swift 语法和差异格式。
- [x] 按仓库规则运行 `skill-quality` 审计。

## 复核

- 新增 `skills/sop-manager/sops/code-style.md`：按语言读取模板、以项目局部风格为高优先级、限制为当前任务的最小风格改动。
- 新增 `skills/sop-manager/references/code-style/swift.swift`：展示 lowerCamelCase 属性、`private(set)` 源状态与相邻的派生状态和行为。
- `swiftc -parse` 通过；候选路由正例命中 `code-style`，Swift API 设计与架构反例不命中；`git diff --check` 通过。
- `skill-quality` 的 lint 与资源边界检查通过；governance 仅报告既有的可选 `manifest.json` 缺失，`validate_skill.py` 仅报告既有的 `agents/interface.yaml` 缺失，均未在本次扩大范围修复。

---
```

## 计划

```
[
  {
    "id": "s1",
    "description": "创建跨语言的内置 `code-style` 规则型 SOP，并明确不与 API 设计、架构或业务规则混用。"
  },
  {
    "id": "s2",
    "description": "创建首个 Swift 参考模板 `skills/sop-manager/references/code-style/swift.swift`。"
  },
  {
    "id": "s3",
    "description": "验证 SOP 候选路由、Swift 语法和差异格式。"
  },
  {
    "id": "s4",
    "description": "按仓库规则运行 `skill-quality` 审计。"
  }
]
```
