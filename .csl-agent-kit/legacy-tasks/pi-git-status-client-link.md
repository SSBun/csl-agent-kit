---
legacy: true
task_id: pi-git-status-client-link
reason: historical
source_sha256: b052aed8a63ead18edc03daa92c2ddbb28767c9ba6b82e764b54dd3c47681cbd
---

# Pi Git 状态计数与客户端入口

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-11-19 15:42)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/pi-git-status-client-link/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/pi-git-status-client-link/original.md)

```
# Pi Git 状态计数与客户端入口

| Field | Value |
| --- | --- |
| Status | Completed (2026-11-19 15:42) |
| Kind | Task |

## Target
- [x] T1: Pi 的 Git 状态在工作区干净时显示 git clean，有改动时显示 git dirty(N)，N 为变动文件数。
- [x] T2: 在 Pi 全屏模式点击 Git 状态图标，用 Fork 打开当前 Git 仓库根目录。普通模式可用 `/git-open`。

## Self Assessment

- Simplicity: A。复用 Pi 的鼠标事件、组件和命令接口，调用已安装的 Fork CLI。
- Stability: A。回调验证覆盖子目录、带空格的路径和图标点击范围，实际 Fork CLI 返回成功。未操作真实 Pi 点击或读取 Fork 窗口内容。
- Completeness: A。扩展回调覆盖干净和有改动的显示、图标点击及命令。当前 Pi 会话为普通模式，鼠标点击仅在全屏模式受支持。

## Result

- T1: 临时仓库通过扩展启动及刷新回调显示 ✓ git clean 和 ● git dirty(10)。
- T2: 扩展图标事件及命令均向 Fork 传入仓库根目录，包含空格的路径和子目录场景已核对。实际 Fork CLI 打开请求返回 0。未复验真实终端点击和窗口内容。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 单个本机扩展使用 Pi 组件事件和 Fork CLI
- Snapshot: git-status-footer.ts SHA-256 6cff52c9c1050f969d59a36f31917b318185e0452f94a9217697d53dc77937c4
- Evidence: 扩展回调观察及 Fork CLI 退出状态
- Result clarity: Fork 打开当前仓库根目录，保留状态计数
- Bounded impact: 限 Git 状态组件和打开命令，普通模式保留命令入口
- Low risk: 只将当前仓库路径传给本机 Fork，不写仓库或 Git 配置
- Sufficient verification: 临时仓库覆盖状态、命令、图标回调和带空格路径，实际 Fork CLI 返回 0
- Task fingerprint: 0be9464cf8e3241e939a988d4e61976d685343bdade90f5160a34bee41c067b2

## Verification

- Passed: 扩展语法及 git diff --check 通过，核对全屏分发入口。未运行单元或项目测试，未操作当前 Pi 会话。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "Pi 的 Git 状态在工作区干净时显示 git clean，有改动时显示 git dirty(N)，N 为变动文件数。"
  },
  {
    "id": "t2",
    "description": "在 Pi 全屏模式点击 Git 状态图标，用 Fork 打开当前 Git 仓库根目录。普通模式可用 `/git-open`。"
  }
]
```
