---
legacy: true
task_id: diagnose-memory-link-footer
reason: historical
source_sha256: af3d9bbb095e954289ac005640db28350e1ceb56f0fdb58649aa4f5b57bb8d18
---

# 诊断 Memory 链接导致的底栏显示异常

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-11-05 14:54)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/diagnose-memory-link-footer/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/diagnose-memory-link-footer/original.md)

```
# 诊断 Memory 链接导致的底栏显示异常

| Field | Value |
| --- | --- |
| Status | Blocked (2026-11-05 14:54) |
| Kind | Task |

## Target

- [ ] T1: 根据截图与实际渲染实现确定底栏提前截断的原因，并说明修复方向。

## Plan

1. 已检查截图、Memory链接包装、Pi底栏及TUI宽度与截断实现。
2. 下一步需取得运行中Pi的实际底栏渲染输入/输出，定位与离线完整组件结果的差异；未取得前不声称确定根因。

## Execution Log

### 001 — 截图与离线核对

用户截图显示Memory超链接下划线、状态在“25批排…”处提前截断，Task/Git/MCP未显示。前一任务新增链接与此现象时间相关，但尚无因果复现。workspace与host两份pi-tui及宿主bundle的hyperlink/visibleWidth/truncateToWidth对合成脱敏状态行均得95列，120/140列不截断。导入安装版本FooterComponent，按真实主题及四项状态渲染140列，Task/Git/MCP均保留且无省略。服务失败计数不参与是否显示其他扩展状态的逻辑。

检查当前文件未发现其他改动；在已检查的扩展中未找到替换底栏的setFooter调用。当前会话进程启动于14:14:56，已安装Pi 1.5.0文件时间早于启动，未发现“安装在进程运行中更新”的依据。没有运行实际前台重载、截获运行中底栏输入或执行鼠标验证，因此不能将原因定为已证实的宽度计算bug、服务故障或旧版本缓存。

## Task Summary

未修改代码或配置；当前只完成显示异常的只读诊断，具体运行时根因尚未复现。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | A | 沿当前单文件改动和宿主底栏检查，无新增实现。 | 仍需运行时证据。 |
| 稳定性 | A | 区分截图观察与未证实假设，未改动前台会话或记忆。 | 离线结果不能代表用户当前画面。 |
| 完整性 | B | 已确认症状并排除“失败计数隐藏其他状态”的代码路径。 | 未确定运行时根因，不能宣称修复。 |

## Block

缺少运行中Pi实际底栏状态字符串与渲染输出；离线当前FooterComponent无法复现截图。取得真实运行时渲染证据后继续定位，不能仅凭隐藏URL长度猜测根因。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "根据截图与实际渲染实现确定底栏提前截断的原因，并说明修复方向。"
  }
]
```
