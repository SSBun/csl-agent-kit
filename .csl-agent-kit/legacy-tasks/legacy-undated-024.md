---
legacy: true
task_id: legacy-undated-024
reason: historical
source_sha256: 36f5462b8288aaf2192a09d6d1279530b21745600bf91502bfdd717c923d6d6d
---

# 集成选定的 Matt Pocock Skills

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/legacy-undated-024/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/legacy-undated-024/original.md)

```
# 集成选定的 Matt Pocock Skills

## 计划

- [x] 确认 13 个选定上游技能、现有发现机制与同名 `grill-me` 冲突。
- [x] 将选定技能放入专用的 `skills/mattpocock/` 目录，并移除顶层旧版 `grill-me` 以避免重复名称。
- [x] 让 CLI 安装器和 Pi 命令发现递归识别该专用目录中的独立技能。
- [x] 添加最小回归测试，验证嵌套技能进入 symlink 安装与 Pi 命令发现。
- [x] 运行聚焦与全量检查、打包检查和 `skill-quality` 审计。

## 复核

- 专用目录采用 `skills/mattpocock/<skill>/`；公开技能名保持上游原名，避免把来源前缀暴露给用户。
- 现有顶层 `skills/grill-me` 与选定上游技能同名；将由专用目录版本替代，而不是同时保留两个候选。
- 已导入 13 项用户指定的上游包，并保留 `skills/mattpocock/LICENSE`；`ubiquitous-language` 虽位于上游 `deprecated/`，仍按用户明确选择保留。
- CLI 与 Pi 均改为在没有 `SKILL.md` 的分组目录中递归寻找叶子技能；Codex 安装 dry-run 现在为 27 个唯一名称创建 symlink 计划，Pi 新增别名回归测试。
- 测试先确认 RED：新增 CLI 与 Pi 用例均找不到嵌套技能；实现后 `npm run check` 的 39 项测试通过，`npx skills add . --list --full-depth` 发现 27 项，`npm pack --dry-run` 包含 120 个文件与全部导入资源。
- `skill-quality` 审计记录上游包的既有质量缺口：13 项均缺少 `agents/interface.yaml`，5 项超过 1,000-token 入口预算，所有项缺少可选 `manifest.json`。为保持上游来源可更新且不引入一次性元数据，未做本地改写。
- README 已更新为 27 个可安装技能，并说明 CSL 递归发现 `skills/` 下的叶子 `SKILL.md`；专用来源目录与上游已废弃技能的保留状态也已标注。
```

## 计划

```
[
  {
    "id": "s1",
    "description": "确认 13 个选定上游技能、现有发现机制与同名 `grill-me` 冲突。"
  },
  {
    "id": "s2",
    "description": "将选定技能放入专用的 `skills/mattpocock/` 目录，并移除顶层旧版 `grill-me` 以避免重复名称。"
  },
  {
    "id": "s3",
    "description": "让 CLI 安装器和 Pi 命令发现递归识别该专用目录中的独立技能。"
  },
  {
    "id": "s4",
    "description": "添加最小回归测试，验证嵌套技能进入 symlink 安装与 Pi 命令发现。"
  },
  {
    "id": "s5",
    "description": "运行聚焦与全量检查、打包检查和 `skill-quality` 审计。"
  }
]
```
