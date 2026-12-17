"""Elect a single detached loader before importing torch. No model or query data on stdout."""
import fcntl
import os
from pathlib import Path
import socket
import subprocess
import sys
import time


def ready(endpoint):
    try:
        with socket.socket(socket.AF_UNIX) as client:
            client.settimeout(0.2)
            client.connect(endpoint)
        return True
    except OSError:
        return False


def ensure(endpoint, *args):
    os.umask(0o077)
    deadline = time.monotonic() + 45
    with open(endpoint + '.lock', 'a+b') as lock:
        while time.monotonic() < deadline:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                if ready(endpoint):
                    return 0
                time.sleep(0.1)
                continue
            # The child inherits the open file description. Its exit releases
            # the lock even on SIGKILL. Only the owner may discard a stale socket.
            if os.path.lexists(endpoint):
                if not Path(endpoint).is_socket():
                    return 1
                os.unlink(endpoint)
            script = Path(__file__).with_name('qwen_local.py')
            child = subprocess.Popen(
                [sys.executable, '-I', str(script), '--socket', endpoint, *args],
                pass_fds=(lock.fileno(),), stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                start_new_session=True, cwd='/')
            while time.monotonic() < deadline:
                if child.poll() is not None:
                    return 1
                if ready(endpoint):
                    return 0
                time.sleep(0.1)
            child.kill()
            child.wait()
            return 1
    return 1


if __name__ == '__main__':
    sys.exit(ensure(*sys.argv[1:]))
