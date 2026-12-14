# 도윤 영어앱 빌드 도구

`index.html` 한 파일짜리 앱에 단어 발음 MP3를 붙이고, 고친 내용을 검사하는 스크립트입니다.
Node나 빌드 서버 없이 Python 3 + ffmpeg + 인터넷(edge-tts)만 있으면 됩니다.

## 발음 MP3 다시 만들기

```bash
pip install edge-tts
python3 tools/extract_words.py     # index.html의 CURRICULUM에서 130단어 추출 → tools/out/words.json
python3 tools/gen_tts.py en-US-JennyNeural -10%   # 단어별 mp3 생성 → tools/out/per-word/
python3 tools/build_sprites.py     # 무음 다듬기·음량 맞춤·스프라이트 묶기 → audio/words-0N.mp3
                                   # 구간 인덱스를 index.html의 WORD_AUDIO에 자동 반영
```

- `extract_words.py`는 커리큘럼 단어 130개와, 앱에서 함께 읽어 주는 문구(공룡 이름 4개 + "Awesome") 5개를 뽑습니다.
- `gen_tts.py`는 이미 받은 파일을 건너뛰므로 단어를 추가·교체한 뒤 다시 돌리면 새 단어만 받습니다.
- `build_sprites.py`는 26단어씩 5개 + 여분 1개, 총 6개 스프라이트 파일을 만듭니다.
  단어마다 앞 60ms·뒤 240ms 여백을 넣어 구간을 잘라도 단어가 잘리지 않습니다.
- `tools/out/`은 빌드 산출물이라 저장소에 올리지 않습니다(.gitignore).

## 검사

```bash
# 390x844 헤드리스 크롬으로 실제 클릭 흐름을 돌리며 28개 항목을 확인
python3 tools/test_app.py
# 오디오 로딩 전 첫 단어를 눌렀을 때 + 화면 캡처(doyoon-check-screens/)
python3 tools/test_cold_start.py
```

두 스크립트 모두 로컬 HTTP 서버를 스스로 띄우고 끝나면 내립니다.
브라우저는 playwright의 chromium을 쓰며, 리눅스에 공유 라이브러리(libnspr4 등)가 없으면
`playwright install-deps` 또는 해당 패키지를 설치해야 합니다.
