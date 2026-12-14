"""Build word audio sprites: trim, level, concatenate, encode mp3, write index."""
import json, os, subprocess, sys
import numpy as np

SR = 24000
GROUP = 26            # words per sprite file
GAP_MS = 250          # silence between words inside a sprite
LEAD_MS = 60          # silence before each word
TAIL_MS = 240         # silence after each word
BITRATE = '56k'
NAME_PREFIX = 'v6-words'   # 파일 이름이 바뀌면 브라우저·폰의 옛 캐시와 섞이지 않는다

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
SRC = os.path.join(HERE, 'out', 'per-word')
OUTDIR = os.path.join(APP, 'audio')
os.makedirs(OUTDIR, exist_ok=True)
words = json.load(open(os.path.join(HERE, 'out', 'words.json')))
extras = json.load(open(os.path.join(HERE, 'out', 'extras.json')))

# unique words in order of first appearance (Fox appears twice -> one clip)
uniq, seen = [], set()
for w in words + extras:
    if w['word'].lower() in seen:
        continue
    seen.add(w['word'].lower())
    uniq.append(w)

def decode(path):
    pcm = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', path, '-f', 's16le', '-acodec', 'pcm_s16le',
         '-ar', str(SR), '-ac', '1', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0

def trim_level(a):
    idx = np.where(np.abs(a) > 0.012)[0]
    if len(idx) == 0:
        return a
    keep = int(SR * 0.060)
    tail = int(SR * 0.120)
    s = max(0, idx[0] - keep)
    e = min(len(a), idx[-1] + tail)
    seg = a[s:e].copy()
    # remove DC
    seg -= float(np.mean(seg))
    # RMS-level the speech body, clamp gain
    body = seg[np.abs(seg) > 0.012]
    rms = float(np.sqrt(np.mean(body ** 2))) if body.size else 0.0
    target = 0.115
    gain = 1.0 if rms <= 0 else min(3.0, max(0.5, target / rms))
    seg *= gain
    peak = float(np.max(np.abs(seg)))
    if peak > 0.95:
        seg *= 0.95 / peak
    # gentle fade in/out to avoid clicks
    f = int(SR * 0.006)
    if len(seg) > 2 * f:
        seg[:f] *= np.linspace(0, 1, f)
        seg[-f:] *= np.linspace(1, 0, f)
    return seg

lead = np.zeros(int(SR * LEAD_MS / 1000), dtype=np.float32)
tail = np.zeros(int(SR * TAIL_MS / 1000), dtype=np.float32)
gap = np.zeros(int(SR * GAP_MS / 1000), dtype=np.float32)

clips = [(w, trim_level(decode(os.path.join(SRC, w['slug'] + '.mp3')))) for w in uniq]

files, index = [], {}
for gi in range(0, len(clips), GROUP):
    group = clips[gi:gi + GROUP]
    parts, cursor, segs = [], 0, []
    for j, (w, a) in enumerate(group):
        parts.append(lead)
        cursor += len(lead)
        start = cursor
        parts.append(a)
        cursor += len(a)
        parts.append(tail)
        cursor += len(tail)
        if j < len(group) - 1:
            parts.append(gap)
            cursor += len(gap)
        segs.append((start, len(lead) + len(a) + len(tail)))
    pcm = np.concatenate(parts)
    fname = NAME_PREFIX + '-%02d.mp3' % (gi // GROUP + 1)
    raw = os.path.join(HERE, 'out', '_sprite.raw')
    np.clip(pcm, -1, 1).astype(np.float32).tofile(raw)
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', raw,
         '-codec:a', 'libmp3lame', '-b:a', BITRATE, '-ar', str(SR), '-ac', '1',
         os.path.join(OUTDIR, fname)], check=True, capture_output=True)
    files.append('audio/' + fname)
    for (w, (start, ln)) in zip([g[0] for g in group], segs):
        index[w['slug']] = [gi // GROUP, round(start * 1000.0 / SR), round(ln * 1000.0 / SR)]

meta = {'files': files, 'map': index}
json.dump(meta, open(os.path.join(HERE, 'out', 'sprite-map.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
sizes = [os.path.getsize(os.path.join(APP, f)) for f in files]
print('sprite files', len(files), 'total bytes', sum(sizes), 'each', sizes)
print('words mapped', len(index), 'of', len(uniq))
print('js json bytes', len(json.dumps(meta, ensure_ascii=False, separators=(',', ':'))))
durs = [v[2] for v in index.values()]
print('clip ms min/avg/max', min(durs), int(sum(durs) / len(durs)), max(durs))

# 인덱스를 index.html의 WORD_AUDIO 상수에 그대로 넣는다
import re
html_path = os.path.join(APP, 'index.html')
html = open(html_path, encoding='utf-8').read()
js = json.dumps(meta, ensure_ascii=False, separators=(',', ':'))
html2, n = re.subn(r'  var WORD_AUDIO = \{.*?\};\n', '  var WORD_AUDIO = ' + js + ';\n', html, count=1, flags=re.S)
if n != 1:
    raise SystemExit('WORD_AUDIO를 index.html에서 찾지 못했습니다')
open(html_path, 'w', encoding='utf-8').write(html2)
print('index.html에 인덱스 반영 완료')
