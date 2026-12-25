#!/usr/bin/env python3
"""Record every spoken line with Chatterbox (Resemble AI, MIT licence): an expressive open-source speech model.
Usage: python cb_voices.py [--only vid,vid] [--keys k1,k2] [--force] [--refs]
Each character's voice comes from a short reference clip in refs/<vid>.ogg (made with --refs from that character's
synthetic Kokoro recordings, so no real person's voice is copied). Same file names as make_voices.py, so the game
needs no changes. Mood sets how much the model acts: more for angry and urgent lines, less for sad ones."""
import json, os, re, subprocess, sys, tempfile, time
import numpy as np, soundfile as sf, torch
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
src = open(os.path.join(HERE, 'make_voices.py')).read()
ns = {'re': re, 'os': os, '__file__': os.path.join(HERE, 'make_voices.py')}; exec(src[src.index('ROOT ='):src.index('def main')].replace('from accent_de import german', ''), ns)
key, spoken, OUT, ROOT = ns['key'], ns['spoken'], ns['OUT'], ns['ROOT']
REFS = os.path.join(HERE, 'refs')
# exaggeration (how much it acts), cfg (lower = calmer, more even pace)
PACE = 2.5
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
    from chatterbox.tts import ChatterboxTTS
    torch.set_num_threads(os.cpu_count() or 4)
    m = ChatterboxTTS.from_pretrained(device='cpu'); cur = None; keys, made = [], 0; t0 = time.time()
    for ln in lines:
        vid, raw = ln['vid'], ln['raw']; kk = key(vid, raw); keys.append(kk)
        if only and vid not in only: continue
        if keys_only and kk not in keys_only: continue
        if cap and len(raw.split()) < 5: continue
        if cap and per.get(vid, 0) >= cap: continue
        per[vid] = per.get(vid, 0) + 1
        dst = os.path.join(OUT, kk + '.ogg')
        if os.path.exists(dst) and not force and os.path.getmtime(dst) > os.path.getmtime(os.path.join(REFS, vid + '.ogg')): continue
        if cur != vid:
            ref = os.path.join(tempfile.gettempdir(), 'cbref_' + vid + '.wav'); sf.write(ref, load(os.path.join(REFS, vid + '.ogg')), 24000)
            m.prepare_conditionals(ref); cur = vid
        ex, cfg = MOOD.get(ln.get('mood') or 'neutral', MOOD['neutral'])
        text = spoken(raw)
        if ln.get('mood') in ('angry', 'urgent'): text = re.sub(r'(?<!\.)\.(?=\s|$)', '!', text)
        # short lines sometimes come out with words skipped (too fast) or stray sounds (too slow): retake with
        # another seed, up to four takes, and keep the one whose pace is nearest a natural 2.5 words a second
        words = len(text.split()); best = None
        for take in range(4):
            torch.manual_seed((int(kk, 36) + 7919 * take) % 2**31)
            with torch.inference_mode(): a = m.generate(text, exaggeration=ex, cfg_weight=cfg).squeeze().numpy().astype(np.float32)
            nz = np.where(np.abs(a) > 0.01 * (np.max(np.abs(a)) or 1))[0]
            if len(nz): a = a[max(0, nz[0] - 480):nz[-1] + 1200]
            rate = words / max(0.1, len(a) / m.sr)
            err = abs(np.log(rate / 2.5))
            if best is None or err < best[0]: best = (err, a)
            if words < 3 or 1.4 <= rate <= 3.4: break
        a = best[1]
        rms = float(np.sqrt(np.mean(a ** 2))) or 1e-6           # same loudness rules as make_voices.py
        a *= min(10 ** (-20 / 20) / rms, 0.89 / (float(np.max(np.abs(a))) or 1e-6))
        a = np.concatenate([np.zeros(1440, np.float32), a, np.zeros(2880, np.float32)])
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tf: sf.write(tf.name, a, m.sr)
        # pace: anything over PACE words a second is slowed (pitch kept) by up to 15 %
        tempo = max(0.85, min(1.0, PACE / (len(text.split()) / (len(a) / m.sr - 0.18))))
        # the model's vocoder leaves a faint line at 6 kHz (a quarter of its sample rate): notch it out, twice
        flt = (f'atempo={tempo:.3f},' if tempo < 0.995 else '') + 'bandreject=f=6000:width_type=q:w=6,bandreject=f=6000:width_type=q:w=6,lowpass=f=7500:p=2'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tf.name, '-ac', '1', '-af', flt, '-c:a', 'libopus', '-b:a', '40k', '-application', 'audio', dst], check=True)
        os.unlink(tf.name); made += 1
        print(f'{made:4d} {time.time() - t0:7.0f}s {vid:9s} {kk:8s} {text}', flush=True)
    present = sorted(k_ for k_ in set(keys) if os.path.exists(os.path.join(OUT, k_ + '.ogg')))
    with open(os.path.join(ROOT, 'src', 'voice-index.js'), 'w') as f:
        f.write('// generated by tools/voices/make_voices.py / cb_voices.py: the lines that have a recorded clip in assets/voice/\n')
        f.write('export const VOICE_KEYS = new Set(' + json.dumps(' '.join(present)) + ".split(' '));\n")
    print(f'made {made}, {len(present)} clips in total')

if __name__ == '__main__': main()
