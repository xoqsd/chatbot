import http.server
import json
import os
import threading
import time
import urllib.parse
import urllib.request


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
LEGACY_PROFILE_PATH = os.path.join(BASE_DIR, "student_profile.json")
DEFAULT_PROFILE = {}
OLLAMA_URL = "http://localhost:11434/api/chat"
MIGRATION_LOCK = threading.Lock()


def read_json(path, default):
    try:
        with open(path, "r", encoding="utf-8") as file:
            return json.load(file)
    except FileNotFoundError:
        return default


def write_json(path, data):
    with open(path, "w", encoding="utf-8") as file:
        json.dump(data, file, ensure_ascii=False, indent=2)


def is_valid_student_id(value):
    return (
        isinstance(value, str)
        and bool(value.strip())
        and len(value.strip()) <= 64
        and all(
            char.isascii() and (char.isalnum() or char in "_-")
            for char in value.strip()
        )
    )


def get_student_id(query):
    value = urllib.parse.parse_qs(query).get("student_id", [""])[0].strip()
    if not is_valid_student_id(value):
        return None
    return value


def profile_path(student_id):
    return os.path.join(BASE_DIR, "student_profile_" + student_id + ".json")


def history_path(student_id):
    return os.path.join(BASE_DIR, "counsel_history_" + student_id + ".json")


def load_profile(student_id):
    with MIGRATION_LOCK:
        path = profile_path(student_id)
        if os.path.exists(path):
            return read_json(path, DEFAULT_PROFILE)

        legacy_profile = read_json(LEGACY_PROFILE_PATH, DEFAULT_PROFILE)
        if (
            isinstance(legacy_profile, dict)
            and legacy_profile.get("student_id") == student_id
        ):
            write_json(path, legacy_profile)
            return legacy_profile
        return None


def load_history(student_id):
    return read_json(history_path(student_id), [])


class CounselHandler(http.server.BaseHTTPRequestHandler):
    def send_json(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_request_json(self):
        length = int(self.headers.get("Content-Length", "0"))
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def do_GET(self):
        request_url = urllib.parse.urlparse(self.path)
        if request_url.path == "/":
            try:
                with open(os.path.join(BASE_DIR, "counsel_bot.html"), "rb") as file:
                    body = file.read()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)
            except FileNotFoundError:
                self.send_json(404, {"error": "counsel_bot.html not found"})
            return

        student_id = get_student_id(request_url.query)
        if student_id is None:
            self.send_json(400, {"error": "valid student_id is required"})
            return

        if request_url.path == "/api/profile":
            profile = load_profile(student_id)
            if profile is None:
                self.send_json(404, {"error": "profile not found"})
                return
            self.send_json(200, profile)
            return

        if request_url.path == "/api/history":
            self.send_json(200, load_history(student_id))
            return

        self.send_json(404, {"error": "not found"})

    def do_POST(self):
        try:
            data = self.read_request_json()
        except (json.JSONDecodeError, UnicodeDecodeError, ValueError):
            self.send_json(400, {"error": "invalid JSON"})
            return

        if self.path == "/api/profile":
            if not isinstance(data, dict):
                self.send_json(400, {"error": "profile object is required"})
                return
            student_id = data.get("student_id")
            if not is_valid_student_id(student_id):
                self.send_json(400, {"error": "valid student_id is required"})
                return
            if not isinstance(data.get("name"), str) or not data["name"].strip():
                self.send_json(400, {"error": "name is required"})
                return
            data["student_id"] = student_id.strip()
            write_json(profile_path(data["student_id"]), data)
            self.send_json(200, {"ok": True})
            return

        if self.path != "/api/counsel":
            self.send_json(404, {"error": "not found"})
            return

        question = data.get("question") if isinstance(data, dict) else None
        student_id = data.get("student_id") if isinstance(data, dict) else None
        if not isinstance(question, str) or not question.strip():
            self.send_json(400, {"error": "question is required"})
            return
        if not is_valid_student_id(student_id):
            self.send_json(400, {"error": "valid student_id is required"})
            return
        student_id = student_id.strip()

        profile = load_profile(student_id)
        if profile is None:
            self.send_json(404, {"error": "profile not found"})
            return

        payload = {
            "model": "qwen3.5:4b",
            "stream": False,
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "학생 상담 프로필을 참고하여 한국어로 친절하게 답변하세요.\n"
                        + json.dumps(profile, ensure_ascii=False)
                    ),
                },
                {"role": "user", "content": question},
            ],
        }
        request = urllib.request.Request(
            OLLAMA_URL,
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )

        try:
            with urllib.request.urlopen(request, timeout=180) as response:
                ollama_result = json.loads(response.read().decode("utf-8"))
            answer = ollama_result["message"]["content"]
        except (OSError, json.JSONDecodeError, KeyError, TypeError):
            self.send_json(502, {"error": "Ollama request failed"})
            return

        history = load_history(student_id)
        history.append(
            {
                "time": time.strftime("%Y-%m-%dT%H:%M:%S"),
                "question": question,
                "answer": answer,
            }
        )
        write_json(history_path(student_id), history)
        self.send_json(200, {"answer": answer})


if __name__ == "__main__":
    http.server.ThreadingHTTPServer(("0.0.0.0", 8000), CounselHandler).serve_forever()
