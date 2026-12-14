"""피클 미니앱 웹뷰 흉내 검사: 오디오 fetch()를 막아도 <audio> 폴백으로 소리가 나는지.

    python3 tools/test_audio_fallback.py

미니앱(안드로이드 웹뷰)에서는 `fetch('audio/....mp3')`가 막혀 Web Audio 경로가 통째로 실패한다.
그래서 이 검사는 fetch/xhr로 나가는 /audio/ 요청만 끊고(미디어 엘리먼트 요청은 그대로 통과),
① 단어카드 '듣기' · '천천히'가 <audio> 구간으로 재생되는지
② 보스 인트로가 <audio>로 끝까지 재생되고 끝난 뒤 정확히 1초 뒤 첫 문제 음성으로 넘어가는지
③ 영어 TTS로 새지 않는지
④ 화면을 떠날 때 엘리먼트가 멈추는지
를 실제 클릭으로 확인한다.
"""
import http.server, socketserver, threading, functools, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8790


class Server(socketserver.TCPServer):
    allow_reuse_address = True


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = Server(('127.0.0.1', PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


INIT = """
  window.__created = [];    // new Audio(url)로 만든 주소
  window.__media = [];      // 미디어 엘리먼트 이벤트
  window.__tts = [];        // speechSynthesis.speak 호출
  window.__mediaResp = [];  // /audio/ 응답 상태

  const OrigAudio = window.Audio;
  window.__els = [];
  window.Audio = function(src){
    const a = new OrigAudio(src);
    window.__created.push(String(src));
    window.__els.push(a);
    a.addEventListener('play', function(){
      window.__media.push({ev:'play', src:a.currentSrc||a.src, at:Math.round(a.currentTime*1000),
                           rate:a.playbackRate, when:Math.round(performance.now())});
    });
    a.addEventListener('playing', function(){
      window.__media.push({ev:'playing', src:a.currentSrc||a.src, at:Math.round(a.currentTime*1000)});
    });
    a.addEventListener('ended', function(){ window.__media.push({ev:'ended', src:a.currentSrc||a.src}); });
    a.addEventListener('error', function(){ window.__media.push({ev:'error', src:a.currentSrc||a.src}); });
    return a;
  };
  window.Audio.prototype = OrigAudio.prototype;

  const speak = window.speechSynthesis.speak.bind(window.speechSynthesis);
  window.speechSynthesis.speak = function(u){ window.__tts.push(u.lang + ':' + u.text); return speak(u); };
"""


def main():
    httpd = serve()
    from playwright.sync_api import sync_playwright

    results = []

    def ok(name, cond, detail=''):
        results.append((bool(cond), name, detail))
        print(('PASS ' if cond else 'FAIL ') + name + ('  ' + str(detail) if detail else ''), flush=True)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        # 미니앱처럼 서비스 워커 없는 상태로 본다(캐시가 fetch 실패를 가리지 않도록)
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True, service_workers='block')
        page = ctx.new_page()

        console, errors, blocked = [], [], []
        page.on('console', lambda m: console.append((m.type, m.text)))
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.on('dialog', lambda d: d.dismiss())
        page.on('response', lambda r: page.evaluate(
            '([u,s]) => window.__mediaResp.push([u,s])', [r.url, r.status])
            if '/audio/' in r.url else None)

        def route(r):
            req = r.request
            # 미니앱 웹뷰: fetch/XHR는 막히고, <audio>/<img> 같은 리소스 요청은 그대로 간다
            if '/audio/' in req.url and req.resource_type in ('fetch', 'xhr'):
                blocked.append(req.url)
                r.abort()
            else:
                r.continue_()

        page.route('**/*', route)
        page.add_init_script(INIT)

        page.goto('http://127.0.0.1:%d/' % PORT, wait_until='load')
        page.wait_for_timeout(3000)

        ok('콘솔 에러 0건(막은 fetch 제외)',
           len([c for c in console if c[0] == 'error' and 'Failed to load resource' not in c[1]]) == 0,
           [c for c in console if c[0] == 'error' and 'Failed to load resource' not in c[1]][:2])
        ok('페이지 예외 0건', len(errors) == 0, errors[:2])
        ok('오디오 fetch 13회 차단(웹뷰 흉내)', len(blocked) >= 13, len(blocked))
        a = page.evaluate('window.__doyoonTest.audio()')
        ok('Web Audio 경로는 실패 상태', a['loaded'] == 0 and a['failed'] == 13, a)
        ok('아직 <audio> 엘리먼트 없음', a['els'] == 0, a)

        # ---------- 1. 단어카드 '듣기' ----------
        page.evaluate('window.__doyoonTest.go("cards")')
        page.wait_for_timeout(400)
        word = page.evaluate('document.getElementById("cardWord").textContent.trim()')
        page.evaluate('window.__doyoonTest.elLogReset(); window.__media=[]; window.__tts=[];')
        page.click('#cardEmoji')
        page.wait_for_timeout(1600)
        el = page.evaluate('window.__doyoonTest.el()')
        plays = [e for e in el['log'] if e['ev'] == 'play']
        ends = [e for e in el['log'] if e['ev'] == 'end']
        media_play = [e for e in page.evaluate('window.__media') if e['ev'] in ('play', 'playing')]
        ok('단어카드: <audio>로 재생 시작', len(plays) >= 1, (word, plays))
        ok('단어카드: 미디어 엘리먼트가 실제로 재생', len(media_play) >= 1, media_play[:2])
        ok('단어카드: 스프라이트 구간으로 이동해 재생(첫 단어 60ms)',
           len(plays) >= 1 and 0 <= plays[0]['at'] <= 300, plays[:1])
        ok('단어카드: 재생 속도 1.0', len(plays) >= 1 and abs(plays[0]['rate'] - 1.0) < 0.01, plays[:1])
        ok('단어카드: 구간이 끝나면 정지', len(ends) >= 1 and el['playing'] is False, (ends[:1], el['playing']))
        ok('단어카드: 영어 TTS로 새지 않음', not [t for t in page.evaluate('window.__tts') if t.startswith('en-US')],
           page.evaluate('window.__tts'))

        # ---------- 2. '천천히' ----------
        page.evaluate('window.__doyoonTest.elLogReset(); window.__media=[];')
        page.click('#btnSpeakSlow')
        page.wait_for_timeout(1800)
        el2 = page.evaluate('window.__doyoonTest.el()')
        plays2 = [e for e in el2['log'] if e['ev'] == 'play']
        ok('천천히: <audio> 재생 속도 0.72', len(plays2) >= 1 and abs(plays2[0]['rate'] - 0.72) < 0.01, plays2[:1])
        ok('천천히: 미디어 재생 속도도 0.72',
           any(abs(m.get('rate', 0) - 0.72) < 0.01 for m in page.evaluate('window.__media') if m['ev'] == 'play'),
           [m for m in page.evaluate('window.__media') if m['ev'] == 'play'])
        ok('천천히: 끝나면 정지', len([e for e in el2['log'] if e['ev'] == 'end']) >= 1 and el2['playing'] is False,
           el2['playing'])

        # ---------- 3. 따로 재생하면 앞 소리는 멈춘다(파일이 다른 두 단어) ----------
        page.evaluate('window.__doyoonTest.elLogReset()')
        page.evaluate('window.__doyoonTest.speak("apple", 1.0)')
        page.wait_for_timeout(300)
        page.evaluate('window.__doyoonTest.speak("fox", 1.0)')
        page.wait_for_timeout(400)
        els = page.evaluate('window.__doyoonTest.el()')
        act = [e for e in els['log'] if e['ev'] == 'play']
        created = page.evaluate('window.__created')
        ok('연속 재생: 두 단어가 각각 <audio>로 재생',
           len(act) >= 2 and any('v7-words-01' in c for c in created) and any('v7-words-02' in c for c in created),
           (created, [e['src'] for e in act]))
        first_paused = page.evaluate("""() => {
          const a = window.__els.filter(x => (x.currentSrc||x.src).indexOf('v7-words-01') !== -1)[0];
          return a ? a.paused : null;
        }""")
        ok('연속 재생: 앞 단어 엘리먼트는 멈춤', first_paused is True, first_paused)
        ok('연속 재생: 지금은 한 엘리먼트만 재생', els['playing'] is True, els['playing'])
        page.evaluate('window.__doyoonTest.go("home")')
        page.wait_for_timeout(300)
        ok('화면을 떠나면 엘리먼트 정지', page.evaluate('window.__doyoonTest.el()')['playing'] is False,
           page.evaluate('window.__doyoonTest.el()'))

        # ---------- 4. 보스 인트로 ----------
        page.evaluate("""() => {
          const st = window.__doyoonTest.state;
          st.dailyBossUnlocked = true; st.dayIndex = 0; st.bossKills = 0;
          if(!st.parkDinos || st.parkDinos.length < 3) st.parkDinos = [{typeId:'trex',x:22,y:40},{typeId:'tricer',x:62,y:38},{typeId:'dragon',x:40,y:20}];
          window.__doyoonTest.bossLogReset();
          window.__doyoonTest.elLogReset();
          window.__media = []; window.__tts = [];
          window.__doyoonTest.go('boss');
        }""")
        page.wait_for_timeout(300)
        ok('보스 인트로 동안 선택지 입력 잠금',
           page.evaluate('window.__doyoonTest.flags().bossInputLocked') is True,
           page.evaluate('window.__doyoonTest.flags()'))
        for _ in range(40):
            log = page.evaluate('window.__doyoonTest.boss().log')
            if any(e['kind'] == 'question' for e in log):
                break
            page.wait_for_timeout(200)
        boss = page.evaluate('window.__doyoonTest.boss()')
        log = boss['log']
        seglen = boss['seg'][1] if boss['seg'] else 0
        intro_start = [e for e in log if e['kind'] == 'introStart']
        intro_end = [e for e in log if e['kind'] == 'introEnd']
        qs = [e for e in log if e['kind'] == 'question']
        ok('보스 이름: <audio> 폴백으로 1회 재생', len(intro_start) == 1 and len(intro_end) == 1, log)
        dur = (intro_end[0]['t'] - intro_start[0]['t']) if intro_start and intro_end else 0
        ok('보스 이름: 구간 길이만큼 재생 후 onDone', abs(dur - seglen) <= 300,
           '재생 %dms / 구간 %dms' % (dur, seglen))
        gap = (qs[0]['t'] - intro_end[0]['t']) if qs and intro_end else -1
        ok('보스 이름 끝난 뒤 약 1초 후 1번 문제 음성', 950 <= gap <= 1600, '간격 %dms' % gap)
        media = page.evaluate('window.__media')
        boss_el = [m for m in media if m['ev'] == 'play' and 'boss-intro' in (m.get('src') or '')]
        ok('보스 이름: boss-intro.mp3 구간(30ms)부터 재생', len(boss_el) == 1 and boss_el[0]['at'] <= 120,
           boss_el[:1])
        ok('보스 인트로가 영어 TTS로 새지 않음',
           not [t for t in page.evaluate('window.__tts') if t.startswith('en-US')],
           page.evaluate('window.__tts'))
        ok('보스 인트로가 한국어 TTS로 새지 않음(MP3 폴백 사용)',
           not [t for t in page.evaluate('window.__tts') if t.startswith('ko-KR')],
           page.evaluate('window.__tts'))
        ok('문제 음성 시작 시점에 입력 열림',
           page.evaluate('window.__doyoonTest.flags().bossInputLocked') is False)
        q_el = [e for e in page.evaluate('window.__doyoonTest.el()')['log'] if e['ev'] == 'play']
        ok('문제 단어도 <audio>로 재생', len(q_el) >= 1, [e['src'] for e in q_el])

        ok('마지막까지 콘솔 에러 0건(막은 fetch 제외)',
           len([c for c in console if c[0] == 'error' and 'Failed to load resource' not in c[1]]) == 0,
           [c for c in console if c[0] == 'error' and 'Failed to load resource' not in c[1]][:2])
        ok('마지막까지 페이지 예외 0건', len(errors) == 0, errors[:2])

        # ---------- 5. MP3까지 못 읽는 환경이라면 마지막에 TTS ----------
        ctx2 = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True,
                                   is_mobile=True, service_workers='block')
        p2 = ctx2.new_page()
        p2.add_init_script(INIT)
        p2.on('dialog', lambda d: d.dismiss())
        p2.route('**/*', lambda r: r.abort() if '/audio/' in r.request.url else r.continue_())
        p2.goto('http://127.0.0.1:%d/' % PORT, wait_until='load')
        p2.wait_for_timeout(2500)
        p2.evaluate('window.__doyoonTest.go("cards")')
        p2.wait_for_timeout(400)
        p2.evaluate('window.__tts = []')
        p2.click('#cardEmoji')
        p2.wait_for_timeout(2500)
        tts = p2.evaluate('window.__tts')
        ok('MP3도 못 읽으면 기기 TTS로 넘어감', any(t.startswith('en-US') for t in tts), tts)
        ctx2.close()

        browser.close()
    httpd.shutdown()

    fails = [r for r in results if not r[0]]
    print('\nSUMMARY: %d pass / %d fail' % (len(results) - len(fails), len(fails)))
    raise SystemExit(1 if fails else 0)


if __name__ == '__main__':
    main()
