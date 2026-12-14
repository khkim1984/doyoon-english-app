"""Extract every word item and stage from index.html CURRICULUM.

Writes tools/out/words.json (all words with stage number / pattern) and
tools/out/extras.json (app phrases + season 2 pattern sounds).
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
src = open(os.path.join(APP, 'index.html'), encoding='utf-8').read()

block = src[src.index('var CURRICULUM = ['):src.index('var DINO_TYPES = [')]
item_re = re.compile(r'\{word:"([^"]*)",emoji:"([^"]*)",meaning:"([^"]*)"\}')
stage_re = re.compile(r'^\s*\{\s*(letter|pattern):"([^"]*)"(.*?)words:\[')


def slug(w):
    return re.sub(r'[^a-z0-9]+', '-', w.lower()).strip('-')


stages = []
for line in block.splitlines():
    m = stage_re.match(line)
    if not m:
        continue
    kind, mark, rest = m.group(1), m.group(2), m.group(3)
    sm = re.search(r'sound:"([^"]*)"', rest)
    stages.append({
        'n': len(stages) + 1,
        'kind': kind,
        'mark': mark,
        'sound': sm.group(1) if sm else mark,
        'words': item_re.findall(line),
    })

words = []
for st in stages:
    for w, e, m in st['words']:
        words.append({'i': len(words), 'word': w, 'emoji': e, 'meaning': m,
                      'slug': slug(w), 'stage': st['n'], 'pattern': st['mark']})

print('stages', len(stages), 'words', len(words))
print('words per stage', sorted({len(s['words']) for s in stages}))
assert len(stages) == 36, len(stages)
assert len(words) == 180, len(words)

dups = {}
for w in words:
    dups.setdefault(w['slug'], []).append(w['word'])
print('slug dups', {k: v for k, v in dups.items() if len(v) > 1})
emoji_dups = {}
for w in words:
    emoji_dups.setdefault(w['emoji'], []).append(w['word'])
print('emoji dups', {k: v for k, v in emoji_dups.items() if len(v) > 1})
assert not [k for k, v in dups.items() if len(v) > 1], 'word duplicate'
assert not [k for k, v in emoji_dups.items() if len(v) > 1], 'emoji duplicate'

out = os.path.join(HERE, 'out')
os.makedirs(out, exist_ok=True)
json.dump(words, open(os.path.join(out, 'words.json'), 'w'), ensure_ascii=False, indent=1)

# 앱이 함께 읽어 주는 문구: 공룡 이름 4 + 칭찬 1 + 시즌 2 패턴 음가
extra_words = ['Tyrannosaurus', 'Triceratops', 'Magma Dragon', 'Aqua Dino', 'Awesome']
extra_words += [s['sound'] for s in stages if s['kind'] == 'pattern']
seen, extras = set(), []
for w in extra_words:
    if w.lower() in seen:
        continue
    seen.add(w.lower())
    extras.append({'i': 180 + len(extras), 'word': w, 'emoji': '', 'meaning': '',
                   'slug': slug(w), 'stage': '', 'pattern': ''})
json.dump(extras, open(os.path.join(out, 'extras.json'), 'w'), ensure_ascii=False, indent=1)
print('extras', [e['slug'] for e in extras])
print(', '.join(w['word'] for w in words))
