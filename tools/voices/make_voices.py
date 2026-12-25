"""Records every line in lines.json with the voice profile of its speaker (profiles.json) and writes
assets/voice/<key>.ogg plus src/voice-index.js. Needs: pip install kokoro-onnx soundfile numpy, the Kokoro
v1.0 model files (kokoro-v1.0.onnx, voices-v1.0.bin from github.com/thewh1teagle/kokoro-onnx releases)
and ffmpeg with libopus.  python make_voices.py <model dir> [--only vid,vid] [--force]"""
import json, re, subprocess, sys, os, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
from accent_de import german

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'voice')
# German words keep German pronunciation, whoever says them (longest first)
GERMAN = sorted(['Polizei', 'Autobahnpolizei', 'Autobahn', 'Kommissar', 'Kommissariat', 'Adler', 'Krähe', 'Funke', 'Nachtfalken',
  'Landstraße', 'Kasseler Berge', 'Schatten', 'Der Schatten', 'Asphaltwölfe', 'Wölfe', 'Kolonne', 'Mensch', 'Moin', 'Kollege',
  'Gut gemacht', 'Spedition Nord', 'Heike', 'Blende', 'Nadel', 'München', 'Bremen', 'Hamburg', 'Ole',
  'Digga', 'Bruder', 'Alter', 'Junge', 'Ehre', 'Ehrlich', 'Krass', 'Ey'], key=len, reverse=True)   # last row: street slang
GERMAN_RE = re.compile(r'(?<![\w])(' + '|'.join(re.escape(w) for w in GERMAN) + r')(?![\w])')
DE_FIX = {'München': 'mˈʏnçən'}
# what a line sounds like when the subtitle has the player's name in it
SPOKEN = {"I'm {name}. They said the real racing starts here.": "I'm new in town. They said the real racing starts here.",
          "Hi, I'm {name}.": "Hi. That's me."}
# how a mood bends the pace (the delivery itself comes from the words and punctuation)
MOOD_SPEED = {'angry': 1.03, 'sad': 0.93, 'smile': 1.0, 'smirk': 0.97, 'urgent': 1.05, 'neutral': 1.0}

def key(vid, raw):
    h = 5381
    for ch in vid + '|' + raw: h = ((h * 33) ^ ord(ch)) & 0xffffffff
    digits = '0123456789abcdefghijklmnopqrstuvwxyz'; s = ''
    while True:
        h, r = divmod(h, 36); s = digits[r] + s
        if h == 0: return s

def spoken(raw):
    if raw in SPOKEN: return SPOKEN[raw]
    t = re.sub(r',\s*\{name\}(?=[.!?])', '', raw); t = re.sub(r'^\{name\},\s*', '', t); t = t.replace('{name}', 'kid')
    return t[0].upper() + t[1:] if t else t

def main():
    mdir = sys.argv[1]; only = None; force = '--force' in sys.argv
    if '--only' in sys.argv: only = set(sys.argv[sys.argv.index('--only') + 1].split(','))
    k = Kokoro(os.path.join(mdir, 'kokoro-v1.0.onnx' if os.path.exists(os.path.join(mdir, 'kokoro-v1.0.onnx')) else 'kokoro.onnx'),
               os.path.join(mdir, 'voices-v1.0.bin' if os.path.exists(os.path.join(mdir, 'voices-v1.0.bin')) else 'voices.bin'))
    vocab = set(k.tokenizer.vocab.keys())
    profiles = json.load(open(os.path.join(os.path.dirname(__file__), 'profiles.json')))
    lines = json.load(open(os.path.join(os.path.dirname(__file__), 'lines.json')))
    styles = {}
    def style(vid):
        if vid not in styles:
            mix = profiles[vid]['mix']; tot = sum(mix.values())
            styles[vid] = sum(k.get_voice_style(n) * (w / tot) for n, w in mix.items())
        return styles[vid]
    def de(word):
        # German r is uvular, -er is a schwa-a, ü (missing from the model's sounds) becomes the close front y
        p = DE_FIX.get(word) or k.tokenizer.phonemize(word, 'de')
        p = p.replace('ʏ', 'y').replace('ɐ̯', 'ɐ').replace('ts', 'ʦ').replace('ɾ', 'ʁ')
        p = re.sub(r'ɜ(?=\s|$)', 'ɐ', p)
        return ''.join(c for c in p if c in vocab)
    def phon(text, lang, acc=0):
        # English stretches get the speaker's German accent; German words are said the German way
        parts, last = [], 0
        for m in GERMAN_RE.finditer(text):
            if m.start() > last: parts.append(german(k.tokenizer.phonemize(text[last:m.start()], lang), acc))
            parts.append(de(m.group(1))); last = m.end()
        if last < len(text): parts.append(german(k.tokenizer.phonemize(text[last:], lang), acc))
        return re.sub(r'\s+', ' ', ' '.join(p.strip() for p in parts if p.strip()))
    def say(text, pr, vid, mood, kk):
        # One sentence at a time: the model gives each its own full rise and fall (one long take flattens out),
        # with a real breath between them. Angry and urgent lines are spoken with exclamation marks (the model
        # lifts its pitch for them); each sentence's pace drifts a little, as people's does; questions slow down.
        sents = [x for x in re.split(r'(?<=[.!?…])\s+', text.strip()) if x]
        base = pr['speed_x'] * MOOD_SPEED.get(mood, 1.0); out = []; sr = 24000
        for i, sen in enumerate(sents):
            if mood in ('angry', 'urgent') and sen.endswith('.') and not sen.endswith('...'): sen = sen[:-1] + '!'
            drift = 1 + 0.035 * np.sin(int(kk, 36) % 97 + i * 2.1)
            sp = base * drift * (0.95 if sen.endswith('?') else 1.0)
            a, sr = k.create(phon(sen, pr['lang'], pr.get('accent', 0)), voice=style(vid), speed=float(sp), lang=pr['lang'], is_phonemes=True)
            a = np.asarray(a, dtype=np.float32)
            nz = np.where(np.abs(a) > 0.01 * (np.max(np.abs(a)) or 1))[0]   # trim the model's own silence, we set the gaps
            if len(nz): a = a[max(0, nz[0] - int(sr * 0.02)):nz[-1] + int(sr * 0.05)]
            out.append(a)
            if i < len(sents) - 1:
                gap = 0.42 if sen.endswith(('...', '…')) else 0.36 if sen.endswith('?') else 0.3
                out.append(np.zeros(int(sr * gap), np.float32))
        return np.concatenate(out), sr
    os.makedirs(OUT, exist_ok=True)
    keys, made = [], 0
    for ln in lines:
        vid, raw = ln['vid'], ln['raw']; kk = key(vid, raw); keys.append(kk)
        if only and vid not in only: continue
        dst = os.path.join(OUT, kk + '.ogg')
        if os.path.exists(dst) and not force: continue
        pr = profiles[vid]; text = spoken(raw)
        mood = ln.get('mood') or 'neutral'
        audio, sr = say(text, pr, vid, mood, kk)
        # same loudness for every line: RMS to -20 dBFS, peaks kept under -1 dBFS; 60 ms lead-in, 120 ms tail
        rms = float(np.sqrt(np.mean(audio ** 2))) or 1e-6
        audio *= min(10 ** (-20 / 20) / rms, 0.89 / (float(np.max(np.abs(audio))) or 1e-6))
        audio = np.concatenate([np.zeros(int(sr * 0.06), np.float32), audio, np.zeros(int(sr * 0.12), np.float32)])
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tf: sf.write(tf.name, audio, sr)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tf.name, '-ac', '1', '-af', 'lowpass=f=7500:p=2', '-c:a', 'libopus', '-b:a', '40k', '-application', 'audio', dst], check=True)
        os.unlink(tf.name); made += 1
        print(f'{vid:9s} {kk:8s} {text}', flush=True)
    keep = set(k_ + '.ogg' for k_ in keys)
    for f in os.listdir(OUT):
        if f.endswith('.ogg') and f not in keep: os.unlink(os.path.join(OUT, f))
    present = sorted(k_ for k_ in set(keys) if os.path.exists(os.path.join(OUT, k_ + '.ogg')))
    with open(os.path.join(ROOT, 'src', 'voice-index.js'), 'w') as f:
        f.write('// generated by tools/voices/make_voices.py: the lines that have a recorded clip in assets/voice/\n')
        f.write('export const VOICE_KEYS = new Set(' + json.dumps(' '.join(present)) + ".split(' '));\n")
    print(f'made {made}, {len(present)} clips in total')

if __name__ == '__main__': main()
