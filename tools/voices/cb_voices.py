#!/usr/bin/env python3
"""Record every spoken line with Chatterbox Multilingual (Resemble AI, MIT licence), an expressive open-source speech model.
Usage: python cb_voices.py [--only vid,vid] [--keys k1,k2] [--force] [--refs]
Each character's identity (the speaker fingerprints) comes from a short reference clip in refs/<vid>.ogg (made with --refs
from that character's synthetic Kokoro recordings, so no real person's voice is copied). The acoustic prompt comes from
refs/_accent_ru.ogg, the model's own natural voice speaking Russian, and lines are generated with the Russian language
setting: English with a thick Russian accent, and without the synthetic, metallic edge a Kokoro prompt carries. Same file names as make_voices.py, so the game
needs no changes. Mood sets how much the model acts: more for angry and urgent lines, less for sad ones."""
import json, os, re, subprocess, sys, tempfile, time
import numpy as np, soundfile as sf, torch
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
src = open(os.path.join(HERE, 'make_voices.py')).read()
ns = {'re': re, 'os': os, '__file__': os.path.join(HERE, 'make_voices.py')}; exec(src[src.index('ROOT ='):src.index('def main')].replace('from accent_de import german', ''), ns)
key, spoken, OUT, ROOT = ns['key'], ns['spoken'], ns['OUT'], ns['ROOT']
ns['GERMAN_RE'] = ns['GERMAN_RE']
REFS = os.path.join(HERE, 'refs')
# exaggeration (how much it acts), cfg (lower = calmer, more even pace)
PACE = 2.5
# said the way they should sound by a Russian-accented speaker in Germany; numbers in words (digits are read in Russian)
SAY = {'Autobahnpolizei': 'Autobahn-Politsai', 'Polizei': 'Politsai', 'Kommissar': 'Kommissahr'}
DIGITS = dict(zip('123456789', 'one two three four five six seven eight nine'.split()))
NUMW = {**DIGITS, '0': 'zero', '10': 'ten', '1000': 'thousand', '5000': 'five thousand'}
def say(t):
    for a, b in SAY.items(): t = re.sub(r'\b' + a + r'\b', b, t)
    t = re.sub(r'\b([AP])(\d)\b', lambda m: m.group(1) + ' ' + DIGITS[m.group(2)], t)
    return re.sub(r'\b(\d)\b', lambda m: DIGITS[m.group(1)], t)
# Words with the long "i" (I, my, drive, died...) are written in Cyrillic, sound by sound: read as English letters
# the Russian-accented model sometimes says "ee" ("I" -> "ee", "died" -> "deed"). Sounds from the CMU dictionary
# (pip install cmudict).
ARPA = {'AA': 'а', 'AE': 'э', 'AH': 'а', 'AO': 'о', 'AW': 'ау', 'AY': 'ай', 'B': 'б', 'CH': 'ч', 'D': 'д', 'DH': 'з', 'EH': 'э', 'ER': 'эр', 'EY': 'эй',
        'F': 'ф', 'G': 'г', 'HH': 'х', 'IH': 'и', 'IY': 'и', 'JH': 'дж', 'K': 'к', 'L': 'л', 'M': 'м', 'N': 'н', 'NG': 'нг', 'OW': 'оу', 'OY': 'ой',
        'P': 'п', 'R': 'р', 'S': 'с', 'SH': 'ш', 'T': 'т', 'TH': 'с', 'UH': 'у', 'UW': 'у', 'V': 'в', 'W': 'у', 'Y': 'й', 'Z': 'з', 'ZH': 'ж'}
_cmu = None
def cmu():
    global _cmu
    if _cmu is None:
        import cmudict; _cmu = cmudict.dict()
    return _cmu
def long_i(t):
    """the line with its long-i words in Cyrillic, and how many long-i sounds it has"""
    n = 0
    def w(mt):
        nonlocal n; word = mt.group(0); pr = cmu().get(word.lower())
        if not pr or not any(x.startswith('AY') for x in pr[0]): return word
        n += sum(x.startswith('AY') for x in pr[0]); c = ''.join(ARPA[re.sub(r'\d', '', x)] for x in pr[0])
        return c[0].upper() + c[1:] if word[0].isupper() else c
    return re.sub(r"[A-Za-z]+(?:'[a-z]+)?", w, t), n
_ph = None
def phonemes(a, sr):
    """what was said, as IPA phonemes (a wav2vec2 phoneme recogniser), to check the long-i sounds"""
    global _ph
    import torch
    if _ph is None:
        from transformers import Wav2Vec2FeatureExtractor, AutoModelForCTC
        from huggingface_hub import hf_hub_download
        M = 'facebook/wav2vec2-lv-60-espeak-cv-ft'
        _ph = (Wav2Vec2FeatureExtractor.from_pretrained(M), AutoModelForCTC.from_pretrained(M).eval(), {v: k for k, v in json.load(open(hf_hub_download(M, 'vocab.json'))).items()})
    fe, model, inv = _ph
    x = np.interp(np.arange(0, len(a), sr / 16000), np.arange(len(a)), a).astype(np.float32)
    with torch.inference_mode(): ids = model(fe(x, sampling_rate=16000, return_tensors='pt').input_values).logits.argmax(-1)[0].tolist()
    out, prev = [], None
    for i in ids:
        if i != prev and not inv.get(i, '<').startswith('<'): out.append(inv[i])
        prev = i
    return out
# lower than the model's default 0.8: steadier, so a character keeps one accent from line to line
TEMP = 0.65
MOOD = {'angry': (0.85, 0.35), 'urgent': (0.75, 0.4), 'smile': (0.6, 0.5), 'smirk': (0.6, 0.5), 'sad': (0.4, 0.5), 'neutral': (0.55, 0.5)}

def load(f, sr=24000):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'],
                                        capture_output=True, check=True).stdout, dtype=np.float32)

def make_refs(lines, only):
    # ~10 s of each character: their longest lines from the current recordings, a short pause between
    by = {}
    for ln in lines: by.setdefault(ln['vid'], []).append(ln['raw'])
    for vid, raws in by.items():
        if only and vid not in only: continue
        parts, total = [], 0.0
        for raw in sorted(raws, key=len, reverse=True):
            f = os.path.join(OUT, key(vid, raw) + '.ogg')
            if not os.path.exists(f): continue
            a = load(f); nz = np.where(np.abs(a) > 0.01)[0]
            if not len(nz): continue
            parts += [a[nz[0]:nz[-1]], np.zeros(7200, np.float32)]; total += (nz[-1] - nz[0]) / 24000
            if total > 10: break
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tf: sf.write(tf.name, np.concatenate(parts), 24000)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tf.name, '-c:a', 'libopus', '-b:a', '64k', os.path.join(REFS, vid + '.ogg')], check=True)
        os.unlink(tf.name); print('ref', vid, round(total, 1), 's', flush=True)

def main():
    only = set(sys.argv[sys.argv.index('--only') + 1].split(',')) if '--only' in sys.argv else None
    force = '--force' in sys.argv; keys_only = set(sys.argv[sys.argv.index('--keys') + 1].split(',')) if '--keys' in sys.argv else None; cap = int(sys.argv[sys.argv.index('--max') + 1]) if '--max' in sys.argv else 0; per = {}
    lines = json.load(open(os.path.join(HERE, 'lines.json')))
    if '--refs' in sys.argv: make_refs(lines, only); return
    import dataclasses
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS, Conditionals
    from faster_whisper import WhisperModel
    torch.set_num_threads(os.cpu_count() or 4)
    det = lambda x: x.detach().clone() if torch.is_tensor(x) else x
    cl = lambda c: Conditionals(dataclasses.replace(c.t3, **{f.name: det(getattr(c.t3, f.name)) for f in dataclasses.fields(c.t3)}), {k: det(v) for k, v in c.gen.items()})
    m = ChatterboxMultilingualTTS.from_pretrained(device='cpu'); cur = None; keys, made = [], 0; t0 = time.time()
    asr = WhisperModel('small', device='cpu', compute_type='int8')
    def wav(f):
        p = os.path.join(tempfile.gettempdir(), 'cb_' + os.path.basename(f) + '.wav'); sf.write(p, load(f), 24000); return p
    m.prepare_conditionals(wav(os.path.join(REFS, '_accent_ru.ogg'))); accent = cl(m.conds)
    norm = lambda t: re.sub(r"[^a-z' ]", ' ', t.lower()).split()
    def missing(a, text):
        # share of the line's English words the recogniser can't hear (skipped or garbled); German words don't count
        p = os.path.join(tempfile.gettempdir(), 'cb_take.wav'); sf.write(p, a, m.sr)
        segs, _ = asr.transcribe(p, beam_size=1, language='en'); heard = set(norm(re.sub(r'\d+', lambda d: ' '.join(NUMW.get(c, c) for c in d.group(0)) if len(d.group(0)) == 1 else NUMW.get(d.group(0), d.group(0)), ' '.join(x.text for x in segs))))
        want = [w for w in norm(re.sub(ns['GERMAN_RE'], ' ', text)) if len(w) > 2]
        return sum(w.rstrip("'s") not in {h.rstrip("'s") for h in heard} for w in want) / max(1, len(want))
    for ln in lines:
        vid, raw = ln['vid'], ln['raw']; kk = key(vid, raw); keys.append(kk)
        if only and vid not in only: continue
        if keys_only and kk not in keys_only: continue
        if cap and len(raw.split()) < 5: continue
        if cap and per.get(vid, 0) >= cap: continue
        per[vid] = per.get(vid, 0) + 1
        dst = os.path.join(OUT, kk + '.ogg')
        if os.environ.get('SINCE') and os.path.exists(dst) and os.path.getmtime(dst) > float(os.environ['SINCE']): continue   # resume a run: clips made since then are done
        if os.path.exists(dst) and not force and os.path.getmtime(dst) > max(os.path.getmtime(os.path.join(REFS, vid + '.ogg')), os.path.getmtime(os.path.join(REFS, '_accent_ru.ogg'))): continue
        if cur != vid:
            m.prepare_conditionals(wav(os.path.join(REFS, vid + '.ogg'))); who = cl(m.conds); cur = vid
            voice = cl(accent); voice.gen['embedding'] = who.gen['embedding']; voice.t3.speaker_emb = who.t3.speaker_emb
        ex, cfg = MOOD.get(ln.get('mood') or 'neutral', MOOD['neutral'])
        text = spoken(raw); line = say(text)
        if ln.get('mood') in ('angry', 'urgent'): line = re.sub(r'(?<!\.)\.(?=\s|$)', '!', line)
        # a take can skip or garble words, or add stray sounds: each take is checked by a speech recogniser and by its
        # pace (and the long-i sounds by a phoneme recogniser), and up to three takes are made (another seed each time); the best one is kept
        words = len(text.split()); best = None; line, n_ai = long_i(line)
        for take in range(int(os.environ.get('TAKES', '3'))):
            torch.manual_seed((int(kk, 36) + 7919 * take) % 2**31); m.conds = cl(voice)
            with torch.inference_mode(): a = m.generate(line, language_id='ru', exaggeration=ex, cfg_weight=cfg, temperature=TEMP).squeeze().numpy().astype(np.float32)
            nz = np.where(np.abs(a) > 0.01 * (np.max(np.abs(a)) or 1))[0]
            if len(nz): a = a[max(0, nz[0] - 480):nz[-1] + 1200]
            rate = words / max(0.1, len(a) / m.sr); miss = missing(a, text)
            err = miss * 3 + (0 if 1.4 <= rate <= 3.4 or words < 3 else abs(np.log(rate / 2.5)))
            if n_ai: err += 0.4 * max(0, n_ai - phonemes(a, m.sr).count('aɪ'))   # each long i said as "ee" counts against the take
            if best is None or err < best[0]: best = (err, a, take, miss)
            if err <= 0.2: break
        a = best[1]
        rms = float(np.sqrt(np.mean(a ** 2))) or 1e-6           # same loudness rules as make_voices.py
        a *= min(10 ** (-20 / 20) / rms, 0.89 / (float(np.max(np.abs(a))) or 1e-6))
        a = np.concatenate([np.zeros(1440, np.float32), a, np.zeros(2880, np.float32)])
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tf: sf.write(tf.name, a, m.sr)
        # pace: anything over PACE words a second is slowed (pitch kept) by up to 15 %
        tempo = max(0.85, min(1.0, PACE / (len(text.split()) / (len(a) / m.sr - 0.18))))
        # the model's vocoder leaves a faint line at 6 kHz (a quarter of its sample rate): notch it out, twice
        flt = (f'atempo={tempo:.3f},' if tempo < 0.995 else '') + 'bandreject=f=6000:width_type=q:w=6,bandreject=f=6000:width_type=q:w=6,lowpass=f=7500:p=2'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tf.name, '-ac', '1', '-af', flt, '-c:a', 'libopus', '-b:a', '56k', '-application', 'audio', dst], check=True)
        os.unlink(tf.name); made += 1
        print(f'{made:4d} {time.time() - t0:7.0f}s {vid:9s} {kk:8s} take {best[2] + 1} missing {best[3]:.0%}  {line}', flush=True)
    present = sorted(k_ for k_ in set(keys) if os.path.exists(os.path.join(OUT, k_ + '.ogg')))
    with open(os.path.join(ROOT, 'src', 'voice-index.js'), 'w') as f:
        f.write('// generated by tools/voices/make_voices.py / cb_voices.py: the lines that have a recorded clip in assets/voice/\n')
        f.write('export const VOICE_KEYS = new Set(' + json.dumps(' '.join(present)) + ".split(' '));\n")
    print(f'made {made}, {len(present)} clips in total')

if __name__ == '__main__': main()
