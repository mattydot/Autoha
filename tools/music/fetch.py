"""Downloads the radio's songs, converts them to Opus (48 kbps stereo, loudness-matched to -16 LUFS) into
assets/music/, and writes src/music.js and assets/music/CREDITS.md. Every song is CC0 (public domain) or
CC-BY (free to use in a game with a credit); share-alike (CC-BY-SA) songs were left out on purpose.
The vocal songs are Josh Woodward's (joshwoodward.com), hosted on the Free Music Archive; his FAQ allows games and
commercial use with attribution.
python tools/music/fetch.py <download dir>"""
import json, os, subprocess, sys, urllib.parse, urllib.request, zipfile, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
KM = ('Kevin MacLeod', 'CC-BY 4.0', 'https://incompetech.com/music/royalty-free/mp3-royaltyfree/{}.mp3', 'https://incompetech.com')
OGA = 'https://opengameart.org/sites/default/files/'
# station: (title, artist, licence, url, page)
SONGS = {
  'puls': [('California Lullabye', 'Josh Woodward', 'CC-BY 4.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/blocSonic/Josh_Woodward/The_Beautiful_Machine/Josh_Woodward_-_01_-_California_Lullabye.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/The_Beautiful_Machine/JoshWoodward-TBM-01-CaliforniaLullabye/'),
           ('Airplane Mode', 'Josh Woodward', 'CC-BY 4.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/blocSonic/Josh_Woodward/The_Beautiful_Machine/Josh_Woodward_-_21_-_Airplane_Mode.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/The_Beautiful_Machine/JoshWoodward-TBM-11-AirplaneMode/'),
           ('Swansong', 'Josh Woodward', 'CC-BY 3.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/blocSonic/Josh_Woodward/Breadcrumbs/Josh_Woodward_-_01_-_Swansong.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/Breadcrumbs/JoshWoodward-Breadcrumbs-01-Swansong/'),
           ('Show Me', 'Josh Woodward', 'CC-BY 4.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/blocSonic/Josh_Woodward/Addressed_to_the_Stars/Josh_Woodward_-_27_-_Show_Me.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/Addressed_to_the_Stars_1995/JoshWoodward-AttS-14-ShowMe_1733/'),
           ('Princess', 'Josh Woodward', 'CC-BY 4.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/blocSonic/Josh_Woodward/Addressed_to_the_Stars/Josh_Woodward_-_23_-_Princess.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/Addressed_to_the_Stars_1995/JoshWoodward-AttS-12-Princess_1530/'),
           ('Stickybee', 'Josh Woodward', 'CC-BY 3.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/ccCommunity/Josh_Woodward/Dirty_Wings/Josh_Woodward_-_02_-_Stickybee.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/Dirty_Wings/JoshWoodward-DW-02-Stickybee/'),
           ('Morning Blue', 'Josh Woodward', 'CC-BY 3.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/blocSonic/Josh_Woodward/The_Simple_Life_Part_1/Josh_Woodward_-_15_-_Morning_Blue.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/The_Simple_Life_Part_1/JoshWoodward-TheSimpleLife-108-MorningBlue/'),
           ('Raving Energy',) + KM, ('Brain Dance',) + KM, ('Cipher',) + KM],
  'rock': [('The Bottom', 'Josh Woodward', 'CC-BY 3.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/blocSonic/Josh_Woodward/The_Simple_Life_Part_1/Josh_Woodward_-_17_-_The_Bottom.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/The_Simple_Life_Part_1/JoshWoodward-TheSimpleLife-109-TheBottom/'),
           ('Already There', 'Josh Woodward', 'CC-BY 3.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/blocSonic/Josh_Woodward/Ashes/Josh_Woodward_-_07_-_Already_There.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/Ashes/JoshWoodward-Ashes-07-AlreadyThere/'),
           ('Gallows Hill', 'Josh Woodward', 'CC-BY 3.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/ccCommunity/Josh_Woodward/Dirty_Wings/Josh_Woodward_-_11_-_Gallows_Hill.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/Dirty_Wings/JoshWoodward-DW-11-GallowsHill/'),
           ('Perfect', 'Josh Woodward', 'CC-BY 4.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/blocSonic/Josh_Woodward/Addressed_to_the_Stars/Josh_Woodward_-_09_-_Perfect.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/Addressed_to_the_Stars_1995/JoshWoodward-AttS-05-Perfect_1052/'),
           ('Release', 'Josh Woodward', 'CC-BY 4.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/blocSonic/Josh_Woodward/Addressed_to_the_Stars/Josh_Woodward_-_01_-_Release.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/Addressed_to_the_Stars_1995/JoshWoodward-AttS-01-Release_1841/'),
           ('Insomnia', 'Josh Woodward', 'CC-BY 3.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/ccCommunity/Josh_Woodward/Dirty_Wings/Josh_Woodward_-_03_-_Insomnia.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/Dirty_Wings/JoshWoodward-DW-03-Insomnia/'),
           ('Sundown', 'Josh Woodward', 'CC-BY 4.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/blocSonic/Josh_Woodward/Crawford_Street/Josh_Woodward_-_23_-_Sundown.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/Crawford_Street/JoshWoodward-CrawfordStreet-12-Sundown/'),
           ('Once Tomorrow', 'Josh Woodward', 'CC-BY 3.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/blocSonic/Josh_Woodward/Breadcrumbs/Josh_Woodward_-_17_-_Once_Tomorrow.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/Breadcrumbs/JoshWoodward-Breadcrumbs-09-OnceTomorrow/'),
           ('I Want To Destroy Something Beautiful', 'Josh Woodward', 'CC-BY 3.0', 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/Creative_Commons/Josh_Woodward/Dirty_Wings/Josh_Woodward_-_01_-_I_Want_To_Destroy_Something_Beautiful.mp3', 'https://freemusicarchive.org/music/Josh_Woodward/Dirty_Wings/JoshWoodward-DW-01-IWantToDestroySomethingBeautiful/')],
  'nacht': [('Midnight Drive', 'congusbongus', 'CC0', OGA + 'midnight_drive.ogg', 'https://opengameart.org/content/midnight-drive'),
            ('Synth Wave', 'Pro Sensory', 'CC0', OGA + 'Synth%20Wave_0.mp3', 'https://opengameart.org/content/synth-wave'),
            ('Cold Night', 'Kim Lightyear', 'CC-BY 3.0', OGA + 'Kim%20Lightyear%20-%20Cold%20Night_0.mp3', 'https://opengameart.org/content/cold-night'),
            ('Maximum Overdrive', 'Bogart VGM', 'CC-BY 3.0', OGA + 'maximum_overdrive_9.mp3', 'https://opengameart.org/content/maximum-overdrive'),
            ('Future Travel', 'Zodik', 'CC-BY 3.0', OGA + 'Zodik%20-%20Future%20Travel_0.ogg', 'https://opengameart.org/content/zodik-future-travel'),
            ('Newer Wave',) + KM],
  'drift': [('Club Diver',) + KM, ('Cut and Run',) + KM, ('Cephalopod',) + KM, ('Latin Industries',) + KM, ('Just Nasty',) + KM,
            ('Wasteland Overdrive', 'Matthew Pablo', 'CC-BY 3.0', OGA + 'Wasteland%20Overdrive.zip', 'https://opengameart.org/content/wasteland-overdrive')],
}

def slug(t): return re.sub(r'[^a-z0-9]+', '-', t.lower()).strip('-')

def main():
    dl = sys.argv[1]; os.makedirs(dl, exist_ok=True); out = os.path.join(ROOT, 'assets', 'music'); os.makedirs(out, exist_ok=True)
    js, credits = {}, []
    for st, songs in SONGS.items():
        js[st] = []
        for title, artist, lic, url, page in songs:
            if '{}' in url: url = url.format(urllib.parse.quote(title))
            src = os.path.join(dl, slug(title) + os.path.splitext(urllib.parse.urlparse(url).path)[1])
            if not os.path.exists(src):
                req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req, timeout=120) as r, open(src, 'wb') as f: f.write(r.read())
            if src.endswith('.zip'):
                with zipfile.ZipFile(src) as z:
                    names = sorted([n for n in z.namelist() if n.lower().endswith(('.ogg', '.mp3', '.wav'))], key=lambda n: -z.getinfo(n).file_size)
                    inner = os.path.join(dl, slug(title) + os.path.splitext(names[0])[1])
                    with open(inner, 'wb') as f: f.write(z.read(names[0]))
                src = inner
            dst = slug(title) + '.ogg'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-ac', '2', '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'on', os.path.join(out, dst)], check=True)
            dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', os.path.join(out, dst)], capture_output=True, text=True).stdout or 0)
            js[st].append({'t': title, 'a': artist, 'f': dst, 'l': lic})
            credits.append(f'- "{title}" by {artist}, {lic}, {page if page.startswith("http") and ("opengameart" in page or "freemusicarchive" in page) else "incompetech.com"} ({dur / 60:.1f} min)')
            print(st, title, artist, lic, f'{dur:.0f}s', flush=True)
    with open(os.path.join(ROOT, 'src', 'music.js'), 'w') as f:
        f.write('// The songs on the radio: real recordings under licences that allow use in a game (see assets/music/CREDITS.md).\n')
        f.write('// t = title, a = artist, f = file in assets/music/, l = licence. Written by tools/music/fetch.py.\n')
        f.write('export const SONGS = ' + json.dumps(js, ensure_ascii=False, indent=1) + ';\n')
    with open(os.path.join(out, 'CREDITS.md'), 'w') as f:
        f.write('# Radio music\n\nAll songs are CC0 (public domain) or Creative Commons Attribution (CC-BY): free to use in a game, with this credit.\n'
                'Kevin MacLeod tracks: "Title" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0, '
                'https://creativecommons.org/licenses/by/4.0/\nCC-BY 3.0: https://creativecommons.org/licenses/by/3.0/  CC0: https://creativecommons.org/publicdomain/zero/1.0/\n\n'
                'Songs were converted to Opus and loudness-matched; otherwise unchanged.\n\n' + '\n'.join(credits) + '\n')

if __name__ == '__main__': main()
