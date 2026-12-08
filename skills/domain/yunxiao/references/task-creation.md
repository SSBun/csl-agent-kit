# Create a Yunxiao One Task

## Scope and Evidence

Use for an explicit request to create an ordinary Zhihu Yunxiao task/work item. Tasks and MRs are different objects. A task needs no repository or project link.

Existing `scripts/yunxiao.mjs create` creates MRs, not tasks. Do not invent a `create-task` subcommand.

The user supplied a successful browser request/response on 2026-11-05. Its endpoint is `POST https://one.in.zhihu.com/api/v4/tasks`, using JSON. Historical task `875704` returned `code=0` and already exists. Do not resend that example.

Retain interface fields only. Exclude Bearer tokens, cookies, and complete personnel data.

## Inputs and Request Body

Resolve the title and numeric assignee ID from the current request and verified context. A historical example does not select that assignee for future tasks. Do not infer IDs from names, email, or an unverified login identity. If missing, ask only for that ID or verify trusted current personnel data.

This is the observed historical payload, not proof that every field is server-required. Chinese business values are preserved as an exact source example:

```json
{
  "taskBindEntityList": [],
  "bindEventType": 0,
  "attentionUserIds": [],
  "type": 1,
  "priority": 5,
  "mode": "极简模式",
  "title": "修复短故事会员鉴权异常展示",
  "assigneeId": 6833
}
```

| Field | Verified meaning and limits |
| --- | --- |
| `title` | The requested non-empty title. The historical title is not a default. |
| `assigneeId` | Numeric assignee ID. `6833` is historical data, not a default. Replace it with the verified assignee. |
| `type: 1` | Ordinary task. A title mentioning a fix does not make it a defect type. |
| `priority: 5` | The response maps it to P4. With no other priority request, this example default may be used and disclosed. Other enum values are unverified. |
| `mode` | The observed literal value is `极简模式`. |
| `taskBindEntityList` | The sample is empty. Null response `projectId` and `projectName` show successful creation without a project binding. |
| `bindEventType` | Preserve sample value `0`. Other values are unverified. |
| `attentionUserIds` | The sample is empty, without followers. |

For requested project binding, descriptions, other types, or priorities, verify the write structure first. A response field does not prove writability. Do not silently discard user requirements. Evidence here covers only this minimal ordinary-task form.

## Authentication and Execution

1. Confirm an actual creation request. API examples, Skill maintenance, and drafting do not authorize remote creation. If a successful response was supplied, identify that existing task first.
2. Show the title, assignee, ordinary-task type, P4 priority, and absent project binding. With clear creation authorization and unambiguous fields, continue without asking for settled information again.
3. Prefer `YUNXIAO_TOKEN`, accepting either a raw token or `Bearer ...`. Existing MR scripts support Chrome Local Storage, but the standalone example below reads only the environment. Do not claim it automatically uses Chrome fallback. If the variable is absent, use the main Skill's existing credential process in memory. Never print, persist, or request credentials in chat.
4. Send one POST to the fixed same-origin address. Disable redirects and automatic retries. Serialize structured JSON. Do not interpolate the title into a Shell command. Send only JSON/authentication headers, not browser cookies, `sec-ch-ua`, or tracking fields. The observed request used both Bearer and Cookie. Bearer-only task creation remains unverified. Do not promise that every deployment needs no session data. On explicit authentication failure, check login state instead of replaying blindly.
5. Require HTTP success, parseable JSON, `code === 0`, and a positive integer `data.id`. Compare the returned title and assignee. For unknown or mismatched results, retain any returned ID and inspect remote state. Do not create again.

The example reads the payload from a temporary JSON file with mode `0600`. Keep credentials out of that file and delete it afterward. Replace `<payload.json>` with its actual path.

Run this example only with actual task-creation authorization, never during Skill maintenance:

```sh
node --input-type=module - '<payload.json>' <<'NODE'
import { readFile } from 'node:fs/promises';
const body = JSON.parse(await readFile(process.argv[2], 'utf8'));
if (typeof body.title !== 'string' || !body.title.trim()
    || !Number.isSafeInteger(body.assigneeId) || body.assigneeId <= 0) {
  throw new Error('Invalid title or assignee ID');
}
const raw = process.env.YUNXIAO_TOKEN?.trim();
if (!raw) throw new Error('Missing YUNXIAO_TOKEN. Do not supply credentials in chat or command arguments.');
const authorization = /^Bearer\s+/i.test(raw) ? raw : `Bearer ${raw}`;
let response;
try {
  response = await fetch('https://one.in.zhihu.com/api/v4/tasks', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: {
      Authorization: authorization,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
} catch {
  throw new Error('Creation outcome unknown. Inspect remote tasks. Do not retry automatically.');
}
let result;
try { result = await response.json(); }
catch { throw new Error('Unparseable response. Inspect remote tasks. Do not retry automatically.'); }
const task = result?.data;
if (!response.ok || result?.code !== 0
    || !Number.isSafeInteger(task?.id) || task.id <= 0) {
  // Do not print raw responses containing personnel or session data.
  throw new Error(`Creation not confirmed (HTTP ${response.status}). Inspect remote state before the next action.`);
}
console.log(JSON.stringify({
  id: task.id,
  title: task.title,
  assigneeId: task.assigneeId,
  type: task.type,
  priority: task.priority,
  status: task.status,
}));
if (task.title !== body.title || task.assigneeId !== body.assigneeId) {
  throw new Error('Returned ID has a mismatched title or assignee. Inspect that task. Do not create again.');
}
NODE
```

## Results and Duplicate Prevention

These are minimal fields from the historical successful response. Preserve source-language values as quoted response data:

```json
{
  "code": 0,
  "msg": "请求成功",
  "data": {
    "id": 875704,
    "title": "修复短故事会员鉴权异常展示",
    "assigneeId": 6833,
    "type": { "code": 1, "text": "普通任务" },
    "priority": { "code": 5, "text": "P4" },
    "status": { "code": 0, "text": "未完成" }
  }
}
```

Report ID, title, assignee, type, priority, and status. Give a detail URL only after verifying the actual page. Do not guess URL structure. Exclude complete personnel objects, email addresses, and login data.

No idempotency key is verified. Timeout, disconnection, redirects, non-JSON, or ambiguous server failure may leave a created task. Never retry automatically.

First inspect One or a verified read-only query by title, assignee, and creation time. Reuse an existing object. If uncertainty remains, report an unknown creation outcome. Task-detail and search GET endpoints are unverified here. Do not invent their paths.
