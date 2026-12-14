"""Cold-start (오디오 로딩 전 첫 단어) 및 화면 캡처."""
import http.server, socketserver, threading, functools, time, os
ROOT = '/workspace/doyoon-english-app'
PORT = 8766
SHOTS = '/workspace/doyoon-check-screens'


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), handler)
    httpd.allow_reuse_address = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    httpd = serve()
    os.makedirs(SHOTS, exist_ok=True)
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)

        # --- 콜드 스타트: 오디오 응답을 2초 늦춰 첫 단어가 기다렸다 재생되는지 ---
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda d: d.dismiss())
        page.add_init_script("""
          window.__starts=[]; window.__tts=[];
          const P = AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start = function(w,o,d){ window.__starts.push({offset:o,dur:d}); return P.apply(this, arguments); };
          const sp = window.speechSynthesis.speak.bind(window.speechSynthesis);
          window.speechSynthesis.speak = function(u){ window.__tts.push(u.lang+':'+u.text); if(window.__silent) return; return sp(u); };
        """)
        def slow(route):
            time.sleep(1.6)
            route.continue_()
        page.route('**/audio/*.mp3', slow)
        page.goto('http://127.0.0.1:%d/' % PORT, wait_until='domcontentloaded')
        page.evaluate('window.__silent = true')
        page.evaluate('window.__doyoonTest.go("cards")')
        page.wait_for_timeout(150)
        page.evaluate('window.__starts=[]; window.__tts=[];')
        page.click('#cardEmoji')
        page.wait_for_timeout(3200)
        st = page.evaluate('window.__starts')
        tts = page.evaluate('window.__tts')
        print('COLD START starts:', st, 'tts:', tts)
        print('RESULT cold start ok:', bool(st) and st[0]['offset'] > 0 and not [t for t in tts if t.startswith('en-US')], 'errors:', errors)

        # --- 화면 캡처 ---
        page2 = ctx.new_page()
        page2.on('dialog', lambda d: d.dismiss())
        page2.goto('http://127.0.0.1:%d/' % PORT, wait_until='load')
        page2.wait_for_timeout(1800)
        page2.screenshot(path=SHOTS + '/app-home-390.png')
        page2.evaluate('window.__doyoonTest.state.completedDays=3; window.__doyoonTest.state.dayIndex=4; window.__doyoonTest.go("home")')
        page2.wait_for_timeout(400)
        page2.screenshot(path=SHOTS + '/app-map-390.png')
        page2.evaluate('window.__doyoonTest.go("cards")')
        page2.wait_for_timeout(600)
        page2.screenshot(path=SHOTS + '/app-cards-390.png')
        page2.evaluate('window.__doyoonTest.go("quiz")')
        page2.wait_for_timeout(600)
        page2.screenshot(path=SHOTS + '/app-quiz-390.png')
        # 힌트 표시 상태
        for k in range(2):
            page2.evaluate("document.querySelectorAll('#quizGrid .choice-card')[0].click()")
            page2.wait_for_timeout(2600)
        page2.screenshot(path=SHOTS + '/app-quiz-hint-390.png')
        page2.evaluate('window.__doyoonTest.state.dailyBossUnlocked=true; window.__doyoonTest.go("boss")')
        page2.wait_for_timeout(800)
        page2.screenshot(path=SHOTS + '/app-boss-390.png')
        for k in range(2):
            page2.evaluate("document.querySelectorAll('#bossQuizGrid .choice-card')[0].click()")
            page2.wait_for_timeout(2600)
        page2.screenshot(path=SHOTS + '/app-boss-hint-390.png')
        # 공룡 공원
        page2.evaluate('window.__doyoonTest.go("home")')
        page2.click('#nav-stickers')
        page2.wait_for_timeout(600)
        page2.screenshot(path=SHOTS + '/app-park-390.png')
        print('screens saved')
        b.close()
    httpd.shutdown()


main()
