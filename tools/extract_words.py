"""Extract the 130 word items from index.html CURRICULUM and write audio/words.json."""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
src = open(os.path.join(APP, 'index.html'), encoding='utf-8').read()

block = src[src.index('var CURRICULUM = ['):src.index('var DINO_TYPES = [')]
item_re = re.compile(r'\{word:"([^"]*)",emoji:"([^"]*)",meaning:"([^"]*)"\}')
letters = re.findall(r'\{ letter:"([A-Z])"', block)
items = item_re.findall(block)
print('letters', len(letters), 'items', len(items))

def slug(w):
    n = re.sub(r'[^a-z0-9]+', '-', w.lower()).strip('-')
    return n

words = []
for i, (w, e, m) in enumerate(items):
    words.append({'i': i, 'word': w, 'emoji': e, 'meaning': m, 'slug': slug(w),
                  'letter': letters[i // 5]})

dups = {}
for w in words:
    dups.setdefault(w['slug'], []).append(w['word'])
print('slug dups', {k: v for k, v in dups.items() if len(v) > 1})
emoji_dups = {}
for w in words:
    emoji_dups.setdefault(w['emoji'], []).append(w['word'])
print('emoji dups', {k: v for k, v in emoji_dups.items() if len(v) > 1})

# extra phrases spoken in the app that are not curriculum words (dino names, praise)
extras = ['Tyrannosaurus', 'Triceratops', 'Magma Dragon', 'Aqua Dino', 'Awesome']
extra_items = [{'i': 130 + i, 'word': w, 'emoji': '', 'meaning': '', 'slug': slug(w), 'letter': ''}
               for i, w in enumerate(extras)]
json.dump(extra_items, open(os.path.join(HERE, 'out', 'extras.json'), 'w'), ensure_ascii=False, indent=1)

os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
json.dump(words, open(os.path.join(HERE, 'out', 'words.json'), 'w'), ensure_ascii=False, indent=1)
print('extras', [e['slug'] for e in extra_items])
print('wrote', len(words))
print(', '.join(w['word'] for w in words))
