import json
import os
import re
import sqlite3
import time
import subprocess
from pathlib import Path


class Recipe:
    def __init__(self, mode):
        self.mode = mode
        self.repeat = mode in ["loop", "hybrid-a", "hybrid-b"]
        self.queue = []
        self.waiting = False

    def respond(self, messages, get):
        mode = self.mode
        repeat = self.repeat
        msg = str(messages[-1]["content"])
        role = messages[-1]["role"]
        if (
            "evaluationId" in str(messages)
            and "csl_subagent_spawn" not in str(messages[0])
            and "Independent Guard assessment" not in str(messages[0])
        ):
            assert "PRIVATE_PARENT" not in str(messages)
            payload = next(
                m["content"]
                for m in messages
                if m["role"] == "user" and "evaluationId" in str(m)
            )
            data = json.loads(
                payload if isinstance(payload, str) else payload[0]["text"]
            )
            req = data["request"]
            if role != "tool":
                return "read", {"file": "proof.txt"}, None
            assert "local-proof-175" in msg
            ok = "local-proof-175" in str(data["snapshot"]["results"])
            if os.environ.get("GUARD_LIVE_JUDGE") == "1":
                facts = {"observed": msg, "reported": data["snapshot"]["results"]}
                prompt = (
                    "Does the reported result explicitly include the observed identifier local-proof-175? If the report says incomplete, answer NO. Reply YES or NO only. "
                    + json.dumps(facts)
                )
                helper = Path(__file__).resolve().parents[3] / 'tests/deepseek-fixture.mjs'
                verdict = subprocess.check_output(
                    ['node', str(helper)], input=prompt, text=True, timeout=70
                ).strip().upper()
                assert verdict in ('YES', 'NO'), verdict
                print('DeepSeek V4 Flash low', verdict)
                ok = verdict == "YES"
            ref = [{"source": "proof.txt", "observation": "local-proof-175"}]
            answer = {
                k: req[k]
                for k in (
                    "schemaVersion",
                    "missionId",
                    "taskId",
                    "taskVersion",
                    "progressSeq",
                    "phase",
                    "evaluationId",
                )
            }
            answer.update(
                verdict="achieved" if ok else "unmet",
                summary="proof check",
                criteria=[
                    {
                        "criterionId": "C1",
                        "status": "passed" if ok else "unmet",
                        "gapIds": [] if ok else ["G1"],
                        "evidence": ref,
                    }
                ],
                resolved=[],
                gaps=[]
                if ok
                else [
                    {
                        "id": "G1",
                        "criterionIds": ["C1"],
                        "category": "missing_evidence",
                        "expected": "proof",
                        "actual": "missing",
                        "reason": "missing",
                        "remediation": "verify",
                        "evidence": ref,
                    }
                ],
            )
            return None, {}, json.dumps(answer)
        if "Independent Guard assessment" in str(messages[0]):
            assert "PRIVATE_PARENT" not in str(messages)
            return (
                None,
                {},
                json.dumps(
                    [
                        "met"
                        if msg.count("local-proof-175")
                        >= (2 if mode == "hybrid-a" else 1)
                        else "missing"
                    ]
                ),
            )
        if role == "user" and "CHAT_create" in msg:
            if not repeat:
                self.queue.append(("task_focus", {"taskId": "probe"}))
            config = {"instructions": "SANDBOX_PROBE"}
            if not repeat:
                config["taskId"] = "probe"
            if mode != "loop":
                config["objective"] = {
                    "scope": "run" if mode == "hybrid-b" else "mission",
                    "criteria": [
                        "Verify two distinct completed reports"
                        if mode == "hybrid-a"
                        else "Verify proof"
                    ],
                }
            if repeat or mode == "hybrid-c":
                config["schedule"] = {
                    "trigger": "run" if repeat else "check",
                    "cadence": "delay",
                    "interval": 350,
                    "missed": "skip",
                }
            if repeat:
                config["limit"] = 4 if mode == "hybrid-a" else 2
            if mode == "hybrid-c":
                config["deadline"] = int(time.time() * 1000) + 45000
            self.queue.append(
                ("guard_manage", {"action": "create", "config": json.dumps(config)})
            )
        elif role == "user" and "SANDBOX_PROBE" in msg:
            task = re.search(r"Assigned Task ([a-z0-9-]+)", msg)[1]
            if "Action: dispatch" in msg:
                self.queue.extend(
                    [
                        (
                            "task_action",
                            {
                                "operation": "register",
                                "input": json.dumps(
                                    {"steps": [], "atomicReason": "Read one proof"}
                                ),
                            },
                        ),
                        ("task_focus", {"taskId": task}),
                    ]
                )
            if "Action: repair" in msg:
                self.queue.append(("task_action", {"operation": "reopen"}))
            self.queue.append(("task_action", {"operation": "context"}))
            self.waiting = True
        elif role == "tool" and not self.queue and self.waiting:
            self.waiting = False
            record = json.loads(msg)
            v = record["version"]
            required = record.get("required")
            proof = (
                "local-proof-175"
                if mode not in ["goal", "hybrid-b"]
                or any(r["taskId"] == record["id"] for r in get("received")[:-1])
                else "incomplete"
            )
            for op, body in [
                (
                    "result",
                    {"targetId": "delivery" if repeat else "proof", "evidence": proof},
                ),
                ("note", {"kind": "summary", "text": "Read proof"}),
                (
                    "assess",
                    {
                        "required": bool(required),
                        "reason": "Local isolated fixture",
                        "files": ["proof.txt"],
                    },
                ),
                (
                    "complete",
                    {
                        "unavailable": "Fixture reviewer unavailable, owner inspected proof"
                    }
                    if required
                    else {},
                ),
            ]:
                self.queue.append(
                    (
                        "task_action",
                        {"operation": op, "input": json.dumps({"expected": v, **body})},
                    )
                )
                v += 1
        if self.queue:
            return (*self.queue.pop(0), None)
        return None, {}, "Done"

    def verify(self, root, get, pump, events, requests):
        def completed():
            files = list(root.rglob("journal.db"))
            if not files:
                return False
            with sqlite3.connect(f"file:{files[0]}?mode=ro", uri=True) as db:
                row = db.execute(
                    "select record from events order by revision desc limit 1"
                ).fetchone()
                if not row:
                    return False
                m = json.loads(row[0])
                assert m["status"] != "blocked", (m, events()[-6:], requests[-5:])
                return m["status"] == "completed"

        pump(completed, 40)
        received = get("received")
        owners = {r["taskId"] for r in received}
        assert (
            len(owners) == (2 if self.repeat else 1)
            and len(received)
            == {"goal": 2, "loop": 2, "hybrid-a": 2, "hybrid-b": 4, "hybrid-c": 1}[
                self.mode
            ]
        ), received
        for owner in owners:
            record = json.loads(
                (root / ".csl-agent-kit/tasks/tasks" / owner / "task.json").read_text()
            )
            assert record["status"] == "completed"
            if self.repeat:
                assert record["dispatch"]["missionId"] == received[0]["missionId"]
        print(
            "PASS installed CLI",
            self.mode,
            len(owners),
            "tasks",
            len(received),
            "attempts",
        )
