# 학생 상담 챗봇

Streamlit과 OpenRouter 무료모델(`openrouter/free`)을 사용하는 학생 상담 챗봇입니다.

## 로컬 실행

```powershell
python -m pip install -r requirements.txt
$env:OPENROUTER_API_KEY = "your-openrouter-api-key"
streamlit run app.py
```

또는 `.streamlit/secrets.toml`에 다음 내용을 입력할 수 있습니다.

```toml
OPENROUTER_API_KEY = "your-openrouter-api-key"
```

## Streamlit Community Cloud 배포

1. 이 저장소를 GitHub에 푸시합니다.
2. Streamlit Community Cloud에서 저장소와 브랜치, 메인 파일 `app.py`를 선택합니다.
3. Advanced settings의 Secrets에 다음 값을 추가합니다.

```toml
OPENROUTER_API_KEY = "your-openrouter-api-key"
```

4. 앱을 배포합니다.

## 데이터 저장

학번별 프로필은 `student_profile_<학번>.json`, 상담 기록은 `counsel_history_<학번>.json`으로 저장됩니다.
Streamlit Community Cloud의 로컬 파일은 앱 재시작이나 재배포 시 초기화될 수 있으므로 장기 보관이 필요하면 외부 데이터베이스를 연결해야 합니다.
