"""Real Pi PTY with a loopback model. Never uses the user's agent directory."""

import fcntl
import json
import os
import pty
import select
import shutil
import struct
import subprocess
import tempfile
import termios
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


def scenario(mode):
    events, errors, out = [], [], bytearray()
    release = threading.Event()
    state = {"stage": 0}

    class Model(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_POST(self):
            try:
                messages = json.loads(
                    self.rfile.read(int(self.headers["Content-Length"]))
                )["messages"]
                body = json.dumps(messages)
                tool = None
                if "PARENT-START" not in body:
                    assert "CHILD-JOB" in body
                    events.append("child")
                    assert release.wait(30)
                    delta = {"content": "child-proof"}
                else:
                    stage = state["stage"]
                    state["stage"] += 1
                    if stage == 0:
                        tool = ("spawn", {"role": "analysis", "task": "CHILD-JOB"})
                    elif stage == 1:
                        value = messages[-1]["content"]
                        run = json.loads(
                            value if isinstance(value, str) else value[0]["text"]
                        )
                        state["id"] = run["runId"]
                        assert not run.get("taskId")
                        if mode == "idle":
                            delta = {"content": "parent-idle"}
                        elif mode == "stream":
                            events.append("stream")
                            assert release.wait(30)
                            delta = {"content": "late-parent"}
                        else:
                            tool = ("wait", {"runId": state["id"]})
                    elif mode == "idle":
                        assert (
                            "child-proof" in body
                            and "Subagent results and updates" in body
                        )
                        events.append("notification")
                        delta = {"content": "receipt-proof"}
                    elif stage == 2:
                        assert "INSPECT-ONLY" in body
                        tool = ("list", {"runId": state["id"]})
                    else:
                        assert "interrupted" in json.dumps(messages[-1])
                        events.append("interrupted")
                        delta = {"content": "inspect-proof"}
                if tool:
                    name, args = tool
                    events.append(name)
                    delta = {
                        "tool_calls": [
                            {
                                "index": 0,
                                "type": "function",
                                "id": f"call_{stage}",
                                "function": {
                                    "name": "csl_subagent_" + name,
                                    "arguments": json.dumps(args),
                                },
                            }
                        ]
                    }
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.end_headers()
                for part, finish in [
                    ({"role": "assistant", **delta}, None),
                    ({}, "tool_calls" if tool else "stop"),
                ]:
                    chunk = {
                        "object": "chat.completion.chunk",
                        "id": "test",
                        "model": "fixture",
                        "created": 1,
                        "choices": [
                            {"index": 0, "delta": part, "finish_reason": finish}
                        ],
                    }
                    self.wfile.write(("data: " + json.dumps(chunk) + "\n\n").encode())
                self.wfile.write(b"data: [DONE]\n\n")
            except (BrokenPipeError, ConnectionResetError):
                pass
            except (
                AssertionError,
                ValueError,
                KeyError,
                IndexError,
                TypeError,
                OSError,
            ) as exc:
                errors.append(repr(exc))

    with (
        tempfile.TemporaryDirectory() as tmp,
        ThreadingHTTPServer(("127.0.0.1", 0), Model) as server,
    ):
        root = Path(tmp).resolve()
        config = {
            "api": "openai-completions",
            "baseUrl": f"http://127.0.0.1:{server.server_port}/v1",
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
        (root / "models.json").write_text(
            json.dumps({"providers": {"fixture": config}})
        )
        (root / "settings.json").write_text(
            json.dumps({"retry": {"enabled": False}, "compaction": {"enabled": False}})
        )
        env = {
            "PATH": os.environ["PATH"],
            "HOME": str(root),
            "PI_CODING_AGENT_DIR": str(root),
            "CSL_AGENT_KIT_HOME": str(root / "kit"),
            "TERM": "xterm-256color",
            "LANG": "en_US.UTF-8",
            "PI_SKIP_VERSION_CHECK": "1",
            "PI_OFFLINE": "1",
            "CSL_MEMORY_ENABLED": "0",
        }
        args = [
            shutil.which("node"),
            str(Path(os.environ["PI_SDK"]).with_name("cli.js")),
            "-ne",
            "-np",
            "-ns",
            "-nc",
            "--no-themes",
            "--provider",
            "fixture",
            "--model",
            "fixture",
            "--thinking",
            "off",
            "-e",
            str(Path(__file__).resolve().parents[1] / "pi/extensions/csl-subagent.ts"),
        ]
        trace = root / "events"
        (root / "observe.ts").write_text(
            """import {appendFileSync} from 'node:fs';export default function(pi){for(const type of ['tool_call','tool_result','agent_settled'])pi.on(type,e=>{appendFileSync('events',type+' '+(e.toolName??e.aborted)+'\\n')})}"""
        )
        args += ["-e", str(root / "observe.ts")]
        threading.Thread(target=server.serve_forever, daemon=True).start()

        def start(extra):
            fd, slave = pty.openpty()
            out.clear()
            fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack("HHHH", 42, 140, 0, 0))
            proc = subprocess.Popen(
                args + extra,
                env=env,
                cwd=root,
                stdin=slave,
                stdout=slave,
                stderr=slave,
                start_new_session=True,
            )
            os.close(slave)
            return proc, fd

        def stop():
            if proc.poll() is None:
                proc.kill()
            proc.wait(timeout=5)
            os.close(fd)

        def pump(predicate):
            end = time.monotonic() + 14
            while not predicate():
                if errors or time.monotonic() > end:
                    raise RuntimeError(
                        (
                            mode,
                            events,
                            errors,
                            status(),
                            trace.read_text() if trace.exists() else "",
                            out[-100:],
                        )
                    )
                if select.select([fd], [], [], 0.04)[0]:
                    out.extend(os.read(fd, 65536))

        def status():
            for f in (root / "kit/sessions/pi-subagents").glob("*.json"):
                for r in json.loads(json.loads(f.read_text())["payload"])["runs"]:
                    if r["runId"] == state.get("id"):
                        return r["status"]

        proc, fd = start([])
        try:
            pump(lambda: b"fixture" in out)
            time.sleep(0.6)
            os.write(fd, b"PARENT-START\r")
            pump(lambda: "child" in events and "id" in state)
            if mode == "idle":
                pump(lambda: b"parent-idle" in out)
                time.sleep(0.3)
                release.set()
                pump(lambda: b"receipt-proof" in out)
                assert events.count("notification") == 1 and status() == "completed"
            else:
                pump(
                    lambda: (
                        trace.exists()
                        and (
                            "stream" in events
                            if mode == "stream"
                            else "tool_call csl_subagent_wait" in trace.read_text()
                        )
                        and status() == "running"
                    )
                )
                time.sleep(0.3)
                if mode in ("esc", "stream"):
                    os.write(fd, b"\x1b")
                    pump(lambda: "agent_settled true" in trace.read_text())
                    release.set()
                    pump(lambda: status() == "interrupted")
                else:
                    file = next((root / "sessions").rglob("*.jsonl"))
                    stop()
                    release.set()
                    proc, fd = start(["--session", str(file)])
                    pump(lambda: b"fixture" in out)
                    time.sleep(0.8)
                os.write(fd, b"INSPECT-ONLY\r")
                pump(lambda: b"inspect-proof" in out)
                assert events.count("interrupted") == 1 and b"late-parent" not in out
            assert (
                events.count("child") == 1
                and events.count("spawn") == 1
                and not errors
                and not (root / ".csl-agent-kit/tasks").exists()
            )
            print("PASS", mode, events, flush=True)
        finally:
            release.set()
            stop()
            server.shutdown()


if __name__ == "__main__":
    import sys
    from concurrent.futures import ThreadPoolExecutor

    for mode in sys.argv[1:] or ["idle", "esc", "stream", "kill", "parallel"]:
        if mode == "parallel":
            with ThreadPoolExecutor(2) as pool:
                list(pool.map(scenario, ["idle", "esc"]))
        else:
            scenario(mode)
