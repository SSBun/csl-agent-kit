# Guard Tool Contract

Use the current host's `guard_manage` tool. CSL Agent Kit provides it through a Pi extension. The target is automatically the current persistent Pi session.

The first validated platform is macOS/Rex, with Node.js 22.19 or newer and a compatible Pi SDK. Configuration cannot select another session or host. Installing this Skill alone provides no extension, SDK, or daemon.

Guard checks target state and public history periodically. When needed, it sends the main Agent a source-marked continuation prompt. The main Agent performs file, command, and business actions under existing authorization.

If the user asks Guard to perform work, retain the goal and explain this execution model. Jobs that must outlive the main session are outside current support.

## Tool Arguments

Arguments are `action`, optional `guardId`, and optional `config`. `config` must be a JSON string, not an object. Use standard JSON serialization and preserve user text. Never build a Shell command from it.

| action | guardId | config | Verification |
| --- | --- | --- | --- |
| `list` | None | None | Read summaries for the current session. |
| `create` | None | Complete creation object | Obtain the ID, then inspect saved configuration and actual state. |
| `inspect` | Full ID | None | Read goal, responsibilities, criteria, schedule, model, state, recent action, and errors. |
| `schedule` | Full ID | New schedule object | Inspect the schedule and next wake. Paused state does not resume automatically. |
| `configure` | Full ID | Only requested configuration fields | Inspect new values. An active turn may cause rejection. |
| `pause` | Full ID | None | Pause automatic supervision while retaining the daemon. |
| `resume` | Full ID | None | Require an explicit request and check actual state. Restart acknowledgement may still be `starting`. |
| `stop` | Full ID | None | Stop timers and the active turn, save state, and confirm executor exit. Keep the definition and session. |
| `restart` | Full ID | None | Confirm old executor exit, then start the same Guard with its configuration and session. Inspect initialization state. |
| `delete` | Full ID | None | Require an explicit deletion request. Confirm stopping, remove the definition, then list again. History and ledger remain. |
| `open` | Full ID | None | Open or focus the Rex viewer only when requested. This does not prove Guard is running. |

Use the full ID from actual `list` or `create` output. For an existing Guard, check its name, goal, responsibilities, schedule, and state. Matching names do not prove matching responsibilities.

For an explicit all-Guards request, process the current list individually and report each result. Partial success is not complete success.

## Creation Object

Required fields are `name`, `goal`, and a non-empty `completionCriteria` array. Also provide `role`, `responsibilities`, and `schedule` explicitly, without an interactive wizard. This is the fully configured tool path. Interactive `/guard create` in Pi instead collects the name and opens a Guard conversation with the built-in role. That conversation accepts setup details and requires an explicit start before automatic supervision.

Responsibilities and criteria each allow at most 20 entries. Criteria require at least one. Include only currently authorized checks and progress. Configuration grants no new implementation, publication, or approval authority.

This example is an object. Serialize it once as the tool's `config` string:

```json
{
  "name": "Delivery supervision",
  "role": "Check the current task's delivery conditions",
  "goal": "Supervise completion of the already authorized task",
  "responsibilities": [
    "Check unmet conditions and public progress. Prompt a concrete next step when needed.",
    "Wait and report at user decisions, authorization boundaries, or unknown outcomes."
  ],
  "completionCriteria": ["Every agreed delivery condition has visible evidence."],
  "schedule": { "intervalSeconds": 300 }
}
```

A minimal complete tool call:

```json
{
  "action": "create",
  "config": "{\"name\":\"Delivery supervision\",\"role\":\"Check delivery conditions\",\"goal\":\"Supervise the authorized task\",\"responsibilities\":[\"Check progress and prompt the next step\"],\"completionCriteria\":[\"All agreed conditions have visible evidence\"],\"schedule\":{\"intervalSeconds\":300}}"
}
```

Replace goals, responsibilities, and criteria with actual task facts. Examples are not user acceptance. Ask one focused question if no completion criteria can be derived.

When frequency is unspecified, use 300 seconds and disclose that default. By default, target-turn completion and error events also trigger checks. For timer-only requests, set `hooks: ["timer"]`. For event-only requests, set the requested hooks and explain that no timer will wake Guard.

Supported hooks are `timer`, `target_settled`, and `target_error`. All three are enabled by default.

Creation copies the main session's model and thinking level. Later main-session model changes do not update existing Guards. Supply `model: {"provider":"provider","id":"model-id"}` and `thinkingLevel` only when the user requests them. Do not change providers yourself or promise an unconfigured model.

## Schedule and Configuration Changes

Intervals are integer seconds from 10 seconds through 365 days. Five minutes is `{"intervalSeconds":300}`. For ten minutes, call `schedule` with `config` equal to `"{\"intervalSeconds\":600}"`.

Calendar schedules use five numeric cron fields and an IANA timezone. Example: `{"cron":"*/10 9-18 * * 1-5","timeZone":"Asia/Shanghai"}`.

Supported syntax includes `*`, commas, ranges, and steps. Seconds, weekday names, `L`, `W`, and `#` are unsupported. Interval and calendar forms are mutually exclusive. Restricted day-of-month and weekday fields use either-match behavior.

Without a timezone, runtime uses the machine timezone. Confirm a reliable timezone for region-specific requirements. Use the default interval only when frequency is unspecified. Never replace an explicit unsupported frequency or calendar constraint with that default silently.

`configure` accepts `role`, `goal`, `responsibilities`, `completionCriteria`, and `noProgressLimit`. Use `schedule` for timing. Name and hooks are creation-only. Configuration cannot change the model, target session, or timer.

The consecutive no-progress limit applies to one Guard and defaults to 2. Use a positive safe integer, or `null` to turn off this cutoff. The user can ask in writable Guard chat, or use `/configure {"noProgressLimit":4}`. Read the effective value with `/status` or `inspect`. A change keeps the current count and supervision state. The runtime applies the new limit on the next valid report. Completion, blocked reports, target holds, and unknown deliveries still follow their existing rules.

Preserve unrequested fields. Updating responsibilities does not resume supervision. On an explicit `BUSY`, retry only after the current turn finishes. For an unknown result, inspect first. Do not repeat the request, pause, or resume automatically.

## Direct Configuration in Guard Chat

A new Guard in `configuring` accepts direct chat to set a goal, responsibilities, completion criteria, or a schedule. While awaiting setup, the daemon has no automatic checks or intervention tools. `guard_schedule` can save a schedule without arming it. The user can review saved values with `查看配置` or `/status`, then explicitly send `启动监督` or `/start`. The viewer sends this activation directly to the daemon. A model reply cannot activate supervision. The target may still be waiting for the user while the chat overlay is open. Automatic interventions retain the normal target hold.

For Guards created with interactive `/guard create`, users can keep editing these fields and reading them back in the same chat after starting. The current direct user turn temporarily enables `guard_configure_supervision`, which accepts only the fields the user asks to change and the current input ID. Saved changes apply to later rounds. After activation, direct chat can read target status and history. Only automatic wakes can request a target prompt or report a supervision outcome. Direct conversation leaves supervision enabled or paused as it was while the target remains connected, including when a chat turn times out. A timed out input has an unknown result and is never replayed automatically.

通过完整 JSON 或 Rex 部署的 Guard，在进入已完成状态前，直接用户回合暂时开放 `guard_update_responsibilities`。它接受完整职责列表和当前输入 ID。查看端显示已保存的职责，其他字段可用现有 `configure` 入口调整。自动轮次、旧输入 ID 和只读查看端不能通过聊天修改字段。这些工具属于 Guard 会话，与主 Agent 的 `guard_manage` 分开。

监督已完成时，当前可写查看端可以在原 Guard 聊天中设置新目标、职责和完成条件。配置和查询期间监督保持关闭。单独发送「开始新一轮监督」或 `/start` 可按已保存的配置和计划开启下一轮。Pi 浮窗先关闭，再由目标桥检查真实的用户等待、停止和未结投递。新轮次保留 Guard ID、目标绑定和聊天历史，重新计算进展，并以启动后的目标结果作为自动监督的证据。

Runtime source updates do not replace running daemons or viewers. First load the updated main extension, then restart the same Guard and reopen its viewer. Do not create a replacement to bypass a hold.

## Manual Dispatch from Guard Chat

The writable viewer accepts a current user's explicit natural-language request to dispatch. If the user specifies exact text to send, `guard_dispatch_instruction` verifies and forwards that text. If the user states the outcome or asks for a restatement, the tool checks a verbatim excerpt of the current requirement and its limits, then sends it with the Guard's labeled restatement. Guard may use visible target progress to inform the restatement. The target applies the original requirement and its existing authorizations. The tool checks the current input ID and submits to the original writable viewer once. The viewer also accepts `/send <instruction>` or the prefix `发给目标会话：` directly. Dispatch sends the instruction to the bound target without waiting for automatic supervision. In the Pi overlay, the viewer closes the overlay before the bridge checks whether the target is idle. A running, held, stopped, or closed target and an unresolved delivery prevent submission. The target receives a message marked `手动派发`. The viewer reports receipt only after the target starts processing the message. An unknown result is recorded and never replayed automatically.

## Viewer Lifecycle Control

Users can enter complete requests such as `pause`, `please stop this guard`, `restart`, or the corresponding Chinese phrases in the viewer. `/pause`, `/resume`, `/stop`, and `/restart` are equivalent. Other text remains Guard chat. Model output and historical messages cannot trigger these controls.

The viewer uses a separate connection to the owning main session. A live Guard verifies its writable viewer. Read-only viewers receive no control token. A stopped Guard can grant one viewer the control connection. Closing that viewer releases it. Old generations cannot control a newer executor.

暂停会关闭自动监督，保留进程和聊天。恢复会重新开启监督。停止会确认进程退出，并保留查看端的控制连接。重启会先等待旧进程退出，再用相同的 Guard ID、职责、计划和聊天记录启动新进程。已完成的 Guard 重启进程后仍保持已完成，可以先在原聊天配置下一轮。主会话接收重启请求后，可以在查看端关闭后继续处理。主会话退出后无法开启监督。

A stopped Guard's viewer can remain open or be reopened without starting it automatically. Restart is explicit. The same viewer reconnects after its confirmed restart. A restart from another controller requires reopening the stale viewer. Main-session reload can reconnect control after a fresh explicit request; it never replays an old action.

Viewer activation cannot clear a target user stop or pending decision. Restart also refuses pending or unknown deliveries. Resolve those conditions first. Timeouts or connection loss can leave a control result unknown. Inspect actual state before another explicit request; never replay automatically.

## Runtime Verification and Failures

A `starting` creation result proves only that creation/start was requested. Inspect saved configuration, `phase`, `error`, `heartbeat`, `sessionFile`, and `nextWakeAt`.

Fresh state in `sleeping`, `watching`, `thinking`, or `tool_running` supports observed running. A sleeping timer Guard should have a next wake. `completed` means automatic supervision ended, not that it remains active.

During initialization, recheck `starting` or brief `disconnected` states read-only at most three times. If still unverified, report the ID and submitted-but-unconfirmed state. Keep the existing instance.

Report errors without repeated creation, automatic resume, or a success claim. After timeout or connection failure with an unknown creation outcome, inspect/list existing instances first. Do not replay creation without reliable counterevidence.

If the tool is unavailable, report the missing host capability. It requires the complete Pi package and loaded Guard extension. Report actual session, SDK, model/authentication, platform, or Rex failures.

Do not make users enter Guard commands instead of performing available tool actions. Do not install dependencies, write startup entries, or launch replacement daemons automatically. Report necessary state/configuration only. Exclude control tokens, credentials, and complete private configuration.

`paused`, `needs_attention`, and `stopped` mean automatic supervision has stopped. The Guard process can still be alive when the viewer shows `disconnected`. A valid report that reaches the configured consecutive no-progress limit stops supervision at `needs_attention`.

Resume only on an explicit request. A second-instance request must not bypass the first Guard's authorization hold or unknown-result protection.

Unknown deliveries and unconfirmed input are never replayed automatically. For `UNKNOWN_DELIVERY`, check public target history and actual artifacts. Report known results and gaps. Do not delete the ledger, repeat business actions, or create another Guard to bypass protection.

User aborts, pending confirmation, and business authorization boundaries remain effective. Guard source markers are not new user approval. A settled turn does not prove business completion.

Main-session exit or switching stops its Guards. Closing a viewer only disconnects it. Timers and supervision continue. Reappearing old session records do not resume a Guard. Schedule or responsibility changes do not resume paused supervision.
