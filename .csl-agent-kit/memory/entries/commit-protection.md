---
title: 提交保护与命令检测
summary: commit-guard的暂存内容检查、Git命令检查范围、Shell检测、宿主执行边界和审查说明清理条件。
---

- [2026-11-10] 提交保护只读扫描暂存 index 的完整文件及二进制，区分大小写匹配由 `@code` 与 `-review` 拼接的保留子串。仓库根 `.csl-agent-kit/` 整树 MUST 豁免标记检查，目录外仍检查，字符串和示例无单独豁免。协议实现 MUST 用拆分或转义，MUST NOT 借此夹带说明。仅工作区或未跟踪文件有说明时不阻提交。检查器 MUST NOT 清理或重新暂存，失败时 MUST 修复或取得清理授权，隐式暂存、路径提交和无法可靠检查的复合提交 MUST 拒绝。检查不识别无标记说明或编码变形，不覆盖 push 历史、密钥或通用质量。
- [2026-11-11] 对可见 `git commit`，Shell 检测 MUST 覆盖赋值、if/then、here-document 后续命令、双引号内命令替换、反引号、前置重定向和 time，并避免把单引号字面量及普通文本误识别为命令。MUST NOT 按首词放行、把双引号内容全当文本或遇 `<<` 停止扫描。sh/bash/zsh/eval 的正常解析与失败回退 MUST 一致，MUST NOT 把包装字符串当普通文本。MUST 识别 `git bisect run git commit`，外层非 commit 子命令不免除内部可见提交的检查。分词 MUST 保留空引号参数，否则 `git -C "" commit -m safe` 的 commit 会被当成 `-C` 的值。here-document 检测 MUST 识别合法数字分隔符（如 `<<123`），并继续扫描结束行之后的命令。
- [2026-11-11] here-document 分隔符解析 SHOULD 执行无展开的 Shell 去引号，覆盖反斜杠、混合引用和 Bash ANSI-C 转义，并按引用状态判断正文展开。`<<\EOF`、`<<$'EOF'` 的结束符均为 `EOF`，`<<$'EOF\x00'` 在 Bash 中也于首个 NUL 截断为 `EOF`。每个 ANSI-C 段闭合时截断该段首个 NUL 及其后内容，再拼接引号外后缀。原样保留反斜杠、美元符号或 NUL 会吞掉后续 commit。核验 SHOULD 覆盖引用闭合、非零十六进制转义、十六进制和八进制 NUL、引号外拼接、结束行后继续扫描，并成对检查后续可见 commit 受检与正文中的 commit 字样不误拦后续 stash。解析失败 MUST NOT 放行后续可见 commit，非 commit 边界仍适用。
- [2026-11-06] Pi 提交阻断 MUST 经 `tool_call` 返回 block/reason，检查器异常也 MUST 阻断，保护生效 MUST 有对应版本实际加载且规则启用。只覆盖可见 Agent Shell 调用，不覆盖外部终端、GUI 或任意脚本，不安装原生 Git hooks。检查与提交间没有跨进程锁，并发 index 修改及原生 Hook 改动不受此保护。跨客户端强制需 Git/CI 层，本地 Hook 可绕过。`preview-clean` 只预览。删除前 MUST 核实注释语法、原文和任务归属，MUST 保留业务代码、普通注释及部分暂存，须保留的解释 MUST 先存入任务产物，发布 MUST 另获授权。标记由保留前缀、`:begin`/`:end` 和组或块 ID 组成。无安全注释形式时 MUST 使用关联说明或通过聊天或 PR 说明。
- [2026-11-11] commit-guard MUST 只检查可见 `git commit`，组合命令中出现可见 commit 时 MUST 检查。含可见 commit 但无法可靠检查的执行结构 MUST 拒绝，其他 Git 子命令（含 stash、merge、rebase 和别名）MUST 在扫描 index 前放行。旧允许列表曾在入口拒绝 stash，此类入口拒绝不能据以判定内容含标记。Hook 默认启用且不依赖显式调用技能。判断当前行为 MUST 核对宿主加载版本与启用状态，MUST NOT 以截图、修改报告、编辑前检查或两次相同的局部 diff 证明当前宿主行为或快照从未漂移。
- [2026-11-11] Pi 的 `inner:code-inline-review-commit` 若在执行编辑前因 `SyntaxError: Unexpected token '{'` 等检查器加载错误阻断调用，SHOULD 区分检查器启动故障与暂存内容命中，并核对工具是否实际执行、文件是否改变。用户要求修复不能证明宿主限制已解除。处理规则启停时 MUST 依当前 [提交保护边界](../../../skills/dev/commit-guard/references/commit-guard.md) 核对外部管理入口，MUST NOT 为完成提交自行禁用规则。
