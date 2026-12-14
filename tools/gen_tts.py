"""Generate per-word English pronunciation mp3 files with edge-tts (neural)."""
import asyncio, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out', 'per-word')
os.makedirs(OUT, exist_ok=True)
words = json.load(open(os.path.join(HERE, 'out', 'words.json')))
extras = json.load(open(os.path.join(HERE, 'out', 'extras.json')))
VOICE = sys.argv[1] if len(sys.argv) > 1 else 'en-US-JennyNeural'
RATE = sys.argv[2] if len(sys.argv) > 2 else '-10%'

import edge_tts

async def one(text, path):
    for attempt in range(4):
        try:
            await edge_tts.Communicate(text, VOICE, rate=RATE).save(path)
            if os.path.getsize(path) > 1500:
                return True
        except Exception as e:
            print('retry', text, str(e)[:80], flush=True)
            await asyncio.sleep(1.5 * (attempt + 1))
    return False

async def main():
    uniq = []
    seen = set()
    for w in words + extras:
        key = w['word'].lower()
        if key in seen:
            continue
        seen.add(key)
        uniq.append(w)
    fails = []
    made = 0
    for w in uniq:
        path = os.path.join(OUT, w['slug'] + '.mp3')
        if os.path.exists(path) and os.path.getsize(path) > 1500:
            continue
        ok = await one(w['word'], path)
        if ok:
            made += 1
        else:
            fails.append(w['word'])
        if made and made % 20 == 0:
            print('made', made, flush=True)
        await asyncio.sleep(0.12)
    print('voice', VOICE, 'rate', RATE, 'unique', len(uniq), 'made', made, 'fails', fails)

asyncio.run(main())
