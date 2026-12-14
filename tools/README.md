# 도윤 영어앱 빌드 도구

`index.html` 한 파일짜리 앱에 단어 발음 MP3와 보스 이름 안내 음성을 붙이고, 고친 내용을 검사하는 스크립트입니다.
Node나 빌드 서버 없이 Python 3 + ffmpeg + 인터넷(edge-tts)만 있으면 됩니다.

## 커리큘럼 (v5.6)

- **시즌 1** STAGE 1~26 · 알파벳 A~Z · 130단어
- **시즌 2** STAGE 27~36 · 단모음 CVC 파닉스 · 50단어 (10단계 × 5단어)
  `-at / -an / -en / -in / -ip / -ot / -op / -ug / -ub / 모음 종합`
  각 단계는 `{ pattern:"at", sound:"at", vowel:"a", season:2, ... }` 형식이라 따라쓰기·단어카드가 패턴을 씁니다.

## 발음 MP3 다시 만들기

```bash
pip install edge-tts
python3 tools/extract_words.py     # index.html의 CURRICULUM에서 단어·패턴 추출 → tools/out/words.json, extras.json
python3 tools/gen_tts.py en-US-JennyNeural -10%   # 단어별 mp3 생성 → tools/out/per-word/
python3 tools/build_sprites.py     # 무음 다듬기·음량 맞춤·스프라이트 묶기 → audio/v6-words-0N.mp3
                                   # 구간 인덱스를 index.html의 WORD_AUDIO에 자동 반영
```

- `extract_words.py`는 단어 180개와, 앱에서 함께 읽는 문구(공룡 이름 4 + "Awesome" + 시즌 2 패턴 음가 10)를 뽑고,
  단어·이모지 중복이 있으면 바로 실패합니다(중복 0 유지용).
- `gen_tts.py`는 이미 받은 파일을 건너뛰므로 단어를 추가·교체한 뒤 다시 돌리면 새 단어만 받습니다.
- `build_sprites.py`는 26구간씩 8개 파일을 만듭니다. 파일 이름에 `v6-` 접두사를 붙여, 단어가 늘어 구간이 밀려도
  폰·브라우저의 옛 캐시와 섞이지 않게 했습니다(단어를 또 늘리면 `NAME_PREFIX`를 올리세요).
- `tools/out/`은 빌드 산출물이라 저장소에 올리지 않습니다(.gitignore).

## 보스 이름 안내 음성

```bash
python3 tools/build_boss_audio.py   # ko-KR-InJoonNeural → audio/boss-intro.mp3 (보스 3종 인트로)
                                    # 구간 인덱스를 index.html의 BOSS_INTRO_AUDIO에 자동 반영
```

보스 이름은 기기 TTS 대신 이 MP3 구간으로 재생합니다. 구간이 끝난 시각(`onended`)에서 **정확히 1초** 뒤에
1번 문제 음성이 나오고, 그때까지 선택지 입력은 잠겨 있습니다. 2~5번째 문제에서는 보스 이름을 다시 부르지 않습니다.

## 검사

```bash
# 390x844 헤드리스 크롬으로 실제 클릭 흐름을 돌리며 54개 항목을 확인
python3 tools/test_app.py
# 오디오 로딩 전 첫 단어를 눌렀을 때 + 화면 캡처(doyoon-check-screens/)
python3 tools/test_cold_start.py
```

`test_app.py`가 확인하는 것: 콘솔 에러 0 · 스프라이트 8개 디코딩 · 36단계 180단어 이모지/단어 중복 0 ·
시즌 2 전환과 따라쓰기(패턴)·단어카드 패턴 하이라이트·퀴즈·짝맞추기 · 보스 이름 음성 길이와 1초 간격(호출 시각 로그) ·
2번 문제부터 보스 이름 없음 · 퀴즈/따라쓰기 잠금 · 힌트 · 지도 · 학부모 리포트 · HUD 겹침 · 기록 초기화.

두 스크립트 모두 로컬 HTTP 서버를 스스로 띄우고 끝나면 내립니다.
브라우저는 playwright의 chromium을 쓰며, 리눅스에 공유 라이브러리(libnspr4 등)가 없으면
`LD_LIBRARY_PATH`로 받아 둔 라이브러리를 잡아 주거나 `playwright install-deps`를 실행해야 합니다.
