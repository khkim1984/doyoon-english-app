"""도윤 영어앱 헤드리스 검사 (390x844, 실제 클릭 흐름).

    python3 tools/test_app.py

- 스마트파닉스 1~5권 커리큘럼 60단계 · 300단어 (1권 26 · 2권 10 · 3권 8 · 4권 8 · 5권 8)
- 보스전: 보스 이름 음성이 끝까지 나온 뒤 정확히 1초 뒤 1번 문제 음성, 2번 문제부터는 이름 없음
- 따라쓰기(1~5권)·단어카드·퀴즈·짝맞추기·권별 지도·학부모 리포트·MP3 커버리지·콘솔 에러
- 서비스 워커 캐시 후 오프라인 재접속
"""
import http.server, socketserver, threading, functools, json, os
ROOT = '/workspace/doyoon-english-app'
PORT = 8765
SHOTS = '/workspace/doyoon-check-screens'


class Server(socketserver.TCPServer):
    allow_reuse_address = True


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = Server(('127.0.0.1', PORT), handler)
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

        console, errors = [], []
        page.on('console', lambda m: console.append((m.type, m.text)))
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.on('dialog', lambda d: d.dismiss())

        page.add_init_script("""
          window.__starts = [];
          window.__tts = [];
          window.__cancels = [];
          const P = AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start = function(when, offset, dur){
            window.__starts.push({t: Math.round(performance.now()), offset: offset, dur: dur, rate: this.playbackRate.value});
            return P.apply(this, arguments);
          };
          const speak = window.speechSynthesis.speak.bind(window.speechSynthesis);
          window.speechSynthesis.speak = function(u){
            window.__tts.push(u.lang + ':' + u.text);
            if(window.__silentTts) return;      // 무음 기기 흉내: 콜백이 오지 않음
            return speak(u);
          };
          const cancel = window.speechSynthesis.cancel.bind(window.speechSynthesis);
          window.speechSynthesis.cancel = function(){ window.__cancels.push(Math.round(performance.now())); return cancel(); };
        """)

        audio_resp = []
        page.on('response', lambda r: audio_resp.append((r.url, r.status)) if '/audio/' in r.url else None)

        page.goto('http://127.0.0.1:%d/' % PORT, wait_until='load')
        page.wait_for_timeout(3500)

        # ---------- A. 로딩 · 오디오 · 커리큘럼 ----------
        ok('콘솔 에러 0건', len([c for c in console if c[0] == 'error']) == 0,
           [c for c in console if c[0] == 'error'][:2])
        ok('페이지 예외 0건', len(errors) == 0, errors[:2])
        a = page.evaluate('window.__doyoonTest.audio()')
        ok('스프라이트 13개 디코딩 완료', a['loaded'] == a['files'] == 13 and a['failed'] == 0, a)
        mp3 = [r for r in audio_resp if r[0].endswith('.mp3')]
        ok('mp3 응답 전부 200 (404 없음)', len(mp3) >= 13 and all(s == 200 for _, s in mp3), mp3)
        cov = page.evaluate('window.__doyoonTest.audioCoverage()')
        ok('모든 단어에 발음 MP3 있음', cov['missing'] == [], cov)

        cur = page.evaluate('window.__doyoonTest.curriculum()')
        words = [w for c in cur for w in c['words']]
        emojis = [e for c in cur for e in c['emojis']]
        dup = lambda xs: sorted({x for x in xs if xs.count(x) > 1})
        ok('커리큘럼 60단계 · 300단어', len(cur) == 60 and len(words) == 300, (len(cur), len(words)))
        ok('단계마다 5단어', all(len(c['words']) == 5 for c in cur), [len(c['words']) for c in cur][:8])
        ok('전체 이모지 중복 0', dup(emojis) == [], dup(emojis)[:5])
        ok('전체 단어 중복 0', dup(words) == [], dup(words)[:5])
        books = page.evaluate('window.__doyoonTest.books()')
        ok('권 구성 26·10·8·8·8', [books[str(b)]['stages'] for b in range(1, 6)] == [26, 10, 8, 8, 8],
           {k: v['stages'] for k, v in books.items()})
        ok('권별 단어 수 130·50·40·40·40', [books[str(b)]['words'] for b in range(1, 6)] == [130, 50, 40, 40, 40],
           {k: v['words'] for k, v in books.items()})
        s1 = [c for c in cur if c['book'] == 1]
        s2 = [c for c in cur if c['book'] == 2]
        s3 = [c for c in cur if c['book'] == 3]
        s4 = [c for c in cur if c['book'] == 4]
        s5 = [c for c in cur if c['book'] == 5]
        ok('1권은 A~Z 26단계 그대로', len(s1) == 26 and s1[0]['mark'] == 'A' and s1[25]['mark'] == 'Z',
           s1[0]['mark'] + '~' + s1[25]['mark'])
        ok('2권 단모음 10단계 그대로',
           [c['mark'] for c in s2] == ['at', 'an', 'en', 'in', 'ip', 'ot', 'op', 'ug', 'ub', 'a e i o u'],
           [c['mark'] for c in s2])
        ok('3권 장모음(매직 e) 8단계', [c['mark'] for c in s3] == ['ake', 'ame', 'ine', 'ide', 'ose', 'one', 'ube', 'magic e'],
           [c['mark'] for c in s3])
        ok('4권 이중자음 8단계', [c['mark'] for c in s4] == ['bl', 'br', 'gl', 'dr', 'sm', 'ng', 'ch', 'th'],
           [c['mark'] for c in s4])
        ok('5권 이중모음 8단계', [c['mark'] for c in s5] == ['ea', 'oa', 'ai', 'oi', 'ou', 'er', 'ar', 'oo'],
           [c['mark'] for c in s5])

        # 무음 기기 흉내(TTS 콜백 없음)에서도 단어가 MP3로 재생되는지
        page.evaluate('window.__silentTts = true')
        page.evaluate('window.__doyoonTest.go("cards")')
        page.wait_for_timeout(400)
        page.evaluate('window.__starts = []; window.__tts = [];')
        page.click('#cardEmoji')
        page.wait_for_timeout(600)
        st = page.evaluate('window.__starts')
        tts = page.evaluate('window.__tts')
        ok('단어카드: MP3 구간 재생(오프셋·길이)', len(st) >= 1 and st[0]['offset'] > 0 and st[0]['dur'] > 0.3, st)
        ok('단어카드: 영어 TTS로 새지 않음', not [t for t in tts if t.startswith('en-US')], tts)
        page.evaluate('window.__starts = [];')
        page.click('#btnSpeakSlow')
        page.wait_for_timeout(600)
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

        # 실제 따라쓰기: 점선 픽셀을 따라 그린다(dash contour tracing)
        def dash_path():
            return page.evaluate("""() => {
              const c=document.getElementById('traceCanvas'), x=c.getContext('2d');
              const d=x.getImageData(0,0,c.width,c.height).data, w=c.width, h=c.height;
              const pts=[];
              for(let y=0;y<h;y+=6) for(let i=0;i<w;i+=3){
                const k=(y*w+i)*4, r=d[k], g=d[k+1], b=d[k+2], a=d[k+3];
                if(a>120 && r>120 && g>135 && b>150) pts.push([i,y]);
              }
              return pts;
            }""")

        def trace_once():
            pts = dash_path()
            box = page.locator('#traceCanvas').bounding_box()
            if not pts:
                return
            sx, sy = box['width'] / 340.0, box['height'] / 180.0
            left = list(pts)
            cur = left.pop(0)
            page.mouse.move(box['x'] + cur[0] * sx, box['y'] + cur[1] * sy)
            page.mouse.down()
            while left:
                best, bi = 1e9, -1
                for i, p in enumerate(left):
                    dd = (p[0] - cur[0]) ** 2 + (p[1] - cur[1]) ** 2
                    if dd < best:
                        best, bi = dd, i
                if best > 900:      # 30px 이상 떨어지면 펜을 뗐다 다시 댔다
                    nxt = left.pop(bi)
                    page.mouse.up()
                    page.mouse.move(box['x'] + nxt[0] * sx, box['y'] + nxt[1] * sy)
                    page.mouse.down()
                else:
                    nxt = left.pop(bi)
                    page.mouse.move(box['x'] + nxt[0] * sx, box['y'] + nxt[1] * sy, steps=3)
                cur = nxt
            page.mouse.up()

        rounds = []
        for attempt in range(10):
            trace_once()
            page.click('#traceCheckBtn')
            page.wait_for_timeout(400)
            rounds.append(page.inner_text('#traceFeedback'))
            page.wait_for_timeout(2400)
            if '멋지게' in rounds[-1] or '단어를 배우러' in rounds[-1]:
                break
        passed_rounds = len([r for r in rounds if '참 잘 썼어요' in r or '멋지게' in r])
        ok('따라쓰기 검사 통과(수동 추적)', passed_rounds >= 1, rounds[-1][:70])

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

        step0 = page.inner_text('#quizStepText')
        advanced = False
        for k in range(4):
            page.evaluate("document.querySelectorAll('#quizGrid .choice-card')[%d].click()" % k)
            page.wait_for_timeout(2600)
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
            page.wait_for_timeout(2500)
            streak = streak + 1 if 'wrong' in cls else 0
            seen[streak] = page.evaluate("({show:document.getElementById('quizHint').style.display, text:document.getElementById('quizHint').textContent, wrong:window.__doyoonTest.flags().quizWrong})")
            if streak >= 3:
                break
        ok('2회 오답 뒤 첫 글자 힌트', seen.get(2, {}).get('show') == 'block' and '_' in seen.get(2, {}).get('text', ''), seen)
        ok('3회 오답 뒤 철자 전체 힌트', seen.get(3, {}).get('show') == 'block' and '_' not in seen.get(3, {}).get('text', ''), seen)

        # ---------- E. 권별 지도 · 거짓 클리어 ----------
        page.evaluate('window.__doyoonTest.state.completedDays = 0; window.__doyoonTest.state.dayIndex = 0; window.__doyoonTest.go("home")')
        page.wait_for_timeout(300)
        mapinfo = page.evaluate("""() => {
          const nodes=[...document.querySelectorAll('#islandGrid .stage-node')];
          return {books: document.querySelectorAll('#islandGrid .book').length,
                  nodes: nodes.length,
                  open: document.querySelectorAll('#islandGrid .book.open').length,
                  prog: document.getElementById('mapProgressText').textContent};
        }""")
        ok('지도: 5권 · 60단계 · 지금 권만 펼침', mapinfo['books'] == 5 and mapinfo['nodes'] == 60 and mapinfo['open'] == 1, mapinfo)
        page.evaluate("document.querySelectorAll('#islandGrid .stage-node')[3].click()")
        page.wait_for_timeout(300)
        info = page.evaluate("""() => {
          const nodes = [...document.querySelectorAll('#islandGrid .stage-node')];
          return {cleared: nodes.map((n,i)=>n.classList.contains('cleared')?i:null).filter(x=>x!==null),
                  current: nodes.map((n,i)=>n.classList.contains('current')?i:null).filter(x=>x!==null),
                  progress: document.getElementById('mapProgressText').textContent};
        }""")
        ok('미완료 앞 단계가 클리어로 안 바뀜', info['cleared'] == [] and info['current'] == [3], info)
        page.evaluate('window.__doyoonTest.state.completedDays = 3; window.__doyoonTest.state.dayIndex = 4; window.__doyoonTest.go("home")')
        page.wait_for_timeout(300)
        info2 = page.evaluate("[...document.querySelectorAll('#islandGrid .stage-node')].map((n,i)=>n.classList.contains('cleared')?i:null).filter(x=>x!==null)")
        ok('실제 완료 단계만 클리어 표시', info2 == [0, 1, 2], info2)

        # ---------- F. 2권 → 3권 전환 ----------
        page.evaluate('window.__doyoonTest.state.completedDays = 35; window.__doyoonTest.state.dayIndex = 35; window.__doyoonTest.go("home")')
        page.wait_for_timeout(300)
        before = page.evaluate("({day:document.getElementById('dayLabel').textContent, book:document.getElementById('bookLabel').textContent})")
        ok('STAGE 36 화면 표기', before['day'] == 'STAGE 36 / 60' and '2권' in before['book'], before)
        page.evaluate('window.__doyoonTest.complete()')
        page.wait_for_timeout(500)
        head = page.inner_text('#completeHeadline')
        ok('2권 마지막 단계 완료 → "2권 완성" 안내', '2권' in head, head)
        page.evaluate('window.__doyoonTest.go("home")')
        page.wait_for_timeout(400)
        after = page.evaluate("({book:document.getElementById('bookLabel').textContent, title:document.getElementById('missionTitle').textContent, idx:window.__doyoonTest.state.dayIndex, top:document.getElementById('topRightStage').textContent})")
        ok('35단계 완료 → STAGE 37(3권 -ake)로 이어짐',
           after['idx'] == 36 and '3권' in after['book'] and 'ake' in after['title'] and after['top'] == 'STAGE 37 / 60', after)
        mapinfo2 = page.evaluate("""() => {
          const opens=[...document.querySelectorAll('#islandGrid .book.open')];
          return {open: opens.length, title: opens[0] ? opens[0].textContent.slice(0,12) : '',
                  cur: !!document.querySelector('#islandGrid .stage-node.current')};
        }""")
        ok('지도가 3권을 펼쳐 보여줌', mapinfo2['open'] == 1 and '3권' in mapinfo2['title'] and mapinfo2['cur'], mapinfo2)

        # ---------- G. 3~5권 따라쓰기·단어카드 ----------
        page.evaluate('window.__doyoonTest.go("trace")')
        page.wait_for_timeout(600)
        tr = page.evaluate("({title: document.getElementById('traceTitle').textContent, sub: document.getElementById('traceSub').textContent})")
        ok('3권 따라쓰기 제목(ake · lake)', 'ake' in tr['title'] and 'lake' in tr['title'].lower(), tr)
        page.evaluate('window.__starts = [];')
        page.click('#btnTraceSound')
        page.wait_for_timeout(700)
        trs = page.evaluate('window.__starts')
        ok('3권 따라쓰기: 단어 MP3 재생', len(trs) >= 1 and trs[0]['offset'] > 0 and trs[0]['dur'] > 0.3, trs)
        pattern_trace = []
        for attempt in range(8):
            trace_once()
            page.click('#traceCheckBtn')
            page.wait_for_timeout(400)
            pattern_trace.append(page.inner_text('#traceFeedback'))
            page.wait_for_timeout(1700)
            if '참 잘 썼어요' in pattern_trace[-1] or '멋지게' in pattern_trace[-1]:
                break
        ok('3권 -ake 패턴 따라쓰기 통과', any('참 잘 썼어요' in r or '멋지게' in r for r in pattern_trace), pattern_trace[-1][:70])

        page.evaluate('window.__doyoonTest.go("cards")')
        page.wait_for_timeout(600)
        card = page.evaluate("""() => ({html: document.getElementById('cardWord').innerHTML,
                                        text: document.getElementById('cardWord').textContent,
                                        stage: document.getElementById('cardStageLabel').textContent})""")
        ok('3권 단어카드: 매직 e 패턴 하이라이트', 'highlight-char' in card['html'] and card['text'].lower() == 'lake', card)

        page.evaluate('window.__doyoonTest.state.dayIndex = 52; window.__doyoonTest.go("cards")')
        page.wait_for_timeout(600)
        c5 = page.evaluate("""() => ({html: document.getElementById('cardWord').innerHTML,
                                      text: document.getElementById('cardWord').textContent})""")
        ok('5권 첫 단계(sea) 단어카드 · ea 하이라이트',
           c5['text'].lower() == 'sea' and 'highlight-char' in c5['html'], c5)

        page.evaluate('window.__doyoonTest.go("quiz")')
        page.wait_for_timeout(500)
        q = page.evaluate("""() => ({cards: document.querySelectorAll('#quizGrid .choice-card').length,
                                     step: document.getElementById('quizStepText').textContent})""")
        ok('5권 퀴즈 4지선다 표시', q['cards'] == 4 and q['step'] == '1/5', q)

        page.evaluate('window.__doyoonTest.go("memory")')
        page.wait_for_timeout(500)
        tiles = page.evaluate("document.querySelectorAll('#memoryGrid .flip-tile').length")
        ok('짝맞추기 8장', tiles == 8, tiles)
        page.evaluate("""() => {
          const tiles=[...document.querySelectorAll('#memoryGrid .flip-tile')];
          const map={};
          tiles.forEach(t=>{ (map[t.dataset.id]=map[t.dataset.id]||[]).push(t); });
          const pair=Object.values(map).find(v=>v.length===2);
          pair[0].click(); pair[1].click();
        }""")
        page.wait_for_timeout(600)
        matched = page.evaluate("document.querySelectorAll('#memoryGrid .flip-tile.matched').length")
        ok('짝맞추기 매칭 동작', matched == 2, matched)

        # ---------- H. 보스전: 보스 이름 → 1초 → 문제 음성 ----------
        page.evaluate("""() => {
          const st = window.__doyoonTest.state;
          st.dailyBossUnlocked = true; st.dayIndex = 0; st.bossKills = 0;
          if(!st.parkDinos || st.parkDinos.length < 3) st.parkDinos = [{typeId:'trex',x:22,y:40},{typeId:'tricer',x:62,y:38},{typeId:'dragon',x:40,y:20}];
          window.__doyoonTest.bossLogReset();
          window.__cancels = []; window.__starts = [];
          window.__doyoonTest.go('boss');
        }""")
        page.wait_for_timeout(300)
        lock_state = page.evaluate("({locked: window.__doyoonTest.flags().bossInputLocked, cls: document.getElementById('bossQuizGrid').className})")
        ok('보스 인트로 동안 선택지 입력 잠금', lock_state['locked'] is True and 'locked' in lock_state['cls'], lock_state)

        boss0 = page.evaluate('window.__doyoonTest.boss()')
        seglen = boss0['seg'][1] if boss0['seg'] else 0
        for _ in range(40):
            log = page.evaluate('window.__doyoonTest.boss().log')
            if any(e['kind'] == 'question' for e in log):
                break
            page.wait_for_timeout(200)
        boss = page.evaluate('window.__doyoonTest.boss()')
        log = boss['log']
        intro_start = [e for e in log if e['kind'] == 'introStart']
        intro_end = [e for e in log if e['kind'] == 'introEnd']
        qs = [e for e in log if e['kind'] == 'question']
        ok('보스 이름 음성 1회만 재생', len(intro_start) == 1 and len(intro_end) == 1, log)
        dur = (intro_end[0]['t'] - intro_start[0]['t']) if intro_start and intro_end else 0
        ok('보스 이름 음성이 끝까지 재생(구간 길이와 일치)',
           abs(dur - seglen) <= 300, '재생 %dms / 구간 %dms' % (dur, seglen))
        gap = (qs[0]['t'] - intro_end[0]['t']) if qs and intro_end else -1
        ok('보스 이름 끝난 뒤 약 1초 후 1번 문제 음성', 950 <= gap <= 1600, '간격 %dms' % gap)
        cancels_during = [t for t in page.evaluate('window.__cancels') if intro_start and intro_start[0]['t'] + 150 < t < intro_end[0]['t']]
        ok('보스 이름 재생 중 음성 취소 없음', len(cancels_during) == 0, cancels_during)
        intro_buf = [s for s in page.evaluate('window.__starts') if boss['seg'] and abs(s['dur'] - boss['seg'][1] / 1000) < 0.02]
        ok('보스 이름은 ko-KR MP3 구간으로 재생', len(intro_buf) >= 1, intro_buf[:2])
        ok('첫 문제는 1/5로 시작', qs and qs[0]['idx'] == 0, qs[:2])
        ok('문제 음성 시작 시점에 입력 열림', page.evaluate('window.__doyoonTest.flags().bossInputLocked') is False)

        for k in range(4):
            target = page.evaluate('window.__doyoonTest.boss().target')
            page.evaluate("""(t) => {
              const cards=[...document.querySelectorAll('#bossQuizGrid .choice-card')];
              const c=cards.find(x=>x.textContent.trim()===t.emoji);
              if(c) c.click();
            }""", target)
            for _ in range(50):
                page.wait_for_timeout(200)
                st2 = page.evaluate('window.__doyoonTest.boss()')
                still = page.evaluate("document.getElementById('screen-boss').classList.contains('active')")
                if (not still) or st2['idx'] > k:
                    break
        final = page.evaluate('window.__doyoonTest.boss()')
        flog = final['log']
        fq = [e for e in flog if e['kind'] == 'question']
        fintro = [e for e in flog if e['kind'] == 'introStart']
        ok('문제 2~5번째 진행(정답 클릭)', len({e['idx'] for e in fq}) >= 4 or final['idx'] >= 3, [e['idx'] for e in fq])
        ok('2번 문제부터 보스 이름 재호출 없음', len(fintro) == 1, '인트로 %d회' % len(fintro))
        ok('문제 음성은 문제마다 재생', len(fq) >= 4, [e['idx'] for e in fq])

        # ---------- I. 보스전 오답 힌트 ----------
        page.evaluate("window.__doyoonTest.state.dailyBossUnlocked = true; window.__doyoonTest.go('boss')")
        page.wait_for_timeout(4300)
        boss_hints = []
        for k in range(6):
            if page.evaluate('window.__doyoonTest.flags().bossInputLocked'):
                page.wait_for_timeout(1500)
            if not page.evaluate("document.getElementById('screen-boss').classList.contains('active')"):
                break
            page.evaluate("document.querySelectorAll('#bossQuizGrid .choice-card')[0].click()")
            page.wait_for_timeout(300)
            page.wait_for_timeout(2500)
            hint = page.evaluate("({show:document.getElementById('bossHint').style.display, text:document.getElementById('bossHint').textContent})")
            boss_hints.append(hint)
            if hint['show'] == 'block':
                break
        ok('보스전 2회 오답 뒤 철자 힌트', any(h['show'] == 'block' for h in boss_hints), boss_hints)

        # ---------- I-2. 공룡 공원 ----------
        page.evaluate("window.__doyoonTest.state.dayIndex = 0; window.__doyoonTest.state.completedDays = 0; window.__doyoonTest.go('park')")
        page.wait_for_timeout(600)
        park = page.evaluate("({actors: document.querySelectorAll('#dinoParkStage .dino-actor').length, bg: document.getElementById('dinoParkStage').className, stars: window.__doyoonTest.state.stars})")
        page.evaluate("document.querySelectorAll('#dinoParkStage .dino-actor')[0].click()")
        page.wait_for_timeout(400)
        dinfo = page.inner_text('#dinoInfoCard')
        ok('공룡 공원: 공룡 배치·이름 안내', park['actors'] >= 2 and 'park-' in park['bg'] and 'Tyrannosaurus' in dinfo, (park, dinfo[:40]))
        before_n = page.evaluate("window.__doyoonTest.state.parkDinos ? window.__doyoonTest.state.parkDinos.length : 0")
        page.evaluate("window.__doyoonTest.state.stars = 10; window.__doyoonTest.go('park')")
        page.wait_for_timeout(400)
        page.click('#btnHatchEgg')
        page.wait_for_timeout(700)
        after_n = page.evaluate("window.__doyoonTest.state.parkDinos.length")
        ok('보석 3개로 공룡알 부화', after_n == before_n + 1, (before_n, after_n))

        # ---------- J. 레이아웃 ----------
        page.evaluate('window.__doyoonTest.go("home")')
        page.wait_for_timeout(300)
        box = page.evaluate("""() => {
          const nav = document.querySelector('nav').getBoundingClientRect();
          const main = document.querySelector('main');
          const pb = parseFloat(getComputedStyle(main).paddingBottom);
          return {navH: Math.round(nav.height), navTop: Math.round(nav.top), padBottom: Math.round(pb),
                  scrollW: document.documentElement.scrollWidth, winW: window.innerWidth};
        }""")
        ok('390px 가로 넘침 없음', box['scrollW'] <= box['winW'] + 1, box)
        ok('내비 높이만큼 아래 여백 확보', box['padBottom'] > box['navH'] + 20, box)

        # ---------- K. 따라 말하기(음성인식 미지원 안내) ----------
        page.evaluate('window.__doyoonTest.go("cards")')
        page.wait_for_timeout(300)
        page.evaluate("window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined;")
        page.click('#micBtn')
        page.wait_for_timeout(250)
        mic = page.inner_text('#micFeedback')
        ok('음성인식 미지원 시 거짓 칭찬 없음', '잘 들렸' not in mic and '지원하지 않' in mic, mic[:100])

        # ---------- L. 학부모 게이트 · 리포트 ----------
        page.evaluate('window.__doyoonTest.state.dayIndex = 36; window.__doyoonTest.state.completedDays = 36; window.__doyoonTest.go("home")')
        page.wait_for_timeout(300)
        page.click('#btnOpenParent')
        page.wait_for_timeout(300)
        gate = page.inner_text('#gateQuestionText')
        ok('학부모 게이트 표시', '×' in gate, gate)
        nums = [int(x) for x in gate.replace('=', ' ').replace('?', ' ').split() if x.isdigit()][:2]
        page.fill('#gateAnswer', str(nums[0] * nums[1]))
        page.click('#btnCheckParent')
        page.wait_for_timeout(400)
        report = page.evaluate("({day: document.getElementById('reportDayInfo').textContent, words: document.getElementById('reportWordCount').textContent, off: document.getElementById('reportOffline').textContent})")
        ok('학부모 리포트 STAGE 37 / 60 · 3권', report['day'].startswith('STAGE 37 / 60') and '3권' in report['day'], report)
        page.click('#btnCloseParent2')
        page.wait_for_timeout(200)

        # ---------- M. 서비스 워커 · 오프라인 ----------
        page.evaluate("navigator.serviceWorker.ready.then(()=>1)")
        page.wait_for_timeout(1200)
        page.reload(wait_until='load')
        page.wait_for_timeout(1500)
        sw = page.evaluate("""async () => {
          const reg = await navigator.serviceWorker.getRegistration();
          const keys = await caches.keys();
          let n = 0;
          for (const k of keys) { const c = await caches.open(k); n += (await c.keys()).length; }
          return {active: !!(reg && reg.active), controller: !!navigator.serviceWorker.controller, caches: keys, cached: n};
        }""")
        ok('서비스 워커 등록·캐시 저장', sw['active'] and sw['controller'] and sw['cached'] >= 15, sw)
        ctx.set_offline(True)
        page.reload(wait_until='load')
        page.wait_for_timeout(2500)
        off = page.evaluate("({title: document.title, ok: !!window.__doyoonTest, day: document.getElementById('dayLabel').textContent, audio: window.__doyoonTest.audio()})")
        ok('오프라인에서도 앱이 열리고 화면이 뜸',
           off['ok'] and off['day'].startswith('STAGE') and '쥬라기' in off['title'], off)
        page.evaluate('window.__starts = [];')
        page.evaluate('window.__doyoonTest.go("cards")')
        page.wait_for_timeout(600)
        page.click('#cardEmoji')
        page.wait_for_timeout(700)
        offst = page.evaluate('window.__starts')
        ok('오프라인에서도 단어 발음 재생', len(offst) >= 1 and offst[0]['offset'] > 0, offst)
        ctx.set_offline(False)
        page.wait_for_timeout(300)

        # ---------- N. 스크린샷 ----------
        os.makedirs(SHOTS, exist_ok=True)
        page.evaluate('window.__doyoonTest.state.dayIndex = 14; window.__doyoonTest.state.completedDays = 14; window.__doyoonTest.state.dailyBossUnlocked = false; window.__doyoonTest.go("home")')
        page.wait_for_timeout(500)
        page.screenshot(path=SHOTS + '/preview-home.png')
        page.evaluate('window.__doyoonTest.go("cards")')
        page.wait_for_timeout(700)
        page.screenshot(path=SHOTS + '/preview-study.png')
        page.evaluate('window.__doyoonTest.go("trace")')
        page.wait_for_timeout(800)
        page.screenshot(path=SHOTS + '/preview-trace.png')
        page.evaluate('window.__doyoonTest.go("quiz")')
        page.wait_for_timeout(700)
        page.screenshot(path=SHOTS + '/preview-quiz.png')
        page.evaluate("window.__doyoonTest.state.dailyBossUnlocked=true; window.__doyoonTest.go('boss')")
        page.wait_for_timeout(900)
        page.screenshot(path=SHOTS + '/preview-boss.png')
        page.evaluate("window.__doyoonTest.go('park')")
        page.wait_for_timeout(800)
        page.screenshot(path=SHOTS + '/preview-park.png')
        page.evaluate('window.__doyoonTest.state.dayIndex = 36; window.__doyoonTest.state.completedDays = 36; window.__doyoonTest.go("home")')
        page.wait_for_timeout(700)
        page.screenshot(path=SHOTS + '/preview-home-book3.png')
        page.evaluate('window.__doyoonTest.go("book")')
        page.wait_for_timeout(700)
        page.screenshot(path=SHOTS + '/preview-playground.png')

        ok('마지막까지 콘솔 에러 0건', len([c for c in console if c[0] == 'error']) == 0,
           [c for c in console if c[0] == 'error'][:3])
        ok('페이지 예외 0건(최종)', len(errors) == 0, errors[:3])

        # ---------- O. 테스트 기록 초기화 ----------
        page.evaluate("window.localStorage.removeItem('doyoon_dino_app_v5')")
        page.reload(wait_until='load')
        page.wait_for_timeout(1500)
        reset = page.evaluate("({day: window.__doyoonTest.state.dayIndex, done: window.__doyoonTest.state.completedDays, label: document.getElementById('dayLabel').textContent, progress: document.getElementById('mapProgressText').textContent, stars: window.__doyoonTest.state.stars})")
        ok('테스트 기록 초기화(STAGE 1, 0/60)',
           reset['day'] == 0 and reset['done'] == 0 and reset['label'] == 'STAGE 1 / 60' and reset['progress'].replace(' ', '') == '0/60', reset)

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
    return 1 if fails else 0


if __name__ == '__main__':
    raise SystemExit(main())
