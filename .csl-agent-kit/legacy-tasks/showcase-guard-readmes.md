---
legacy: true
task_id: showcase-guard-readmes
reason: historical
source_sha256: e0a2c81e9f44e0c57615ef32df1acb85158ea86735d4ffe2774dca241b92daec
---

# 在十种语言 README 中展示 Guard 使用场景与设计

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-14 19:05)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/showcase-guard-readmes/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/showcase-guard-readmes/original.md)

```
# 在十种语言 README 中展示 Guard 使用场景与设计

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-14 19:05) |
| Kind | Task |

## Plan

裁切预览图，按本地化章节插入 Guard 示例及折叠设计说明，校验翻译、链接、渲染和变更范围。

## Execution Log

### 001 — 核对范围

十份 README 均有既存未提交修改，仅替换 Guard 旧说明并新增展示区。截图标为设计预览，使用模拟事件。指南确认 Pi 浮窗不依赖 Rex。

### 002 — 核对展示内容

从用户截图裁出目标与模拟事件，检查缩放预览。十份 README 使用同一 CSV 场景，指向中文指南。已核对指南首次创建及预览说明。Marked 按 GFM 解析十份文档，确认引用块、折叠内容、两张图注与 30 个资源引用。逐份对照修改前副本，Guard 以外内容一致。未发布至 GitHub。

## Task Summary

**README** [英文入口](../../../README.md) 和 [九份译本](../../../docs/i18n/) 新增 Guard 场景和可折叠的设计说明，移除旧配置段落。

**截图** [静态资源](../../../docs/assets/) 保存两张去除窗口背景的预览截图。

**Pi 指南** [Guard](../../../pi/GUARDS.md) 更新首次命名和模拟预览入口。

## Self Assessment

| 维度 | 评级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 共用两张截图，细节折叠显示 | 语言版本需同步维护 |
| 稳定性 | A | 核对全部新增相对链接，既有段落保持一致 | 未核对 GitHub 线上样式 |
| 完整性 | A | 十版均含操作、验收、权限和预览标注 | 指南仅中文，已标明 |

## Target
- [x] T1: 以 Guard 为首个功能展示样板，十种语言 README 同步使用示例、截图、设计说明、限制和专题文档入口，区分正式体验与预览。

## Result

- T1: 十份 README 同步 CSV 操作和设计说明、两张截图、模拟图注及中文指南，GFM 本地解析和 30 个链接检查通过。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 仅本地文档和既有截图裁切
- Snapshot: SHA256 manifest 70f184df14fa9578186019a276a78a7f83df275ec41b683645a58cb35b9689c5
- Evidence: 日志 002
- Result clarity: Guard 局部展示
- Bounded impact: 十个本地化段落、指南与两张资源
- Low risk: 不涉及代码、发布或远程设置
- Sufficient verification: 章节结构与路径逐份检查，图像缩放目检通过
- Task fingerprint: 087b8f88f55bbf0b74bc087bef6e4d264766a3443b87451079388fab982391f6

## Verification

- Passed: 13 个文件摘要一致，git diff --check 通过，未进行 GitHub 线上验证或运行测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "以 Guard 为首个功能展示样板，十种语言 README 同步使用示例、截图、设计说明、限制和专题文档入口，区分正式体验与预览。"
  }
]
```
