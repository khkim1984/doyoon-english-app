# 도윤 영어앱 빌드 도구

`index.html` 한 파일짜리 파닉스 앱에 단어 발음 MP3를 붙이고, 고친 내용을 검사하는 스크립트입니다.
Node나 빌드 서버 없이 Python 3 + ffmpeg + 인터넷(edge-tts)만 있으면 됩니다.

## 커리큘럼 (v6.0 · 스마트파닉스 3rd 1~5권)

| 권 | 내용 | 단계 | 단어 |
|---|---|---|---|
| 1권 | 알파벳 음가 A~Z (Single Letters) | 1~26 | 130 |
| 2권 | 단모음 CVC (Short Vowels) `-at · -an · -en · -in · -ip · -ot · -op · -ug · -ub · 종합` | 27~36 | 50 |
| 3권 | 장모음 Magic-e (Long Vowels) `-ake · -ame · -ine · -ide · -ose · -one · -ube · 종합` | 37~44 | 40 |
| 4권 | 이중자음·겹자음 (Double Letters) `bl · br · gl · dr · sm · ng · ch · th` | 45~52 | 40 |
| 5권 | 이중모음 (Vowel Teams) `ea · oa · ai · oi · ou · er · ar · oo` | 53~60 | 40 |

- 단계마다 5단어, 각 단계는 `{ book:3, mark:"ake", hl:"ake", title:"…", words:[…] }` 형식입니다.
  `mark`는 지도·따라쓰기에, `hl`은 단어카드에서 빨갛게 표시할 부분에 씁니다.
- 1권은 블로그의 8유닛을 글자 하나씩(26단계)로 더 잘게 나눴고, 나머지 권은 교재 유닛 흐름을 그대로 따릅니다.
  2~5권은 유닛 안의 대표 패턴을 한 단계로 묶어 10일 분량을 8~10단계로 줄였습니다.
- 아이 나이에 맞춰 3~5권 단어는 짧고 그림이 분명한 것으로 골랐고, 300단어·300개 이모지가 서로 겹치지 않습니다.

## 발음 MP3 다시 만들기

```bash
pip install edge-tts
python3 tools/extract_words.py     # index.html의 CURRICULUM에서 단어·패턴 추출 → tools/out/words.json, extras.json
python3 tools/gen_tts.py en-US-JennyNeural -10%   # 단어별 mp3 생성 → tools/out/per-word/
python3 tools/build_sprites.py     # 무음 다듬기·음량 맞춤·스프라이트 묶기 → audio/v7-words-0N.mp3
                                   # 구간 인덱스를 index.html의 WORD_AUDIO에 자동 반영
```

- `extract_words.py`는 단어 300개와, 앱에서 함께 읽는 문구(공룡 이름 4 + "Awesome" + 2권 패턴 음가 10)를 뽑고,
  단어·이모지 중복이 있으면 바로 실패합니다(중복 0 유지용).
- `gen_tts.py`는 이미 받은 파일을 건너뛰므로 단어를 추가·교체한 뒤 다시 돌리면 새 단어만 받습니다.
- `build_sprites.py`는 26구간씩 13개 파일을 만듭니다. 파일 이름에 `v7-` 접두사를 붙여, 단어가 늘어 구간이 밀려도
  폰·브라우저의 옛 캐시와 섞이지 않게 했습니다(단어를 또 늘리면 `NAME_PREFIX`를 올리고 `sw.js`의 CORE 목록과
  `CACHE_VERSION`도 함께 고치세요).
- `tools/out/`은 빌드 산출물이라 저장소에 올리지 않습니다(.gitignore).

## 보스 이름 안내 음성

```bash
python3 tools/build_boss_audio.py   # ko-KR-InJoonNeural → audio/boss-intro.mp3 (보스 3종 인트로)
                                    # 구간 인덱스를 index.html의 BOSS_INTRO_AUDIO에 자동 반영
```

보스 이름은 기기 TTS 대신 이 MP3 구간으로 재생합니다. 구간이 끝난 시각(`onended`)에서 **정확히 1초** 뒤에
1번 문제 음성이 나오고, 그때까지 선택지 입력은 잠겨 있습니다. 2~5번째 문제에서는 보스 이름을 다시 부르지 않습니다.

## 오프라인 (PWA)

- `manifest.json`: 홈 화면에 추가했을 때 전체 화면으로 열리고, `icons/icon-192.png`·`icon-512.png`를 씁니다.
- `sw.js`: 첫 방문 때 `index.html`·아이콘·오디오 13개를 캐시하고, 인터넷이 없으면 저장한 화면과 발음을 씁니다.
  화면은 새 버전을 먼저 확인(network-first)하고, 오디오는 저장본을 먼저 씁니다(cache-first).
- GitHub Pages처럼 하위 경로(`/doyoon-english-app/`)에 올라가도 되도록 모든 경로가 `./` 기준입니다.
- 학부모 모드 리포트의 "오프라인 저장" 줄에서 준비 상태를 확인할 수 있습니다.

## 검사

```bash
# 390x844 헤드리스 크롬으로 실제 클릭 흐름을 돌리며 67개 항목을 확인
python3 tools/test_app.py
# 오디오 로딩 전 첫 단어를 눌렀을 때 + 화면 캡처(doyoon-check-screens/)
python3 tools/test_cold_start.py
# 피클 미니앱(안드로이드 웹뷰) 흉내: 오디오 fetch를 막아도 <audio> 폴백으로 소리가 나는지
python3 tools/test_audio_fallback.py
```

`test_app.py`가 확인하는 것: 콘솔 에러 0 · 스프라이트 13개 디코딩 · 300단어 전부 MP3 있음 · 60단계 300단어
이모지/단어 중복 0 · 권별 26·10·8·8·8 · 2권→3권 전환 · 3·5권 따라쓰기와 패턴 하이라이트 · 단어카드/퀴즈/짝맞추기 ·
보스 이름 음성 길이와 1초 간격(호출 시각 로그) · 2번 문제부터 보스 이름 없음 · 퀴즈/따라쓰기 잠금 · 힌트 ·
권별 지도와 거짓 클리어 없음 · 공룡 공원(배치·부화) · 학부모 리포트 · 360/390/430px 레이아웃 ·
서비스 워커 캐시 후 **오프라인 재접속과 재생**.

`test_app.py`는 로컬 HTTP 서버를 스스로 띄우고 끝나면 내립니다. 브라우저는 playwright의 chromium을 쓰며,
리눅스에 공유 라이브러리(libnspr4 등)가 없으면 `LD_LIBRARY_PATH`로 받아 둔 라이브러리를 잡아 주거나
`playwright install-deps`를 실행해야 합니다.

`test_audio_fallback.py`는 `fetch('audio/…mp3')`만 끊고(미디어 엘리먼트 요청은 통과) 미니앱 웹뷰를 흉내 냅니다.
단어카드 듣기·천천히(0.72배)·연속 재생·보스 인트로가 `<audio>` 구간 재생으로 이어지고, 그마저 안 되면
기기 TTS로 넘어가는지까지 30개 항목을 확인합니다.
