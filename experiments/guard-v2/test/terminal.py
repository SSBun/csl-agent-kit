"""Run only against a throwaway Pi parent using a loopback model."""

import fcntl
import json
import os
import pty
import re
import select
import shutil
import signal
import struct
import subprocess
import sys
import tempfile
import termios
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

installed = os.environ.get("GUARD_INSTALLED")
repo = Path(installed) if installed else Path(__file__).resolve().parents[3]
node = shutil.which("node")
cli = Path(os.environ["PI_SDK"]).with_name("cli.js")
mode = sys.argv[1]
from recipes import Recipe

recipe = (
    Recipe(mode)
    if mode in ["loop", "goal", "hybrid-a", "hybrid-b", "hybrid-c"]
    else None
)
assert recipe or mode in [
    "esc",
    "parallel",
    "review",
    "parallel-esc",
    "restart",
    "disabled",
    "resume",
]
work = tempfile.TemporaryDirectory(
    dir=Path(os.environ["PI_CODING_AGENT_DIR"]).parent if installed else None
)
root = Path(work.name).resolve()


def change(action, **data):
    return json.loads(
        subprocess.check_output(
            [
                node,
                repo / "bin/csl-agent-kit.js",
                "tasks",
                "--workspace",
                root,
                action,
                "task",
                "probe",
                "-",
            ],
            input=json.dumps(data).encode(),
        )
    )


subprocess.check_output(
    [node, repo / "bin/csl-agent-kit.js", "tasks", "--workspace", root, "init"]
)
if not recipe or not recipe.repeat:
    change(
        "create",
        title="Probe",
        required=True,
        targets=[{"id": "proof", "description": "Read local result"}],
        steps=[],
        atomicReason="One isolated check",
    )
    change("start", expected=1)
(root / "proof.txt").write_text("local-proof-175")
ids = []
arrived = set()
release = threading.Event()
requests = []
phase = "create"
failure = []
snapshot = None


class Model(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_POST(self):
        global phase, snapshot
        try:
            data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            messages = data["messages"]
            last = messages[-1]
            msg = str(last.get("content"))
            role = last["role"]
            tool = None
            args = {}
            text = "Done"
            requests.append((role, msg[:90]))
            ident = "call" + str(len(requests))
            child = re.search(r"PROBE_BRANCH_([ABC])", msg) if role == "user" else None
            if mode == "disabled":
                assert "guard_manage" not in str(
                    data.get("tools")
                ) and "task_action" not in str(data.get("tools"))
                if role == "user":
                    tool = "task_focus"
                    args = {"taskId": "probe"}
                elif role == "tool" and "Focused task: probe" in msg:
                    tool = "write"
                    args = {"path": "manual.txt", "content": "manual"}
            elif recipe:
                tool, args, text = recipe.respond(messages, get)
            elif child:
                assert "PRIVATE_PARENT" not in str(messages)
                k = child[1]
                arrived.add(k)
                if len(arrived) == 3 and mode != "parallel-esc":
                    release.set()
                assert release.wait(18)
                text = "BRANCH_RESULT_" + k
            elif (
                mode == "review"
                and "reviewer" in str(messages[0]).lower()
                and phase == "review-wait"
                and "csl_subagent_spawn" not in str(data.get("tools"))
            ):
                if role == "tool":
                    assert "local-proof-175" in msg
                    text = json.dumps(
                        {
                            "outcome": "no blocking findings",
                            "findings": [],
                            "risks": [],
                            "previous": [],
                            "authorEvidence": "Read local file",
                            "limits": "Only checked fixture file",
                            "evidence": [
                                {
                                    "requirement": "Check local receipt",
                                    "location": "proof.txt",
                                    "observed": "local-proof-175",
                                }
                            ],
                        }
                    )
                else:
                    tool = "read"
                    args = {"file": "proof.txt"}
            elif installed and role == "user" and "CHAT_create" in msg:
                tool = "task_focus"
                args = {"taskId": "probe"}
                phase = "creating"
            elif installed and phase == "creating" and role == "tool":
                assert "probe" in msg
                tool = "guard_manage"
                args = {
                    "action": "create",
                    "config": json.dumps(
                        {
                            "instructions": "SANDBOX_PROBE",
                            "taskId": "probe",
                            "objective": {
                                "scope": "mission",
                                "criteria": ["Verify proof"],
                            },
                        }
                    ),
                }
                phase = "created"
            elif role == "user" and "CHAT_" in msg:
                tool = "guard_manage"
                action = re.search(r"CHAT_(\w+)", msg)[1]
                args = {"action": action}
                if installed and action not in ["history", "current", "inspect"]:
                    record = get("management")[-1]
                    patch = {"budget": 6}
                    if action == "reconcile":
                        patch = {
                            "attempt": get("received")[-1]["attemptId"],
                            "effect": "applied",
                            "evidence": "automatic.txt contains automatic",
                        }
                    args["config"] = json.dumps(
                        {"id": record[3], "revision": record[2], "patch": patch}
                    )
            elif role == "user" and "SANDBOX_PROBE" in msg:
                if installed:
                    tool = "bash"
                    args = {"command": "printf guard-tool-ok"}
                    phase = "shell"
                else:
                    tool = "write"
                    args = {"path": "forbidden", "content": "forbidden"}
                    phase = "denied"
            elif phase == "shell" and role == "tool":
                assert "guard-tool-ok" in msg
                tool = "write"
                args = {"path": "automatic.txt", "content": "automatic"}
                phase = "written"
            elif phase == "denied" and role == "tool":
                tool = "guard_manage"
                args = {"action": "stop"}
                phase = "deny-control"
            elif phase in ["deny-control", "written"] and role == "tool":
                if installed:
                    assert (root / "automatic.txt").read_text() == "automatic"
                if mode in ["esc", "restart", "resume"]:
                    phase = "stall"
                    release.wait(20)
                    return
                tool = "task_focus"
                args = {"taskId": "probe"}
                phase = "spawn"
            elif (
                phase in ["spawn", "review-wait"]
                and role == "tool"
                and not msg.startswith('{"status":"results"')
            ):
                if "runId" in msg:
                    ids.append(json.loads(msg)["runId"])
                if len(ids) == (1 if mode == "review" else 3):
                    tool = "csl_subagent_wait"
                    args = {"runIds": ids, "mode": "all"}
                    phase = "review-wait" if mode == "review" else "wait"
                else:
                    tool = "csl_subagent_spawn"
                    args = {
                        "role": "analysis",
                        "taskId": "probe",
                        "task": "PROBE_BRANCH_" + "ABC"[len(ids)],
                        "title": "Isolated check",
                    }
                    if mode == "review":
                        change(
                            "result",
                            expected=2,
                            targetId="proof",
                            evidence="Read proof.txt",
                        )
                        change(
                            "note", expected=3, kind="summary", text="Fixture output"
                        )
                        snapshot = change(
                            "assess",
                            expected=4,
                            required=True,
                            files=["proof.txt"],
                            reason="Independent fixture",
                        )["review"]["snapshot"]
                        args.update(
                            role="reviewer",
                            task="Read proof.txt and verify the local receipt.",
                            input={
                                "mode": "task",
                                "taskId": "probe",
                                "snapshot": snapshot,
                            },
                        )
                        phase = "review-wait"
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            delta = (
                {"role": "assistant", "content": text}
                if not tool
                else {
                    "role": "assistant",
                    "tool_calls": [
                        {
                            "index": 0,
                            "id": ident,
                            "type": "function",
                            "function": {"name": tool, "arguments": json.dumps(args)},
                        }
                    ],
                }
            )
            for part, end in [(delta, None), ({}, "tool_calls" if tool else "stop")]:
                self.wfile.write(
                    (
                        "data: "
                        + json.dumps(
                            {
                                "id": ident,
                                "object": "chat.completion.chunk",
                                "model": "fixture",
                                "created": 1,
                                "choices": [
                                    {"index": 0, "delta": part, "finish_reason": end}
                                ],
                            }
                        )
                        + "\n\n"
                    ).encode()
                )
            self.wfile.write(b"data: [DONE]\n\n")
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:  # noqa: BLE001 - forward all fixture errors to the PTY owner
            failure.append(repr(e))
            self.send_error(400)


server = ThreadingHTTPServer(("127.0.0.1", 0), Model)
(root / "models.json").write_text(
    json.dumps(
        {
            "providers": {
                "fixture": {
                    "baseUrl": f"http://127.0.0.1:{server.server_port}/v1",
                    "api": "openai-completions",
                    "apiKey": "local",
                    "models": [
                        {
                            "id": "fixture",
                            "name": "Fixture",
                            "contextWindow": 65536,
                            "maxTokens": 4096,
                        }
                    ],
                }
            }
        }
    )
)
(root / "settings.json").write_text(
    json.dumps({"retry": {"enabled": False}, "compaction": {"enabled": False}})
)
(root / "kit").mkdir()
args = [
    node,
    str(cli),
    "-ne",
    "-ns",
    "-nc",
    "-np",
    "--no-themes",
    "--provider",
    "fixture",
    "--model",
    "fixture",
    "--thinking",
    "off",
]
if installed:
    registration = json.loads(
        (Path(os.environ["PI_CODING_AGENT_DIR"]) / "settings.json").read_text()
    )
    settings = json.loads((root / "settings.json").read_text())
    settings["packages"] = registration["packages"]
    (root / "settings.json").write_text(json.dumps(settings))
    (root / "extensions").mkdir()
    (root / "extensions/observer.ts").write_text(
        "import {appendFileSync} from 'node:fs';export default function(pi){pi.events.on('guard:observation',event=>appendFileSync('events',JSON.stringify(event)+'\\n'))}"
    )
    args.remove("-ne")
else:
    for ext in [
        repo / "pi/extensions/csl-task-session.ts",
        repo / "pi/extensions/csl-subagent.ts",
        Path(__file__).with_name("sandbox-extension.mjs").resolve(),
    ]:
        args += ["-e", str(ext)]
pid, fd = pty.fork()
if not pid:
    os.chdir(root)
    fcntl.ioctl(1, termios.TIOCSWINSZ, struct.pack("HHHH", 42, 140, 0, 0))
    launch_env = {
        "PATH": os.environ["PATH"],
        "HOME": str(root),
        "PI_CODING_AGENT_DIR": str(root),
        "CSL_AGENT_KIT_HOME": str(root / "kit"),
        "PI_SKIP_VERSION_CHECK": "1",
        "PI_OFFLINE": "1",
        "TERM": "xterm-256color",
        "LANG": "en_US.UTF-8",
        "CSL_MEMORY_ENABLED": "0",
        "GUARD_SANDBOX": str(root),
        "CSL_GUARD_ENABLED": "0" if mode == "disabled" else "1",
    }
    os.execve(node, args, launch_env)
threading.Thread(target=server.serve_forever, daemon=True).start()
output = bytearray()


def events():
    return (
        [json.loads(x) for x in (root / "events").read_text().splitlines()]
        if (root / "events").exists()
        else []
    )


def get(name):
    return [r.get("data") for r in events() if r["event"] == name]


def pump(until, seconds=15):
    if os.environ.get('GUARD_LIVE_JUDGE') == '1':
        seconds = max(seconds, 300)
    end = time.monotonic() + seconds
    while not until():
        if failure or get("error") or time.monotonic() > end:
            raise RuntimeError(
                (phase, failure, requests[-6:], events()[:18], output[-450:])
            )
        if select.select([fd], [], [], 0.04)[0]:
            output.extend(os.read(fd, 65536))


def send(s):
    os.write(fd, s.encode() + b"\r")


try:
    if mode == "disabled":
        pump(lambda: b"fixture" in output)
        time.sleep(0.8)
        send("Manual only")
        pump(lambda: (root / "manual.txt").exists())
        assert not get("ready") and not list(root.rglob("journal.db"))
        print("PASS disabled manual task_focus and write")
        raise SystemExit(0)
    pump(lambda: get("ready"))
    time.sleep(0.8)
    send("PRIVATE_PARENT CHAT_create")
    if recipe:
        recipe.verify(root, get, pump, events, requests)
        raise SystemExit(0)
    if mode in ["restart", "resume"]:
        pump(lambda: phase == "stall")
        if mode == "resume":
            os.write(fd, b"\x1b")
            pump(lambda: get("settled"))
            assert get("settled") == ["paused"]
        os.kill(pid, signal.SIGKILL)
        os.waitpid(pid, 0)
        os.close(fd)
        release.set()
        session = next(
            p for p in (root / "sessions").rglob("*.jsonl") if get("ready")[0] in p.name
        )
        pid, fd = pty.fork()
        if not pid:
            os.chdir(root)
            fcntl.ioctl(1, termios.TIOCSWINSZ, struct.pack("HHHH", 42, 140, 0, 0))
            os.execve(
                node,
                args + ["--session", str(session)],
                {
                    "PATH": os.environ["PATH"],
                    "HOME": str(root),
                    "PI_CODING_AGENT_DIR": str(root),
                    "CSL_AGENT_KIT_HOME": str(root / "kit"),
                    "PI_SKIP_VERSION_CHECK": "1",
                    "PI_OFFLINE": "1",
                    "TERM": "xterm-256color",
                    "LANG": "en_US.UTF-8",
                    "CSL_MEMORY_ENABLED": "0",
                },
            )
        pump(lambda: len(get("ready")) == 2)
        assert get("ready")[0] == get("ready")[1]
        time.sleep(1)
        send("CHAT_current")
        pump(lambda: len(get("management")) == 2)
        assert get("management")[-1][1] == ("paused" if mode == "resume" else "blocked")
        assert len(get("received")) == 1
        time.sleep(0.6)
        send("CHAT_resume")
        if mode == "restart":
            pump(lambda: any("Unsafe transition" in m for _, m in requests))
            time.sleep(1)
            assert len(get("received")) == 1
            print("PASS killed parent restored blocked, refused replay")
            send("CHAT_stop")
            pump(lambda: len(get("management")) == 3)
            assert (
                get("management")[-1][1] == "blocked"
                and (root / "automatic.txt").read_text() == "automatic"
            )
            time.sleep(0.5)
            send("CHAT_reconcile")
            pump(lambda: len(get("management")) == 4)
            assert get("management")[-1][1] == "stopped" and len(get("received")) == 1
            print("PASS stop retains slot until explicit evidence confirmation")
        else:
            pump(lambda: len(get("received")) == 2)
            a, b = get("received")
            assert (
                a["missionId"] == b["missionId"]
                and a["taskId"] == b["taskId"]
                and a["attemptId"] != b["attemptId"]
            )
            print("PASS explicit resume same session same task fresh attempt")
        raise SystemExit(0)
    if mode == "esc":
        pump(lambda: phase == "stall")
        os.write(fd, b"\x1b")
        pump(lambda: get("settled"))
        assert get("settled") == ["paused"], events()
        release.set()
        time.sleep(0.4)
        send("/guard")
        pump(lambda: get("panel"))
        assert "paused" in get("panel")[0][0]
        time.sleep(0.3)
        if installed:
            pump(
                lambda: all(
                    s in output
                    for s in [b"Guard Activity", b"Instructions", b"History"]
                )
            )
            os.write(fd, b"\x1b")
            time.sleep(0.4)
        send("/guard stop")
        pump(lambda: get("readonly"))
        assert get("readonly")[0] == get("panel")[0][1]
        time.sleep(0.3)
        for index, (action, status) in enumerate(
            [
                ("current", "paused"),
                *([("inspect", "paused"), ("update", "paused")] if installed else []),
                ("resume", "pending"),
                ("pause", "paused"),
                ("stop", "stopped"),
            ],
            2,
        ):
            send("CHAT_" + action)
            pump(lambda expected=index: len(get("management")) == expected)
            assert get("management")[-1][1] == status
            if action == "update":
                assert get("management")[-1][4] == 6
            time.sleep(0.4)
        send("CHAT_history")
        pump(lambda: get("history"))
        assert get("history")[0][:3] == ["stop", "pause", "resume"]
        print(
            "PASS PTY Esc, read-only panel, chat create/current/resume/pause/stop/history"
        )
    elif mode == "parallel-esc":
        pump(lambda: len(arrived) == 3 and "csl_subagent_wait" in get("tool"))
        time.sleep(0.25)
        os.write(fd, b"\x1b")
        pump(lambda: get("settled"))

        def stopped():
            archive = next(root.glob("kit/sessions/pi-subagents/*.json"), None)
            if not archive:
                return False
            rows = json.loads(json.loads(archive.read_text())["payload"])["runs"]
            return len(rows) == 3 and all(
                row["status"] in ["interrupted", "cancelled"] for row in rows
            )

        pump(stopped, 8)
        release.set()
        time.sleep(0.5)
        assert get("settled") == ["blocked"] and len(get("received")) == 1, events()[
            -4:
        ]
        print("PASS Esc during wait, three children stopped, unconfirmed chain blocked")
    else:
        pump(lambda: get("results"), 25)
        result = str(get("results"))
        if mode == "parallel":
            assert (
                arrived == set("ABC")
                and len(set(ids)) == 3
                and all("BRANCH_RESULT_" + x in result for x in "ABC")
            ), result[:600]
            print("PASS three overlapping subagent runs, isolated history, wait all")
        else:
            assert "no blocking findings" in result, (
                failure,
                get("read-input"),
                requests[-6:],
                result[:650],
            )
            record = json.loads(
                (root / ".csl-agent-kit/tasks/tasks/probe/task.json").read_text()
            )
            processed = change(
                "report",
                expected=record["version"],
                runId=ids[0],
                evidence="Checked actual read in isolated reviewer",
            )
            assert processed["review"]["status"] == "reviewed"
            print("PASS isolated Reviewer read, registered feedback, owner report")
    assert not get("error"), events()[:6]
    if installed:
        assert len(get("ready")) == 1 and not get("denied"), events()[:6]
        assert (root / "automatic.txt").read_text() == "automatic"
        receipt = get("received")[0]
        assert receipt["taskId"] == "probe" and receipt["sessionId"] == get("ready")[0]
        if ids:
            assert get("child") == [["probe", receipt["attemptId"]]] * len(ids), get(
                "child"
            )
        print(
            "PASS automatic discovery, focused task, attempt identity, shell and file access"
        )
    if mode == "esc" and installed:
        print("PASS panel rendered, inspect, paused update")
    if not installed:
        assert get("denied")[:2] == ["write", "guard_manage"]
        assert not (root / "forbidden").exists()
        print("PASS sandbox restrictions")
finally:
    release.set()
    if not os.waitpid(pid, os.WNOHANG)[0]:
        os.kill(pid, signal.SIGKILL)
        os.waitpid(pid, 0)
    os.close(fd)
    server.shutdown()
    server.server_close()
    import errno

    for retry in range(5):
        try:
            work.cleanup()
            break
        except OSError as exc:
            if exc.errno != errno.ENOTEMPTY or retry == 4:
                raise
            time.sleep(0.2 * (retry + 1))
