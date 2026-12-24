"""London street speech (Multicultural London English) as sound changes on the model's British phonemes.
The model has no London voice, so the accent is built from what MLE does differently from posh British:
  th -> f (think, nothing, mouth); 'the/this/that' -> d; 'brother' -> v (bruvva)
  t dropped to a glottal stop between vowels and at the end of a word (be'er, wa'er, ge', wha')
  FACE and GOAT and MOUTH as long single vowels (mate -> meet-ish [eː], go -> [oː], out -> [aː])
  STRUT lowered (but, love -> [ɐ]); unstressed -ing -> -in (doing -> doin)
'light' keeps only the dropped t's and -in: an ordinary relaxed British voice, nothing posh."""
import re

V = 'aeiouæɐɑɒɔəɚɛɜɪʊʌyøœɨʉɯɤ'                        # vowel letters in the model's set
STRESS = 'ˈˌ'

def _word(w, full):
    m = re.match(r'^(.*?)([,.!?;:…—"“”]*)$', w); core, tail = m.group(1), m.group(2)
    if not core: return w
    if full:
        core = core.replace('θ', 'f')
        core = re.sub(r'^([ˈˌ]?)ð', r'\1d', core)        # the, this, that, there -> d
        core = core.replace('ð', 'v')                    # brother, other -> v
        core = core.replace('eɪ', 'eː').replace('əʊ', 'oː').replace('aʊ', 'aː').replace('ʌ', 'ɐ')
    # t -> glottal stop: between vowels when the next vowel is not stressed, and at the end of the word
    # (not after s/f/k/p, where it would turn to mush, and never in ts/tʃ)
    core = re.sub(r'(?<=[' + V + 'ː])t(?=[' + V + '])', 'ʔ', core)
    core = re.sub(r'(?<=[' + V + 'ːnlɹ])t$', 'ʔ', core)
    # unstressed -ing -> -in in words of two syllables or more
    if re.search(r'[' + V + r'].*ɪŋ$', core) and not re.search(r'[ˈˌ]ɪŋ$', core): core = core[:-2] + 'ɪn'
    return core + tail

def london(ph, kind):
    if kind not in ('mle', 'light'): return ph
    return ' '.join(_word(w, kind == 'mle') for w in ph.split(' '))

if __name__ == '__main__':
    s = 'aɪ θˈɪŋk ðat ɪz ðə θˈɪŋ, bɹˈʌðə. wˌɒt ɑː juː dˌuːɪŋ ˌəʊvə ðˈeə? bˈɛtə ɡɛt ˌaʊtəv ðə wˈeɪ, mˈeɪt. aɪ nˈəʊ, ɹˈaɪt? nˈʌθɪŋ. wˈeɪt ɐ mˈɪnɪt. lˈɪtəl bˈɒtəl ɒv wˈɔːtə.'
    print(london(s, 'mle')); print(london(s, 'light'))
