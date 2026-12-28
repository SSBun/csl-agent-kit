---
legacy: true
task_id: pi-git-status-command-click
reason: historical
source_sha256: e791ba4860a0e3c3e8e04049c510469e9e18c2f4ff375a252d26596b398d34c9
---

# 为 Pi 底栏 Git 状态添加 Fork 超链接

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-11-19 15:58)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/pi-git-status-command-click/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/pi-git-status-command-click/original.md)

```
# 为 Pi 底栏 Git 状态添加 Fork 超链接

| Field | Value |
| --- | --- |
| Status | Completed (2026-11-19 15:58) |
| Kind | Task |

## Target
- [x] T1: 将 Git 状态放回 Pi 底部状态栏，继续显示 git clean 或 git dirty(N)。
- [x] T2: 在当前普通终端模式按住 Command 点击 Git 状态链接时，用 Fork 打开当前仓库根目录。

## Self Assessment

- Simplicity: A。复用终端超链接、macOS URL 分发和 Fork CLI。
- Stability: A。已观察有效链接启动 Fork，并拒绝无效链接及非仓库路径。尚未手动验证当前终端的 Command 点击。
- Completeness: A。底栏状态与仓库链接均由现有扩展渲染，已验证从子目录生成仓库根目录链接及系统分发。

## Result

- T1: 底栏 setStatus 输出状态文本和 OSC 8 包裹，现有计数逻辑保留。
- T2: 扩展从子目录生成根目录链接，macOS 通过注册处理器调用 Fork 返回 0；无效和非仓库链接被拒绝。未实际操作终端鼠标。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 本机底栏及专用 URL 处理器，仅打开本地仓库
- Snapshot: 扩展、处理器、Info.plist SHA-256 365612d3e04a07875706460b7f80caf0425d3d25f55d4ff7b606613905a47cc2/8cbe8c2b7cc722c3cc86059cc51fd613e1f0eef811b04e40dd5323969dad683b/6da0ac8fb28d922dec0b67e841729be8d8a626af24b3dbaaf3c93df40cc7761c
- Evidence: 扩展回调输出、Launch Services 及 macOS 统一日志
- Result clarity: 已确认普通模式 Command 点击指向 Fork
- Bounded impact: 仅注册 csl-pi-fork 并增加底栏链接
- Low risk: 限制本地 Git 仓库根目录，使用固定程序和参数，不执行 Shell 或写入仓库
- Sufficient verification: 已验证实际链接交付、Fork 退出状态及拒绝路径；未手动点击
- Task fingerprint: df0beebda9756c76256a04390624d9f9830e9b26bf9b9177cc730961963d2fe6

## Verification

- Passed: 扩展语法、应用签名及 git diff --check 通过，未运行单元或项目测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "将 Git 状态放回 Pi 底部状态栏，继续显示 git clean 或 git dirty(N)。"
  },
  {
    "id": "t2",
    "description": "在当前普通终端模式按住 Command 点击 Git 状态链接时，用 Fork 打开当前仓库根目录。"
  }
]
```
