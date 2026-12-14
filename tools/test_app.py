import http.server, socketserver, threading, functools, json, os, sys, time

ROOT = '/workspace/doyoon-english-app'
PORT = 8765


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), handler)
    httpd.allow_reuse_address = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    httpd = serve()
    from playwright.sync_api import sync_playwright

    results = []

    def ok(name, cond, detail=''):
        results.append((bool(cond), name, detail))
        print(('PASS ' if cond else 'FAIL ') + name + ('  ' + str(detail) if detail else ''), flush=True)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True)
        page = ctx.new_page()

        console = []
        errors = []
        page.on('console', lambda m: console.append((m.type, m.text)))
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.on('dialog', lambda d: d.dismiss())

        page.add_init_script("""
          window.__starts = [];
          window.__tts = [];
          const P = AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start = function(when, offset, dur){
            window.__starts.push({offset: offset, dur: dur, rate: this.playbackRate.value});
            return P.apply(this, arguments);
          };
          const speak = window.speechSynthesis.speak.bind(window.speechSynthesis);
          window.speechSynthesis.speak = function(u){
            window.__tts.push(u.lang + ':' + u.text);
            if(window.__silentTts) return;      // 무음 기기 흉내: 콜백이 오지 않음
            return speak(u);
          };
        """)

        audio_resp = []
        page.on('response', lambda r: audio_resp.append((r.url, r.status)) if '/audio/' in r.url else None)

        page.goto('http://127.0.0.1:%d/' % PORT, wait_until='load')
        page.wait_for_timeout(2500)

        # ---------- A. 로딩 · 오디오 ----------
        ok('콘솔 에러 0건', len([c for c in console if c[0] == 'error']) == 0,
           [c for c in console if c[0] == 'error'][:2])
        ok('페이지 예외 0건', len(errors) == 0, errors[:2])
        a = page.evaluate('window.__doyoonTest.audio()')
        ok('스프라이트 6개 디코딩 완료', a['loaded'] == 6 and a['failed'] == 0, a)
        mp3 = [r for r in audio_resp if r[0].endswith('.mp3')]
        ok('mp3 응답 전부 200 (404 없음)', len(mp3) == 6 and all(s == 200 for _, s in mp3), mp3)

        emoji = page.evaluate("""() => {
          const src = document.documentElement.innerHTML;
          const m = src.match(/\\{word:"[^"]*",emoji:"[^"]*",meaning:"[^"]*"\\}/g) || [];
          const words = m.map(s => s.match(/word:"([^"]*)"/)[1]);
          const emojis = m.map(s => s.match(/emoji:"([^"]*)"/)[1]);
          const dup = e => e.filter((x,i)=>e.indexOf(x)!==i);
          return {count:m.length, wordDup:[...new Set(dup(words))], emojiDup:[...new Set(dup(emojis))]};
        }""")
        ok('단어 130개', emoji['count'] == 130, emoji['count'])
        ok('이모지 중복 0', len(emoji['emojiDup']) == 0, emoji['emojiDup'])
        ok('단어 중복 0', len(emoji['wordDup']) == 0, emoji['wordDup'])

        # 무음 기기 흉내(TTS 콜백 없음)에서도 단어가 MP3로 재생되는지
        page.evaluate('window.__silentTts = true')
        page.evaluate('window.__doyoonTest.go("cards")')
        page.wait_for_timeout(400)
        page.evaluate('window.__starts = []; window.__tts = [];')
        page.click('#cardEmoji')
        page.wait_for_timeout(600)
        st = page.evaluate('window.__starts')
        tts = page.evaluate('window.__tts')
        ok('단어카드: MP3 구간 재생(초당 오프셋·길이)', len(st) >= 1 and st[0]['offset'] > 0 and st[0]['dur'] > 0.3, st)
        ok('단어카드: 영어 TTS로 새지 않음', not [t for t in tts if t.startswith('en-US')], tts)
        page.evaluate('window.__starts = [];')
        page.click('#btnSpeakSlow')
        page.wait_for_timeout(500)
        st2 = page.evaluate('window.__starts')
        ok('천천히 버튼: playbackRate 0.72', len(st2) == 1 and abs(st2[0]['rate'] - 0.72) < 0.01, st2)

        # ---------- B. 따라쓰기 연타 ----------
        page.evaluate('window.__doyoonTest.go("trace")')
        page.wait_for_timeout(300)
        page.evaluate("""() => {
          window.__gid = 0;
          const g = CanvasRenderingContext2D.prototype.getImageData;
          CanvasRenderingContext2D.prototype.getImageData = function(){ window.__gid++; return g.apply(this, arguments); };
        }""")
        locked_now = page.evaluate("""() => {
          const b = document.getElementById('traceCheckBtn');
          b.click(); b.click();
          return window.__doyoonTest.flags().traceLocked;
        }""")
        page.wait_for_timeout(120)
        gid = page.evaluate('window.__gid')
        ok('연타 시 검사 1회만 실행', gid == 1, 'getImageData=%d' % gid)
        ok('검사 중 버튼 잠금(동기 확인)', locked_now is True, locked_now)
        page.wait_for_timeout(3000)
        flags = page.evaluate('window.__doyoonTest.flags()')
        disabled = page.evaluate("document.getElementById('traceCheckBtn').disabled")
        ok('피드백 후 잠금 해제', flags['traceLocked'] is False and disabled is False, flags)
        page.evaluate("document.getElementById('traceCheckBtn').click()")
        page.wait_for_timeout(120)
        ok('해제 뒤 다시 검사 가능', page.evaluate('window.__gid') == 2, page.evaluate('window.__gid'))
        page.wait_for_timeout(3000)

        # 실제 따라쓰기 5회 (글자 위를 오가며)
        def trace_once():
            box = page.locator('#traceCanvas').bounding_box()
            w, h = box['width'], box['height']
            page.mouse.move(box['x'] + w * 0.16, box['y'] + h * 0.5)
            page.mouse.down()
            for i, x in enumerate([0.18, 0.30, 0.42, 0.54, 0.66, 0.78]):
                page.mouse.move(box['x'] + w * x, box['y'] + h * (0.18 if i % 2 == 0 else 0.82), steps=8)
            page.mouse.up()

        rounds = []
        for attempt in range(10):
            trace_once()
            page.click('#traceCheckBtn')
            page.wait_for_timeout(400)
            rounds.append(page.inner_text('#traceFeedback'))
            page.wait_for_timeout(2600)
            if '완벽' in rounds[-1] or '단어 배우러' in rounds[-1]:
                break
        passed_rounds = len([r for r in rounds if '참 잘 썼어요' in r or '완벽' in r])
        ok('따라쓰기 검사 통과(수동 추적)', passed_rounds >= 1, rounds[-1][:80])

        # ---------- C. 퀴즈 잠금(원래 버그) ----------
        page.evaluate('window.__doyoonTest.state.dailyBossUnlocked = true')
        page.evaluate('window.__doyoonTest.go("quiz")')
        page.wait_for_timeout(400)
        page.evaluate("document.querySelectorAll('#quizGrid .choice-card')[0].click()")
        page.wait_for_timeout(120)
        page.evaluate('window.__doyoonTest.go("home")')      # 음성 안내 도중 이탈
        page.wait_for_timeout(300)
        page.evaluate('window.__doyoonTest.go("quiz")')
        page.wait_for_timeout(400)
        f = page.evaluate('window.__doyoonTest.flags()')
        ok('퀴즈 재진입 시 잠금 초기화', f['quizLocked'] is False, f)

        # 재진입 후 실제로 풀리는지: 같은 문제의 카드 4장을 차례로 눌러 단계가 진행되는지 확인
        step0 = page.inner_text('#quizStepText')
        advanced = False
        for k in range(4):
            page.evaluate("document.querySelectorAll('#quizGrid .choice-card')[%d].click()" % k)
            page.wait_for_timeout(2700)
            if page.inner_text('#quizStepText') != step0:
                advanced = True
                break
        ok('재진입 뒤 카드가 반응해 다음 문제로 진행', advanced,
           '%s -> %s' % (step0, page.inner_text('#quizStepText')))

        # ---------- D. 2회·3회 오답 철자 힌트 ----------
        page.evaluate('window.__doyoonTest.go("quiz")')
        page.wait_for_timeout(400)
        streak = 0
        seen = {}
        for k in range(10):
            page.evaluate("document.querySelectorAll('#quizGrid .choice-card')[0].click()")
            page.wait_for_timeout(320)
            cls = page.evaluate("[...document.querySelectorAll('#quizGrid .choice-card')].map(c=>c.className).join('|')")
            page.wait_for_timeout(2600)
            streak = streak + 1 if 'wrong' in cls else 0
            seen[streak] = page.evaluate("({show:document.getElementById('quizHint').style.display, text:document.getElementById('quizHint').textContent, wrong:window.__doyoonTest.flags().quizWrong})")
            if streak >= 3:
                break
        ok('2회 오답 뒤 첫 글자 힌트', seen.get(2, {}).get('show') == 'block' and '_' in seen.get(2, {}).get('text', ''), seen)
        ok('3회 오답 뒤 철자 전체 힌트', seen.get(3, {}).get('show') == 'block' and '_' not in seen.get(3, {}).get('text', ''), seen)

        # ---------- E. 지도 노드 거짓 클리어 ----------
        page.evaluate('window.__doyoonTest.state.completedDays = 0; window.__doyoonTest.state.dayIndex = 0; window.__doyoonTest.go("home")')
        page.wait_for_timeout(300)
        page.click('#islandGrid .stage-node:nth-child(4)')
        page.wait_for_timeout(300)
        info = page.evaluate("""() => {
          const nodes = [...document.querySelectorAll('#islandGrid .stage-node')];
          return {cleared: nodes.map((n,i)=>n.classList.contains('cleared')?i:null).filter(x=>x!==null),
                  current: nodes.map((n,i)=>n.classList.contains('current')?i:null).filter(x=>x!==null),
                  progress: document.getElementById('mapProgressText').textContent};
        }""")
        ok('미완료 앞 단계가 클리어로 안 바뀜', info['cleared'] == [] and info['current'] == [3], info)
        # 완료한 단계는 클리어로
        page.evaluate('window.__doyoonTest.state.completedDays = 3; window.__doyoonTest.state.dayIndex = 4; window.__doyoonTest.go("home")')
        page.wait_for_timeout(300)
        info2 = page.evaluate("[...document.querySelectorAll('#islandGrid .stage-node')].map((n,i)=>n.classList.contains('cleared')?i:null).filter(x=>x!==null)")
        ok('실제 완료 단계만 클리어 표시', info2 == [0, 1, 2], info2)

        # ---------- F. 보스전 오답 힌트 ----------
        page.evaluate('window.__doyoonTest.state.dailyBossUnlocked = true')
        page.evaluate('window.__doyoonTest.go("boss")')
        page.wait_for_timeout(600)
        boss_hints = []
        for k in range(6):
            if page.evaluate('window.__doyoonTest.flags().bossInputLocked'):
                page.wait_for_timeout(1500)
            if not page.evaluate("document.getElementById('screen-boss').classList.contains('active')"):
                break
            page.evaluate("document.querySelectorAll('#bossQuizGrid .choice-card')[0].click()")
            page.wait_for_timeout(300)
            kind = page.evaluate("[...document.querySelectorAll('#bossQuizGrid .choice-card')].map(c=>c.className).join('|')")
            page.wait_for_timeout(2600)
            hint = page.evaluate("({show:document.getElementById('bossHint').style.display, text:document.getElementById('bossHint').textContent, wrong:window.__doyoonTest.flags().bossWrong})")
            boss_hints.append(hint)
            if hint['show'] == 'block':
                break
        ok('보스전 2회 오답 뒤 철자 힌트', any(h['show'] == 'block' for h in boss_hints), boss_hints)

        # ---------- G. 레이아웃 ----------
        page.evaluate('window.__doyoonTest.go("home")')
        page.wait_for_timeout(300)
        box = page.evaluate("""() => {
          const hud = document.querySelector('.bottom-left-hud').getBoundingClientRect();
          const nav = document.querySelector('nav').getBoundingClientRect();
          return {hudBottom: Math.round(hud.bottom), navTop: Math.round(nav.top), gap: Math.round(nav.top - hud.bottom)};
        }""")
        ok('390x844 HUD·내비 겹침 없음', box['gap'] >= 0, box)

        # ---------- H. 짝맞추기 ----------
        page.evaluate('window.__doyoonTest.go("memory")')
        page.wait_for_timeout(400)
        tiles = page.evaluate("document.querySelectorAll('#memoryGrid .flip-tile').length")
        page.evaluate("""() => {
          const tiles=[...document.querySelectorAll('#memoryGrid .flip-tile')];
          const map={};
          tiles.forEach(t=>{ (map[t.dataset.id]=map[t.dataset.id]||[]).push(t); });
          const pair=Object.values(map).find(v=>v.length===2);
          pair[0].click(); pair[1].click();
        }""")
        page.wait_for_timeout(600)
        matched = page.evaluate("document.querySelectorAll('#memoryGrid .flip-tile.matched').length")
        ok('짝맞추기 8장·매칭 동작', tiles == 8 and matched == 2, 'tiles=%d matched=%d' % (tiles, matched))

        # ---------- I. 따라 말하기(음성인식 미지원 안내) ----------
        page.evaluate('window.__doyoonTest.go("cards")')
        page.wait_for_timeout(300)
        page.evaluate("window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined;")
        page.click('#micBtn')
        page.wait_for_timeout(200)
        mic = page.inner_text('#micFeedback')
        ok('음성인식 미지원 시 거짓 칭찬 없음', '잘 들렸' not in mic and '지원하지 않' in mic, mic[:100])

        # ---------- J. 학부모 게이트 ----------
        page.evaluate('window.__doyoonTest.go("home")')
        page.click('#btnOpenParent')
        page.wait_for_timeout(300)
        q = page.inner_text('#gateQuestionText')
        ok('학부모 게이트 표시', '×' in q, q)

        ok('마지막까지 콘솔 에러 0건', len([c for c in console if c[0] == 'error']) == 0,
           [c for c in console if c[0] == 'error'][:3])
        ok('페이지 예외 0건(최종)', len(errors) == 0, errors[:3])

        print('\n--- console warnings ---')
        for t, m in console:
            if t != 'error':
                print(t, m[:160])
        browser.close()
    httpd.shutdown()

    fails = [r for r in results if not r[0]]
    print('\nSUMMARY: %d pass / %d fail' % (len(results) - len(fails), len(fails)))
    for r in fails:
        print('FAILED:', r[1], r[2])


if __name__ == '__main__':
    main()
