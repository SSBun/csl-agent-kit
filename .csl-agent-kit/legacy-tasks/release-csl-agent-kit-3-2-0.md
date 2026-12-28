---
legacy: true
task_id: release-csl-agent-kit-3-2-0
reason: historical
source_sha256: 082e2386d7f882f7697bf0b1dc0f011ce8ab35b60dac312e4c34be9664682076
---

# 发布 CSL Agent Kit 3.2.0

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-07-31 18:13)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/release-csl-agent-kit-3-2-0/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/release-csl-agent-kit-3-2-0/original.md)

```
# 发布 CSL Agent Kit 3.2.0

Status: Completed (2026-07-31 18:13)

## Scope

- 包含 `@ssbun/csl-agent-kit` 的 minor 版本准备、npm 发布、Git tag，以及 `origin/main` 和 tag 推送。
- 不创建额外的 GitHub Release；当前匹配的发布流程是 npm CLI 包发布。

## Target

- [x] T1：版本 source of truth、lockfile 与 changelog 一致更新为 `3.2.0`，发布说明覆盖自 `v3.1.0` 起的用户可见变更。
- [x] T2：项目全量检查、npm 包内容检查与 npm 发布演练通过，目标版本尚未占用且登录态有效。
- [x] T3：发布提交与注释 tag `v3.2.0` 创建完成，`main` 和 tag 推送到 `origin`。
- [x] T4：`@ssbun/csl-agent-kit@3.2.0` 发布成功，npm `latest` 与 registry 查询均指向目标版本。
- [x] T5：`package-lock.json` 与 manifest 依赖完全同步，`npm ci` 在支持的 Node.js 版本和主验证 job 中通过，修复后的 GitHub Actions run 成功。

## Plan

1. 准备 `3.2.0` 版本元数据与发布说明。
2. 验证项目、npm 包内容、registry 状态与登录态。
3. 列出远端动作并取得最终确认。
4. 提交、打 tag、推送、发布并验证远端状态。
5. 修复 release 后暴露的 lockfile/manifest 不一致，并验证 GitHub Actions。

## Result

- T1：`package.json` 作为版本 source of truth 已更新到 `3.2.0`，`package-lock.json` 由 npm 同步；`CHANGELOG.md` 已新增 `3.2.0` 发布说明和 compare/tag 链接。项目没有 App build number，README 无写死的旧包版本；各 plugin manifest 的 `2.0.0` 是既有独立插件元数据，本次不改。
- T2：`npm run check` 通过全部 75 项测试及 CLI 安装 dry-run；CLI `--help`、31 个 skills 的发现检查、`git diff --check` 均通过。`npm pack --dry-run --json` 和 `npm publish --dry-run --access public --json` 均确认 `@ssbun/csl-agent-kit@3.2.0` 含 156 个文件（186049 bytes packed / 527293 bytes unpacked），且不包含 `tasks/`、`reports/` 或项目本地 `.agents/skills/`。npm 用户为 `ssbun`，registry 返回目标版本不存在。
- T3：发布提交 `813ebfb` 与注释 tag `v3.2.0` 均指向同一 commit；GitHub `refs/heads/main` 和 peeled tag 均返回完整 commit `813ebfb39bccd7495b69deb342cb857341226f86`。SSH 端口 22 被网络关闭后，将 `origin` 切换为已认证的 HTTPS URL 并成功推送。
- T4：`npm publish --access public` 返回 `+ @ssbun/csl-agent-kit@3.2.0`；发布后 `npm view` 确认 registry version 和 `latest` 均为 `3.2.0`。
- T5：同步 lockfile 的顶层 `yaml@2.9.0` 解析记录，并修正 workflow 对 nested/third-party skills 的旧扁平目录与 description 启发式检查。GitHub Actions run [`30622768986`](https://github.com/SSBun/csl-agent-kit/actions/runs/30622768986) 对 commit `08c3839440acae1ef71a3def7f1890f292e255db` 返回 `success`；`validate`、Node 18 与 Node 20 三个 jobs 全部通过。
- Review gate: Skipped — no explicit user request.
```

## 范围

```
- 包含 `@ssbun/csl-agent-kit` 的 minor 版本准备、npm 发布、Git tag，以及 `origin/main` 和 tag 推送。
- 不创建额外的 GitHub Release；当前匹配的发布流程是 npm CLI 包发布。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "版本 source of truth、lockfile 与 changelog 一致更新为 `3.2.0`，发布说明覆盖自 `v3.1.0` 起的用户可见变更。"
  },
  {
    "id": "t2",
    "description": "项目全量检查、npm 包内容检查与 npm 发布演练通过，目标版本尚未占用且登录态有效。"
  },
  {
    "id": "t3",
    "description": "发布提交与注释 tag `v3.2.0` 创建完成，`main` 和 tag 推送到 `origin`。"
  },
  {
    "id": "t4",
    "description": "`@ssbun/csl-agent-kit@3.2.0` 发布成功，npm `latest` 与 registry 查询均指向目标版本。"
  },
  {
    "id": "t5",
    "description": "`package-lock.json` 与 manifest 依赖完全同步，`npm ci` 在支持的 Node.js 版本和主验证 job 中通过，修复后的 GitHub Actions run 成功。"
  }
]
```
