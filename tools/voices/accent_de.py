"""German accent on English, as sound swaps on the model's American-English phonemes.
Every swap lands on a sound the model knows well (no glottal stops or invented vowels, which made the old London
rules slur), so speech stays clear:  th -> s / z ("ze sing"),  final b d g z v -> p t k s f ("bet" for "bad"),
and at full strength also  w -> v ("vee"),  the "a" of "bad" -> the "e" of "bed",  and a German "-er" (ɐ).
strength 0: none, 1: light (th and hard endings), 2: full."""
import re

END = r'(?=[\s.,!?;:…—"”]|$)'          # end of a word
START = r'(^|[\s"“(])([ˈˌ]?)'          # start of a word, keeping a stress mark


def german(ph, strength=2):
    if not strength: return ph
    ph = ph.replace('θ', 's').replace('ð', 'z')
    # German hardens voiced sounds at the end of a word
    for a, b in (('dʒ', 'tʃ'), ('ʤ', 'ʧ'), ('b', 'p'), ('d', 't'), ('ɡ', 'k'), ('z', 's'), ('v', 'f'), ('ʒ', 'ʃ')):
        ph = re.sub(a + END, b, ph)
    if strength >= 2:
        ph = re.sub(START + 'w', r'\1\2v', ph)
        ph = ph.replace('æ', 'ɛ')
        ph = re.sub('ɚ' + END, 'ɐ', ph)
    return ph


if __name__ == '__main__':
    for s in ('ðə θˈɪŋ ɪz, wiː wɜː bˈæd.', 'wˈɑːtʃ ðə tɹˈæfɪk. wɪð ðæt bˈæɡ, ðeɪ wʊd dʒˈʌdʒ.', 'ˈɔːlwˌeɪz bˈɛtɚ.'):
        print(s, '->', german(s, 2), '|', german(s, 1))
