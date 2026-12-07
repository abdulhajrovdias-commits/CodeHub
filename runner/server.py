import ctypes
import json
import os
import subprocess
import sys
import tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import BoundedSemaphore

slots = BoundedSemaphore(2)

def run(code, stdin):
    with tempfile.TemporaryFile() as output, tempfile.TemporaryFile() as errors:
        try:
            result = subprocess.run(
                [sys.executable, "-I", "-B", os.path.join(os.path.dirname(__file__),"sandbox.py")],
                input=json.dumps({"code":code,"stdin":stdin}).encode()+b"\n",
                stdout=output, stderr=errors, timeout=4, env={"LANG":"C.UTF-8"},
                close_fds=True,
            )
            status = "ok" if result.returncode == 0 else "error"
        except subprocess.TimeoutExpired:
            status = "timeout"
        output.seek(0)
        errors.seek(0)
        return {"status":status,"stdout":output.read(16384).decode("utf-8","replace"),
                "stderr":errors.read(16384).decode("utf-8","replace")}

class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/run":
            self.send_error(404)
            return
        if not slots.acquire(blocking=False):
            self.send_error(503)
            return
        try:
            self.connection.settimeout(5)
            length = int(self.headers.get("Content-Length","0"))
            if not 0 < length <= 131072:
                self.send_error(400)
                return
            data=json.loads(self.rfile.read(length))
            code,stdin=data["code"],data["stdin"]
            if not isinstance(code,str) or not isinstance(stdin,str) or len(code)>8000 or len(stdin)>4000:
                self.send_error(400)
                return
            response=json.dumps(run(code,stdin)).encode()
            self.send_response(200)
            self.send_header("Content-Type","application/json")
            self.send_header("Content-Length",str(len(response)))
            self.end_headers()
            self.wfile.write(response)
        except (ValueError,KeyError,TypeError):
            self.send_error(400)
        finally:
            slots.release()

if __name__ == "__main__":
    if ctypes.CDLL(None).prctl(4,0,0,0,0) != 0:
        raise RuntimeError("Cannot protect runner process")
    ThreadingHTTPServer(("0.0.0.0",8080), Handler).serve_forever()
