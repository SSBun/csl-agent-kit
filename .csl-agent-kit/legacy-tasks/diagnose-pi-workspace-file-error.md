---
legacy: true
task_id: diagnose-pi-workspace-file-error
reason: historical
source_sha256: e1c8ff96e0cd0889bf41bd7c770fcd3b63a1e587d1c363a54d2f48ed53cad0cd
---

# 定位 Pi 的 workspaceFile 运行时错误

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-12 23:47)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/diagnose-pi-workspace-file-error/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/diagnose-pi-workspace-file-error/original.md)

```
# 定位 Pi 的 workspaceFile 运行时错误

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-12 23:47) |
| Kind | Task |

## Target
- [x] T1: 说明截图中 workspaceFile is not a function 的触发条件、根因与可核查的证据

## Scope

排查截图所示的 Pi 扩展报错，交付根因和证据。源码和 Pi 安装保持只读。

## Plan

1. 从截图中的扩展入口追踪工具结果事件、方法注入和调用。
2. 核对实际加载路径及运行时行为，按证据说明根因和影响范围。

## Execution Log

### 001 — 确认异常调用点

截图对应 `tool_result` 的成功读取分支。`fileCandidates` 在检查 SOP Hook 状态前调用从 CommonJS 模块解构出的 `workspaceFile`，调用也在内部异常处理之外。当前磁盘副本在新 Node 进程中导出该函数。

### 002 — 复现依赖版本错配

主仓库 `32c4f36` 的 `sop-discovery.ts` 首次依赖 `workspaceFile`、`searchSops`。旧扩展会通过 Node 原生 `createRequire` 预加载同路径的 SOP 模块。旧技能版本 `5291b9d` 缺少两个导出，新版本 `6af47b7` 提供，当前磁盘文件与后者的 Git blob 一致。

用 Pi 1.10.0 的扩展加载器和 `ExtensionRunner` 在独立 Node 进程加载实际扩展，隔离无关 Hook。预加载旧技能源码后，成功 `read` 完整复现截图异常和两个项目栈帧。失败的 `read` 和 `bash` 未触发。更新缓存内容后，已经解构旧导出的处理器仍报错，重新加载扩展并使用当前模块后，读取结果事件不再报告该异常。Pi 捕获 Hook 异常并保留原工具结果。当时进程的内存无法直接核对，缓存顺序属有直接复现支持的解释。

## Task Summary

本次交付根因诊断，未修改组件源码。

## Self Assessment

| 维度 | 评级 | 依据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 沿截图的两个栈帧追到唯一缺失的运行时导出，并核对有变更的技能版本。 | 未发现影响结论的限制。 |
| 稳定性 | A | Pi 1.10.0 的实际加载器和事件分发器对旧、新模块分别复现及消除异常，栈帧与截图一致。 | 诊断隔离了无关 Hook，且未读取事发进程内存，因此无法证明该进程何时缓存旧模块。 |
| 完整性 | S | 已确认触发条件、直接根因、可复现的版本错配路径，并说明记录故障进程的证据边界。 | 未发现缺失的交付项。 |

## Result

- T1: Pi 1.10.0 的真实扩展加载器和 tool_result 分发器在旧 CommonJS 缓存 5291b9d 下复现 workspaceFile is not a function，首两帧与截图一致。失败读取和 bash 不触发。当前 6af47b7 模块导出函数，重新加载扩展后同一成功读取事件不报错。事发进程的缓存状态未直接读取。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 源码只读根因排查，仅更新任务记录。
- Snapshot: Pi 1.10.0；扩展 a3620e9173d0e65d23b3139b5e0bea62c2286277；发现模块 75f7ee74139bad296c16a6431204ce917d3bb137；当前 SOP 模块 6606a527d7f23e6e5a4ac12644961a5477c073fb；历史技能 5291b9d6e05f284975d75e08a81ce8a3e14fd967
- Evidence: 本记录 Execution Log 001–002：实际加载和分发的隔离复现、边界对照、Git 导出核对。
- Task fingerprint: 34994bdc0c5dba8332802aa38e61cdab0125244b5cc682fc8811371e99e02472

## Verification

- Passed: 对照 screenshot、旧缓存事件的报错和栈帧、当前模块的成功读取事件。核对三份源码的当前 blob 和引用行号，scope 内无源码改动。
```

## 范围

```
排查截图所示的 Pi 扩展报错，交付根因和证据。源码和 Pi 安装保持只读。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "说明截图中 workspaceFile is not a function 的触发条件、根因与可核查的证据"
  }
]
```
