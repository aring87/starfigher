"""Put the recorded Last Signal lines, sounds and story pictures where the game loads them.

    python tools/build-last-signal.py

Lines    docs/last-signal/voices.json and voices/NNN.ogg
Sounds   artifacts/story-sounds/final/list.json (only needed to rebuild the sounds)
Pictures art-drop/last-signal/NN.png, .jpg or .webp, numbered as in Last-Signal-art-for-ChatGPT.docx

Writes assets/audio/story/voices/ls-*.ogg, assets/story/last-signal/NN.webp and
assets/story/last-signal-lines.js. A picture that is not there yet keeps its stand-in.
Needs numpy, soundfile and Pillow.
"""
import hashlib, json, re, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT, VOICES = ROOT / 'docs/last-signal', ROOT / 'assets/audio/story/voices'
PICTURES, DROP = ROOT / 'assets/story/last-signal', ROOT / 'art-drop/last-signal'
SOUNDS = ROOT / 'artifacts/story-sounds/final/list.json'
# Knocks and the radio click were already in the game. 'tap' is the first knock on its own.
OLDER = {'taps': 'five-taps-the-greenhouse', 'knock': 'three-taps-the-question', 'tap': 'two-taps-the-reply', 'radio': 'radio-opens'}
LINES = ROOT / 'assets/story/last-signal-lines.js'


def lines():
    rows = json.loads((SCRIPT / 'voices.json').read_text('utf-8'))
    assert [row['line'] for row in rows] == list(range(1, len(rows) + 1))
    for row in rows:
        data = (SCRIPT / row['file']).read_bytes()
        assert hashlib.sha256(data).hexdigest() == row['sha256'], row['file']
        target = VOICES / f"ls-{row['line']:03}.ogg"
        if not target.exists() or target.read_bytes() != data:
            target.write_bytes(data)
    return [[row['who'], row['text'], row['seconds']] for row in rows]


def write_ogg(target, data, rate):
    import numpy as np, soundfile as sf
    with sf.SoundFile(target, 'w', rate, data.shape[1], format='OGG', subtype='VORBIS') as out:
        for i in range(0, len(data), rate):  # libsndfile can fail on one long write
            out.write(np.clip(data[i:i + rate], -1, 1))


def first_knock(data, rate):
    import numpy as np
    level = np.abs(data).max(axis=1)
    start = int(np.argmax(level > level.max() * .3))
    after = start + int(rate * .18)
    again = after + int(np.argmax(level[after:] > level.max() * .5))
    cut = data[:again - int(rate * .02)].copy()
    fade = min(len(cut), int(rate * .05))
    cut[-fade:] *= np.linspace(1, 0, fade)[:, None]
    return cut


def sounds():
    """The picked sounds become .ogg beside the voices, so one loader serves both."""
    import soundfile as sf
    files = {name: ROOT / 'assets/audio/story' / f'{file}.wav' for name, file in OLDER.items()}
    if SOUNDS.exists():
        for name, file in json.loads(SOUNDS.read_text('utf-8')).items():
            if name not in ('small', 'medium', 'large', 'boss', 'shriek', 'plate'):
                files[name] = SOUNDS.parent.parent / file.replace('\\', '/')
        files['plate'] = SOUNDS.parent / 'deaths/armor-ripped-off.mp3'
    for name, file in files.items():
        target = VOICES / f'ls-{name}.ogg'
        if target.exists():
            continue
        data, rate = sf.read(file, always_2d=True)
        write_ogg(target, first_knock(data, rate) if name == 'tap' else data, rate)
    found = (p for p in VOICES.glob('ls-*.ogg') if not re.fullmatch(r'ls-\d{3}', p.stem))
    return {p.stem[3:]: round(sf.info(p).duration, 2) for p in sorted(found)}


def pictures():
    PICTURES.mkdir(parents=True, exist_ok=True)
    for source in sorted(DROP.glob('*')) if DROP.exists() else []:
        number = re.match(r'(\d\d?)(?!\d)', source.name)
        if not number or source.suffix.lower() not in ('.png', '.jpg', '.jpeg', '.webp'):
            continue
        assert 1 <= int(number[1]) <= 34, source.name
        from PIL import Image, ImageOps
        image = ImageOps.fit(Image.open(source).convert('RGB'), (1983, 793), Image.LANCZOS)
        image.save(PICTURES / f'{int(number[1]):02}.webp', quality=90, method=6)
    return sorted(int(p.stem) for p in PICTURES.glob('[0-9][0-9].webp'))


if __name__ == '__main__':
    script, cues, painted = lines(), sounds(), pictures()
    body = ',\n'.join('    ' + json.dumps(row, ensure_ascii=False) for row in script)
    text = ('// Made by tools/build-last-signal.py from docs/last-signal/voices.json. Do not edit by hand.\n'
            '// Line n of the script is lines[n-1]: who says it, the words, and the seconds it lasts.\n'
            'window.StarfighterLastSignalScript={\n'
            f'  painted:{json.dumps(painted)},\n  sounds:{json.dumps(cues)},\n  lines:[\n{body}\n  ]\n}};\n')
    LINES.write_text(text, 'utf-8', newline='\n')
    print(len(script), 'lines,', len(cues), 'sounds,', len(painted), 'of 34 pictures')
