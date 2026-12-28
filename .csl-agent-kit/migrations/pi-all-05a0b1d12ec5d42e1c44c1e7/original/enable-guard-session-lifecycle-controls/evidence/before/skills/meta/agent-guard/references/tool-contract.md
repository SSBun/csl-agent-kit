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
| `stop` | Full ID | None | Confirm stopping. Timers and the active turn stop, while definition and session remain. |
| `delete` | Full ID | None | Require an explicit deletion request. Confirm stopping, remove the definition, then list again. History and ledger remain. |
| `open` | Full ID | None | Open or focus the Rex viewer only when requested. This does not prove Guard is running. |

Use the full ID from actual `list` or `create` output. For an existing Guard, check its name, goal, responsibilities, schedule, and state. Matching names do not prove matching responsibilities.

For an explicit all-Guards request, process the current list individually and report each result. Partial success is not complete success.

## Creation Object

Required fields are `name`, `goal`, and a non-empty `completionCriteria` array. Also provide `role`, `responsibilities`, and `schedule` explicitly, without an interactive wizard.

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

`configure` accepts only `role`, `goal`, `responsibilities`, and `completionCriteria`. Use `schedule` for timing. Name and hooks are creation-only. The tool cannot change them later. Configuration cannot change the model, target session, or timer.

Preserve unrequested fields. Updating responsibilities does not resume supervision. On an explicit `BUSY`, retry only after the current turn finishes. For an unknown result, inspect first. Do not repeat the request, pause, or resume automatically.

## Direct Responsibility Updates in Guard Chat

In the Guard viewer, users can ask to add or replace responsibilities while retaining other duties. The current direct user turn temporarily enables `guard_update_responsibilities`. It accepts only the complete responsibility list and the current input ID. Automatic turns, old input IDs, and read-only clients cannot use this path. This is a Guard-session tool, not a `guard_manage` action for the main Agent.

After a successful update, the viewer displays the saved responsibilities. Subsequent supervision uses the new configuration. Role, goal, completion criteria, model, schedule, and authorization stay unchanged. Updating responsibilities neither resumes supervision nor immediately sends a target prompt. Use the main Agent's existing `configure` path for other supported fields.

Runtime source updates do not replace running daemons. To load new code, check pending outcomes, stop the old executor, wait for confirmed exit, then explicitly resume the same Guard ID and reopen its viewer. Retain unknown-delivery protections. Do not create a replacement to bypass a hold.

## Runtime Verification and Failures

A `starting` creation result proves only that creation/start was requested. Inspect saved configuration, `phase`, `error`, `heartbeat`, `sessionFile`, and `nextWakeAt`.

Fresh state in `sleeping`, `watching`, `thinking`, or `tool_running` supports observed running. A sleeping timer Guard should have a next wake. `completed` means automatic supervision ended, not that it remains active.

During initialization, recheck `starting` or brief `disconnected` states read-only at most three times. If still unverified, report the ID and submitted-but-unconfirmed state. Keep the existing instance.

Report errors without repeated creation, automatic resume, or a success claim. After timeout or connection failure with an unknown creation outcome, inspect/list existing instances first. Do not replay creation without reliable counterevidence.

If the tool is unavailable, report the missing host capability. It requires the complete Pi package and loaded Guard extension. Report actual session, SDK, model/authentication, platform, or Rex failures.

Do not make users enter Guard commands instead of performing available tool actions. Do not install dependencies, write startup entries, or launch replacement daemons automatically. Report necessary state/configuration only. Exclude control tokens, credentials, and complete private configuration.

`paused`, `needs_attention`, and `stopped` are not normal automatic supervision. `disconnected` does not prove the process exited. Two consecutive consumed interventions without substantive progress stop at `needs_attention`.

Resume only on an explicit request. A second-instance request must not bypass the first Guard's authorization hold or unknown-result protection.

Unknown deliveries and unconfirmed input are never replayed automatically. For `UNKNOWN_DELIVERY`, check public target history and actual artifacts. Report known results and gaps. Do not delete the ledger, repeat business actions, or create another Guard to bypass protection.

User aborts, pending confirmation, and business authorization boundaries remain effective. Guard source markers are not new user approval. A settled turn does not prove business completion.

Main-session exit or switching stops its Guards. Closing a viewer only disconnects it. Timers and supervision continue. Reappearing old session records do not resume a Guard. Schedule or responsibility changes do not resume paused supervision.
