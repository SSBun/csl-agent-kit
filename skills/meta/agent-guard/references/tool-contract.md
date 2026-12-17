# Guard Tool Contract

Use the current host's `guard_manage` tool. CSL Agent Kit provides it through a Pi extension. The target is automatically the current persistent Pi session.

The first validated platform is macOS/Rex, with Node.js 22.19 or newer and a compatible Pi SDK. Configuration cannot select another session or host. Installing this Skill alone provides no extension, SDK, or daemon.

At a wake configured for dispatch, Guard gives the target an execution instruction when the target is idle and delivery checks pass. The main Agent carries out the delegated task. Pi marks the instruction with `🛡` in the transcript and stores its origin and delivery ID separately. The model receives only the instruction text. On a wake, the Guard model checks the public result against the Goal. It gives a concrete next instruction when work remains and the wake can dispatch. It completes the Goal only when it can cite public evidence.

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
| `resume` | Full ID | None | Require an explicit request and check actual state. Unknown deliveries can limit dispatch while observation continues. Restart acknowledgment may still be `starting`. |
| `stop` | Full ID | None | Stop timers and the active turn, save state, and confirm executor exit. Keep the definition and session. |
| `restart` | Full ID | None | Confirm old executor exit, then start the same Guard with its configuration and session. Inspect initialization state. |
| `delete` | Full ID | None | Require an explicit deletion request. Confirm stopping, remove the definition, then list again. History and ledger remain. |
| `open` | Full ID | None | Open or focus the Rex viewer only when requested. This does not prove Guard is running. |

Use the full ID from actual `list` or `create` output. For an existing Guard, check its name, goal, responsibilities, schedule, and state. Matching names do not prove matching responsibilities.

For an explicit all-Guards request, process the current list individually and report each result. Partial success is not complete success.

## Creation Object

Required fields are `name` and `goal`. Add `completionCriteria` when the user gives separate criteria. Responsibilities can record any constraints the user gives. With Pi `/guard create`, give the Goal in chat. Guard can derive and confirm the completion criteria in the same setup proposal.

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

When frequency is unspecified, use 300 seconds and disclose that default. Use `hooks` to choose which events to observe and `dispatchHooks` to choose which of those events can automatically send instructions. A new Guard with default hooks allows `timer` and `target_settled` to dispatch. Guards with saved dispatch settings keep them. For older records without that setting, a timer-enabled Guard still dispatches on the timer only. To observe without dispatching, set `dispatchHooks: []`. A settled Guard instruction can trigger another evaluation. Guard needs a concrete next step and rejects a repeated instruction after no verified progress.

Supported hooks are `timer`, `target_settled`, and `target_error`. All three are enabled by default.

Creation copies the main session's model and thinking level. Later main-session model changes do not update existing Guards. Supply `model: {"provider":"provider","id":"model-id"}` and `thinkingLevel` only when the user requests them. Do not change providers yourself or promise an unconfigured model.

## Schedule and Configuration Changes

Intervals are integer seconds from 10 seconds through 365 days. Five minutes is `{"intervalSeconds":300}`. For ten minutes, call `schedule` with `config` equal to `"{\"intervalSeconds\":600}"`.

Calendar schedules use five numeric cron fields and an IANA timezone. Example: `{"cron":"*/10 9-18 * * 1-5","timeZone":"Asia/Shanghai"}`.

Supported syntax includes `*`, commas, ranges, and steps. Seconds, weekday names, `L`, `W`, and `#` are unsupported. Interval and calendar forms are mutually exclusive. Restricted day-of-month and weekday fields use either-match behavior.

Without a timezone, runtime uses the machine timezone. Confirm a reliable timezone for region-specific requirements. Use the default interval only when frequency is unspecified. Never replace an explicit unsupported frequency or calendar constraint with that default silently.

`configure` accepts `role`, `goal`, `responsibilities`, `completionCriteria`, `noProgressLimit`, and `dispatchHooks`. Set `dispatchHooks` to a subset of the enabled hooks, for example `["timer"]`. Use `schedule` for timing. Name and `hooks` are creation-only. Configuration cannot change the model or target session.

The consecutive no-progress limit applies to one Guard and defaults to 2. Use a positive safe integer, or `null` to disable the limit. Only a delivered and settled attempt is counted, and only once. The main Agent uses `guard_record_progress` with a cumulative verified count and a specific evidence reference. The runtime selects the active attempt when the call omits `wakeId`. An increase resets the consecutive count. Repeated failures continue to the limit. At the limit, Guard switches to `need_attention`, turns off automatic checks and dispatch, and reports the count. An explicit continue request resets the count.

Preserve unrequested fields. Updating responsibilities does not resume supervision. On an explicit `BUSY`, retry only after the current turn finishes. For an unknown result, inspect first. Do not repeat the request, pause, or resume automatically.

## Direct Configuration in Guard Chat

Describe the Goal in Guard chat. Guard extracts the observable completion criteria from it and asks about any missing material detail. If the user gives a Goal to pursue, the setup proposal can include starting supervision. Review saved values with `/status`. A schedule change does not start supervision.

In the writable Pi Guard overlay, describe the operation in your own words. Guard requests confirmation for settings changes. Ordinary questions and explicit operations such as checking, dispatching, and pausing give a result directly. The current user can confirm in ordinary language. A question, quotation, revision, cancellation, or assistant message cannot approve the proposal. `/start` and `/resume` remain explicit shortcuts.

The Pi chat overlay stays open while the target works and Guard observes. A real target decision or stop still prevents new dispatches. `/check` shows the public target state and recent result. It leaves the schedule and supervision state in place.

For an interactive Guard, the Pi overlay can propose configuration changes in chat and save them after the current user approves the displayed settings. `/configure` and `/schedule` remain explicit shortcuts. Ordinary questions use read-only status and history tools. The runtime evaluates progress at automatic wakes and dispatches only when the wake is allowed to send. Checking the recovery point of an old delivery may still use public history. An unconfirmed or timed-out request is not replayed.

通过完整 JSON 或 Rex 部署的 Guard，在进入已完成状态前，直接用户回合暂时开放 `guard_update_responsibilities`。它接受完整职责列表和当前输入 ID。查看端显示已保存的职责，其他字段可用现有 `configure` 入口调整。自动轮次、旧输入 ID 和只读查看端不能通过聊天修改字段。这些工具属于 Guard 会话，与主 Agent 的 `guard_manage` 分开。

A completed cycle stays `completed` while the user edits the next cycle. Send `开始新一轮` or `/start` explicitly to begin that cycle with the saved settings. New-cycle supervision keeps the same Guard, target binding, and chat. It uses evidence from the new cycle.

Runtime source updates do not replace running daemons or viewers. First load the updated main extension, then restart the same Guard and reopen its viewer. Do not create a replacement to bypass a hold.

## Manual Dispatch from Guard Chat

An explicit request to send an instruction uses the supplied instruction and timing directly. `/send <instruction>` sends the original text as an explicit shortcut. The overlay stays open. Before delivery the bridge checks the idle target, its holds, the current generation, and duplicate risks. A receipt means the target started processing. An unknown result stays in the ledger and is not replayed.

## Viewer Lifecycle Control

Use `/pause`, `/resume`, `/stop`, and `/restart` as explicit shortcuts in the Pi overlay. For natural-language operations, the configured Guard model interprets the current user request. A settings proposal cannot be used after its viewer, settings, or target context has changed. An explicit restart can run from a stopped Guard’s overlay. If the model is unavailable, use the explicit shortcuts.

A current writable viewer can propose a combined request, for example `Resume monitoring, and when the target is idle, tell it to continue from the checkpoint.` The target bridge checks and reports monitoring and dispatch separately. Only an explicit request to wait for idle allows a busy-target dispatch to wait. The request expires after 15 minutes. `/cancel-dispatch` cancels an unsent request. Pause, stop, a target or writer change, or new target user input ends an unsent request. Each submission keeps its receipt and duplicate checks. The viewer reports a successful delivery when the target starts processing the instruction. Default combined receipts are in English. To request Chinese, append `Reply in Chinese.` or `请用中文回复`.

The viewer uses a separate connection to the owning main session. A live Guard verifies its writable viewer. Read-only viewers receive no control token. A stopped Guard can grant one viewer the control connection. Closing that viewer releases it. Old generations cannot control a newer executor.

Pausing turns off checks and keeps the process. Stopping confirms process exit and keeps chat, configuration, and viewer control. Both are shown as `idle`. Use an explicit continue request to resume the same Guard. Restart preserves the prior completed cycle until the user explicitly starts a new cycle.

A stopped Guard's viewer can remain open or be reopened without starting it automatically. Restart is explicit. The same viewer reconnects after its confirmed restart. A restart from another controller requires reopening the stale viewer. Main-session reload can reconnect control after a fresh explicit request; it never replays an old action.

Viewer activation and restart preserve actual target stops and decisions. An accepted operation can enable observation while a dispatch remains held. After a timeout or disconnect, inspect the actual state before requesting another operation.

## Runtime Verification and Failures

A `starting` creation result proves only that creation/start was requested. Inspect saved configuration, `phase`, `error`, `heartbeat`, `sessionFile`, and `nextWakeAt`.

Fresh state in `sleeping`, `watching`, `thinking`, or `tool_running` supports observed running. A sleeping timer Guard should have a next wake. `completed` means automatic supervision ended, not that it remains active.

During initialization, recheck `starting` or brief `disconnected` states read-only at most three times. If still unverified, report the ID and submitted-but-unconfirmed state. Keep the existing instance.

Report errors without repeated creation, automatic resume, or a success claim. After timeout or connection failure with an unknown creation outcome, inspect/list existing instances first. Do not replay creation without reliable counterevidence.

If the tool is unavailable, report the missing host capability. It requires the complete Pi package and loaded Guard extension. Report actual session, SDK, model/authentication, platform, or Rex failures.

Do not make users enter Guard commands instead of performing available tool actions. Do not install dependencies, write startup entries, or launch replacement daemons automatically. Report necessary state/configuration only. Exclude control tokens, credentials, and complete private configuration.

The primary display states are `idle`, `configuring`, `monitoring`, `need_attention`, and `completed`. Raw executor phases remain available in structured inspection. A waiting target can still be observed under `monitoring`. Use `need_attention` when monitoring requires user intervention.

Resume only on an explicit request. A second-instance request must not bypass the first Guard's authorization hold or unknown-result protection.

After a restart, reconcile old deliveries with reliable end evidence on the current target branch. Summarize unresolved records in chat and offer `忽略旧投递` or `继续处理旧投递`. While the user decides, continue observing and hold potentially overlapping dispatches. Ignore ends tracking but retains the original ledger and uncertain outcome. Continue uses a verified public checkpoint and current authorization to advance. Ask for missing evidence or decisions. Never replay old instructions or unknown chat inputs.

User aborts, pending confirmation, and business authorization boundaries remain effective. Guard source markers are not new user approval. A settled turn does not prove business completion.

Main-session exit or switching stops its Guards. Closing a viewer only disconnects it. Timers and supervision continue. Reappearing old session records do not resume a Guard. Schedule or responsibility changes do not resume paused supervision.
