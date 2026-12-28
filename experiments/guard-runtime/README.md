# Guard 隔离验证

在仓库根目录运行，使用 Node.js 22.22 或更高版本和已安装的 Pi SDK。

```sh
node experiments/guard-runtime/embedded-smoke.mjs "$PWD/node_modules/@earendil-works/pi-coding-agent/dist/index.js"
node --experimental-strip-types --test --test-name-pattern=E2E tests/guard-controller.test.mjs tests/pi-guard.test.mjs
```

第一条使用临时目录、真实 Pi 会话、回环地址上的脚本化模型和实际文件读取。夹具通过 Task 存储模拟业务执行者，首轮取消，随后通过 Chat 暂停、重载、恢复，第二轮完成并核对归档。

第二条只运行命名为 E2E 的场景。Goal 使用脚本化模型驱动只读评估，检查无证据拒绝、修复、重启及缺口去向。其他场景直接驱动运行时和临时 Task 存储，验证会话独占、历史、超时、阻塞、恢复和迟到事件。不会使用真实账号、远程模型或发布服务。
