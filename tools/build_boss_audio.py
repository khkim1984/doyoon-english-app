"""보스 이름 안내(한국어) 음성을 만들어 audio/boss-intro.mp3 한 파일로 묶는다.

기기 TTS가 중간에 끊기는 문제를 없애려고, 앱은 이 MP3 구간을 끝까지 재생하고
onended 시각을 기준으로 1초 뒤 문제 음성을 낸다. 구간 인덱스는 index.html의
BOSS_INTRO_AUDIO에 자동 반영된다.

    python3 tools/build_boss_audio.py
"""
import asyncio, json, os, re, subprocess
import numpy as np

SR = 24000
GAP_MS = 400
LEAD_MS = 30
TAIL_MS = 150
BITRATE = '56k'
VOICE = 'ko-KR-InJoonNeural'
RATE = '-5%'

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
SRC = os.path.join(HERE, 'out', 'boss-per')
OUT = os.path.join(APP, 'audio')

LINES = ['정글 오우거 등장!', '메카 골렘 등장!', '다크 드래곤 킹 등장!']


def slug(t):
    return re.sub(r'[^0-9a-z가-힣]+', '-', t.lower()).strip('-')


async def gen():
    import edge_tts
    os.makedirs(SRC, exist_ok=True)
    for t in LINES:
        p = os.path.join(SRC, slug(t) + '.mp3')
        if os.path.exists(p) and os.path.getsize(p) > 1500:
            continue
        for attempt in range(4):
            try:
                await edge_tts.Communicate(t, VOICE, rate=RATE).save(p)
                if os.path.getsize(p) > 1500:
                    break
            except Exception as e:
                print('retry', t, str(e)[:80], flush=True)
                await asyncio.sleep(1.5 * (attempt + 1))
        await asyncio.sleep(0.2)


def decode(path):
    pcm = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', path, '-f', 's16le', '-acodec', 'pcm_s16le',
         '-ar', str(SR), '-ac', '1', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0


def trim_level(a):
    idx = np.where(np.abs(a) > 0.012)[0]
    if len(idx) == 0:
        return a
    keep, tail = int(SR * 0.060), int(SR * 0.120)
    seg = a[max(0, idx[0] - keep):min(len(a), idx[-1] + tail)].copy()
    seg -= float(np.mean(seg))
    body = seg[np.abs(seg) > 0.012]
    rms = float(np.sqrt(np.mean(body ** 2))) if body.size else 0.0
    gain = 1.0 if rms <= 0 else min(3.0, max(0.5, 0.115 / rms))
    seg *= gain
    peak = float(np.max(np.abs(seg)))
    if peak > 0.95:
        seg *= 0.95 / peak
    f = int(SR * 0.006)
    if len(seg) > 2 * f:
        seg[:f] *= np.linspace(0, 1, f)
        seg[-f:] *= np.linspace(1, 0, f)
    return seg


def main():
    asyncio.run(gen())
    os.makedirs(OUT, exist_ok=True)
    lead = np.zeros(int(SR * LEAD_MS / 1000), dtype=np.float32)
    tail = np.zeros(int(SR * TAIL_MS / 1000), dtype=np.float32)
    gap = np.zeros(int(SR * GAP_MS / 1000), dtype=np.float32)

    parts, cursor, index = [], 0, {}
    for i, t in enumerate(LINES):
        a = trim_level(decode(os.path.join(SRC, slug(t) + '.mp3')))
        parts.append(lead); cursor += len(lead)
        start = cursor
        parts.append(a); cursor += len(a)
        parts.append(tail); cursor += len(tail)
        if i < len(LINES) - 1:
            parts.append(gap); cursor += len(gap)
        index[t] = [round(start * 1000.0 / SR), round((len(lead) + len(a) + len(tail)) * 1000.0 / SR)]

    pcm = np.concatenate(parts)
    raw = os.path.join(HERE, 'out', '_boss.raw')
    np.clip(pcm, -1, 1).astype(np.float32).tofile(raw)
    out = os.path.join(OUT, 'boss-intro.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', raw,
                    '-codec:a', 'libmp3lame', '-b:a', BITRATE, '-ar', str(SR), '-ac', '1', out],
                   check=True, capture_output=True)

    meta = {'files': ['audio/boss-intro.mp3'], 'map': index}
    json.dump(meta, open(os.path.join(HERE, 'out', 'boss-map.json'), 'w'), ensure_ascii=False, indent=1)
    print('boss sprite bytes', os.path.getsize(out), 'segments', index)

    html_path = os.path.join(APP, 'index.html')
    html = open(html_path, encoding='utf-8').read()
    js = json.dumps(meta, ensure_ascii=False, separators=(',', ':'))
    html2, n = re.subn(r'  var BOSS_INTRO_AUDIO = \{.*?\};\n',
                       '  var BOSS_INTRO_AUDIO = ' + js + ';\n', html, count=1, flags=re.S)
    if n != 1:
        raise SystemExit('BOSS_INTRO_AUDIO를 index.html에서 찾지 못했습니다')
    open(html_path, 'w', encoding='utf-8').write(html2)
    print('index.html 반영 완료')


if __name__ == '__main__':
    main()
