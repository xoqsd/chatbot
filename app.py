import json
import os
import re
from datetime import datetime
from pathlib import Path

import requests
import streamlit as st


BASE_DIR = Path(__file__).resolve().parent
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
OPENROUTER_MODEL = "openrouter/free"
STUDENT_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


def profile_path(student_id):
    return BASE_DIR / f"student_profile_{student_id}.json"


def history_path(student_id):
    return BASE_DIR / f"counsel_history_{student_id}.json"


def read_json(path, default):
    try:
        with path.open("r", encoding="utf-8") as file:
            return json.load(file)
    except FileNotFoundError:
        return default
    except json.JSONDecodeError as error:
        raise RuntimeError(f"{path.name} 파일의 JSON 형식이 올바르지 않습니다.") from error


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = path.with_suffix(path.suffix + ".tmp")
    with temporary_path.open("w", encoding="utf-8") as file:
        json.dump(data, file, ensure_ascii=False, indent=2)
    temporary_path.replace(path)


def load_profile(student_id):
    return read_json(profile_path(student_id), None)


def load_history(student_id):
    history = read_json(history_path(student_id), [])
    return history if isinstance(history, list) else []


def save_profile(student_id, profile):
    write_json(profile_path(student_id), profile)


def save_history(student_id, history):
    write_json(history_path(student_id), history)


def get_api_key():
    api_key = os.getenv("OPENROUTER_API_KEY")
    if api_key:
        return api_key
    try:
        return st.secrets.get("OPENROUTER_API_KEY")
    except (FileNotFoundError, KeyError):
        return None


def stream_openrouter(prompt, profile, api_key):
    system_prompt = (
        "학생 상담 프로필을 참고하여 한국어로 친절하고 구체적으로 답변하세요.\n"
        + json.dumps(profile, ensure_ascii=False)
    )
    payload = {
        "model": OPENROUTER_MODEL,
        "stream": True,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt},
        ],
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    }

    try:
        with requests.post(
            OPENROUTER_URL,
            headers=headers,
            json=payload,
            stream=True,
            timeout=180,
        ) as response:
            if response.status_code != 200:
                try:
                    error = response.json().get("error", {})
                    message = error.get("message") if isinstance(error, dict) else None
                except requests.exceptions.JSONDecodeError:
                    message = None
                raise RuntimeError(message or f"OpenRouter 오류 ({response.status_code})")

            response.encoding = "utf-8"
            for raw_line in response.iter_lines(decode_unicode=False):
                if not raw_line:
                    continue
                try:
                    line = (
                        raw_line.decode("utf-8-sig")
                        if isinstance(raw_line, bytes)
                        else raw_line
                    ).strip()
                except UnicodeDecodeError as error:
                    raise RuntimeError(
                        "OpenRouter 응답의 UTF-8 인코딩이 올바르지 않습니다."
                    ) from error
                if not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data in ("", "ping"):
                    continue
                if data == "[DONE]":
                    break
                try:
                    chunk = json.loads(data)
                except json.JSONDecodeError as error:
                    try:
                        start = min(
                            position
                            for position in (data.find("{"), data.find("["))
                            if position >= 0
                        )
                        chunk, _ = json.JSONDecoder().raw_decode(data[start:])
                    except (ValueError, TypeError):
                        preview = data[:120].replace("\n", "\\n")
                        raise RuntimeError(
                            f"OpenRouter 응답 형식이 올바르지 않습니다. "
                            f"수신 데이터: {preview}"
                        ) from error
                if chunk.get("error"):
                    error = chunk["error"]
                    message = error.get("message") if isinstance(error, dict) else str(error)
                    raise RuntimeError(message or "OpenRouter 오류")
                choices = chunk.get("choices", [])
                if choices:
                    content = choices[0].get("delta", {}).get("content")
                    if content:
                        yield content
    except requests.RequestException as error:
        raise RuntimeError("OpenRouter 서버에 연결하지 못했습니다.") from error


def initialize_state():
    defaults = {
        "active_student_id": "",
        "history": [],
        "profile_name": "",
        "profile_major": "",
        "profile_subject": "",
        "profile_keywords": "",
        "profile_concern": "",
        "pending_prompt": None,
    }
    for key, value in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = value


def clear_profile_fields():
    st.session_state.profile_name = ""
    st.session_state.profile_major = ""
    st.session_state.profile_subject = ""
    st.session_state.profile_keywords = ""
    st.session_state.profile_concern = ""


def apply_profile(profile):
    st.session_state.profile_name = profile.get("name", "")
    st.session_state.profile_major = profile.get("desired_major", "")
    st.session_state.profile_subject = profile.get("strong_subject", "")
    st.session_state.profile_keywords = profile.get("activity_keywords", "")
    st.session_state.profile_concern = profile.get("concern", "")


def lookup_student(student_id):
    if not STUDENT_ID_PATTERN.fullmatch(student_id):
        st.error("학번은 영문, 숫자, _, -만 사용해 64자 이내로 입력하세요.")
        return

    profile = load_profile(student_id)
    if profile is None:
        st.session_state.active_student_id = ""
        st.session_state.history = []
        clear_profile_fields()
        st.info("저장된 프로필이 없습니다. 정보를 입력해 새로 저장하세요.")
    else:
        st.session_state.active_student_id = student_id
        st.session_state.history = load_history(student_id)
        apply_profile(profile)
        st.success("프로필과 상담 기록을 불러왔습니다.")
    st.rerun()


def render_profile_panel(api_key):
    st.subheader("학생 상담 프로필")
    id_column, lookup_column = st.columns([4, 1])
    with id_column:
        student_id = st.text_input(
            "학번",
            key="student_id_input",
            max_chars=64,
            placeholder="예: 20260001",
        ).strip()
    with lookup_column:
        st.write("")
        lookup_clicked = st.button("조회", use_container_width=True)

    if lookup_clicked:
        lookup_student(student_id)

    with st.form("profile_form"):
        st.text_input("이름", key="profile_name", max_chars=50)
        st.text_input("희망 학과", key="profile_major")
        st.text_input("강점 과목", key="profile_subject")
        st.text_input("세특/동아리 키워드", key="profile_keywords")
        st.text_area("현재 고민", key="profile_concern", height=150)
        save_clicked = st.form_submit_button("프로필 파일 저장", use_container_width=True)

    if save_clicked:
        if not STUDENT_ID_PATTERN.fullmatch(student_id):
            st.error("학번은 영문, 숫자, _, -만 사용해 64자 이내로 입력하세요.")
        elif not st.session_state.profile_name.strip():
            st.error("이름을 입력하세요.")
        else:
            profile = {
                "student_id": student_id,
                "name": st.session_state.profile_name.strip(),
                "desired_major": st.session_state.profile_major.strip(),
                "strong_subject": st.session_state.profile_subject.strip(),
                "activity_keywords": st.session_state.profile_keywords.strip(),
                "concern": st.session_state.profile_concern.strip(),
            }
            save_profile(student_id, profile)
            st.session_state.active_student_id = student_id
            st.session_state.history = load_history(student_id)
            st.success("프로필을 저장했습니다.")
            st.rerun()

    if not api_key:
        st.warning("OPENROUTER_API_KEY가 설정되지 않았습니다.")


def render_chat_panel(api_key):
    st.subheader("진로 상담 채팅")
    active_student_id = st.session_state.active_student_id
    student_id = st.session_state.get("student_id_input", "").strip()

    if not active_student_id or active_student_id != student_id:
        st.info("학번을 조회하고 프로필을 저장한 뒤 상담을 시작하세요.")
        return

    profile = load_profile(active_student_id)
    if profile is None:
        st.error("프로필 파일을 찾을 수 없습니다.")
        return

    history_container = st.container(height=560, border=True)
    with history_container:
        for item in st.session_state.history:
            with st.chat_message("user"):
                st.write(item.get("question", ""))
            with st.chat_message("assistant"):
                st.write(item.get("answer", ""))

    quick_columns = st.columns(3)
    quick_prompts = [
        ("세특 추천", "내 프로필을 바탕으로 세특에 넣을 활동과 표현을 추천해 주세요."),
        ("면접 질문", "내 프로필을 바탕으로 면접에서 받을 수 있는 질문을 만들어 주세요."),
        ("독서 추천", "내 관심사와 희망 학과에 맞는 독서 추천을 해 주세요."),
    ]
    for column, (label, prompt) in zip(quick_columns, quick_prompts):
        if column.button(label, use_container_width=True):
            st.session_state.pending_prompt = prompt
            st.rerun()

    chat_prompt = st.chat_input("질문을 입력하세요.")
    prompt = chat_prompt or st.session_state.pending_prompt
    st.session_state.pending_prompt = None

    if not prompt:
        return
    if not api_key:
        st.error("OPENROUTER_API_KEY가 설정되지 않았습니다.")
        return

    with history_container:
        with st.chat_message("user"):
            st.write(prompt)
        with st.chat_message("assistant"):
            try:
                answer = st.write_stream(
                    stream_openrouter(prompt, profile, api_key)
                )
            except RuntimeError as error:
                st.error(str(error))
                return

    st.session_state.history.append(
        {
            "time": datetime.now().isoformat(timespec="seconds"),
            "question": prompt,
            "answer": answer,
        }
    )
    save_history(active_student_id, st.session_state.history)
    st.rerun()


def main():
    st.set_page_config(page_title="학생 상담 챗봇", page_icon="🎓", layout="wide")
    initialize_state()
    api_key = get_api_key()

    st.title("학생 상담 챗봇")
    st.caption(f"OpenRouter 무료모델 `{OPENROUTER_MODEL}`을 사용하는 상담 프로그램")

    profile_column, chat_column = st.columns([1, 2], gap="large")
    with profile_column:
        render_profile_panel(api_key)
    with chat_column:
        render_chat_panel(api_key)


if __name__ == "__main__":
    main()
