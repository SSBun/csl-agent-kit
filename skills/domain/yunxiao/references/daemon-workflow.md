# Yunxiao MR Auto-Approval Daemon

Use only for an explicit request to approve all eligible Yunxiao MRs assigned to the current account without attendance. The daemon never merges MRs or edits their metadata.

## Runtime Model

- macOS only, using the current user's `launchd` LaunchAgent.
- Connect as an MQTT client to `wss://mqtt-internal.in.zhihu.com/ws`. Subscribe only to the current user's private topic.
- At startup and MQTT reconnection, use One GETs to recover missed category-15 notifications.
- Before each write, reread the MR. Confirm it is open, the current user remains eligible, approval is still required, and that user has not approved.
- Never retry approval POSTs automatically. Reread the MR afterward. After interruption or ambiguous writes, perform only read-only recovery checks.
- Notify through `terminal-notifier` only after remote verification shows complete `approved` status. Include the repository, MR number, and title in both notification title and body. A click opens the same-origin-validated MR URL in the default browser. Other states receive no success notification.
- Dashboard binds only to `127.0.0.1:4319` and exposes no writes.

## Install and Manage

After npm installation, use `yunxiao` directly or the Skill script paths below. Before installation, require `terminal-notifier` on the current `PATH`. Its resolved absolute path is saved in the LaunchAgent.

First preview without writing files or starting processes:

```text
node <skill-dir>/scripts/yunxiao.mjs daemon install --dry-run
```

Show the plan. Explain that installation enables automatic approval of every eligible MR, without individual confirmation. Require explicit acceptance of that persistent behavior before running:

```text
node <skill-dir>/scripts/yunxiao.mjs daemon install --yes
```

Management commands:

```text
node <skill-dir>/scripts/yunxiao.mjs daemon status
node <skill-dir>/scripts/yunxiao.mjs daemon stop
node <skill-dir>/scripts/yunxiao.mjs daemon start --yes
node <skill-dir>/scripts/yunxiao.mjs daemon uninstall
```

`start --yes` resumes unattended approval and needs explicit confirmation for this execution. `uninstall` retains history.

Dashboard: `http://127.0.0.1:4319`.

## Local State and Safety

- Restrict LaunchAgent plist, approval history, and logs to the current user.
- Persist only the `terminal-notifier` absolute path in the LaunchAgent, not the Shell's `YUNXIAO_TOKEN`. Background authentication uses signed-in Chrome Local Storage. Do not write discovered tokens to the plist, history, or logs.
- Store history as JSONL. Dashboard shows the latest 500 operations' final states and macOS notification failures.
- States include `approved`, manual-review `partial`, `skipped`, `failed`, and recovery-pending `approving`. A SHA change during approval prevents a complete-success claim.
- Notification failure records `macNotificationSent=false` and the error. It does not change the verified approval state.
- Repeated notifications with the same notification, MR SHA, and notification ID do not repeat write requests.
- `daemon run` is an internal LaunchAgent entry point. Neither the Agent nor the user should start it directly.
