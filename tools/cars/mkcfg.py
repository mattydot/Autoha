# Writes cars.json: which licensed model each car starts from and what is changed on it.
import json, os
D = 'dark'; S = '20f9af9b'
PC = {'Compact Body': {'Body': [0, 170, 220]}, 'Coupe Body': {'Body_0': [0, 60, 215]}, 'Hatchback Body': {'Body_1': [250, 235, 0]}, 'minivan body': {'Body_2': [100, 0, 0]}, 'Offroad Body': {'Body_3': [45, 60, 0]}, 'Pickup Body': {'Body_4': [0, 100, 45]}, 'Sedan Body': {'Body_5': [165, 145, 45]}, 'Sport body': {'Body_6': [245, 0, 0]}, 'SUV Body': {'Body_7': [34, 34, 34]}, 'Wagon Body': {'Body_8': [90, 145, 155]}}
def pk(n, L, **k): return dict(src=S, pick=n, L=L, paintcol=PC[n], **k)
DZ = {'paint': r'^[Bb]ody(color|Color)?$|_body$|^BODY$', 'cab': r'INTERIOR|interior|void|VOID'}      # DanielZhabotinsky's cars: painted parts are their own material
UCB = dict(slots=DZ, recol={})
def dz(src, L, **k): k.setdefault('slots', DZ); return dict(src=src, L=L, **k)
E95 = {'paint': r'^Material\.018$', 'glass': r'^Material\.0(19|20)$', 'tail': r'^(Material\.0(57|67|68)|material_0)$', 'head': r'^Material\.06[1-6]$', 'chrome': r'^Material$', 'drop': r'^Material\.0(69|70|71|72)$'}
sport = dict(player=True, atlas=1024, btex=768, tris=42000)
C = {
 '_rims': {
  'five': dict(src='aed05c29', L=4.5, slots={'lamp': 'back_light', 'cab': 'car_paint', 'rim': r'^wheel|^disk', 'rest': r'rubber|chrome'}),
  'star': dict(src='f17b9d37', L=4.5, slots={'rim': r'rims|metal', 'rest': r'rubber|tire|brake|plastic|chrome'}),
  'blade': dict(src='9363e931', L=4.5, slots={'rim': r'rims|metal', 'rest': r'rubber|tire|brake|plastic|chrome'}),
  'multi': dict(src='452cd113', L=4.5, slots={'rim': r'Rim|Bolts', 'rest': r'Wheesl|Break|Brake|black|Black'}),
  'spoke': dict(src='f4eeef5a', L=4.5, slots={'rim': r'rimstar|grey', 'rest': r'tire|black'}),
  'stamp': dict(src='eea27638', L=4.5)},
 # ---- traffic ----
 'compact': pk('Compact Body', 3.95, grille=[dict(shape=[[.26, .56], [.34, .64]], bars='h', n=3)]),
 'city': dz('122a22d2', 3.62), 'hatch': pk('Hatchback Body', 4.28, grille=[dict(shape=[[.42, .61], [.46, .70]], bars='h', n=4)]),
 'sedan': pk('Sedan Body', 4.72, grille=[dict(shape=[[.3, .58], [.36, .74]], bars='h', n=5, frame='chrome', badge=.67)]),
 'wagon': pk('Wagon Body', 4.8, grille=[dict(shape=[[.3, .6], [.36, .75]], bars='mesh', n=5, frame='chrome')]),
 'suv': pk('SUV Body', 4.8, dark=.62, bright=1.3, hue=.97, gam=.5, grille=[dict(shape=[[.44, .78], [.5, 1.0]], bars='v', n=14, frame='chrome')]),
 'mpv': pk('minivan body', 4.75, dark=.3), 'bus': pk('minivan body', 5.1, sz=1.13, dark=.3, grille=[dict(shape=[[.36, .72], [.42, .9]], bars='h', n=4)]),
 'coupe': pk('Coupe Body', 4.45), 'pickup': pk('Pickup Body', 5.3, grille=[dict(shape=[[.4, .74], [.44, 1.02]], bars='h', n=5, frame='chrome')]),
 'offroad': pk('Offroad Body', 4.25, dark=.5, bright=1.9, hue=.93, grille=[dict(shape=[[.4, .82], [.42, 1.02]], bars='mesh', n=5)]),
 'crossover': dict(src='suvc', L=4.55, btex=512, lampglass='^material', allpaint='^body$', grille=[dict(shape=[[.4, .5], [.52, .82]], bars='mesh', n=7)]),
 'classic': dz('5c17c582', 4.3), 'oldie': dz('eea27638', 4.6), 'roadster': dz('b2261c47', 4.2),
 'ev': dict(src='95f32d0d', shell=True, L=4.75, rim='five', slots=E95), 'limo': dict(src='95f32d0d', shell=True, L=5.2, rim='five', slots=E95), 'van': dict(src='postvan', L=5.4, paintcol={'postvan': [0, 45, 105]}, grille=[dict(shape=[[.5,.66],[.5,1.06]], bars='h', n=7)], also={'postvan': [255, 230, 0]}),
 # ---- the player's cars ----
 'golfo': dz('122a22d2', 3.95, **sport, rim='stamp', spoiler=[dict(kind='roof', w=1.02, d=.12, h=.03, paint=1)]),
 'drei': dz('5c17c582', 4.47, **sport, rim='stamp', spoiler=[dict(kind='lip', w=1.2, h=.03, paint=1)]),
 'd250': dz('eea27638', 4.74, **sport),
 'gti': pk('Hatchback Body', 4.22, **sport, rim='five', low=.03, grille=[dict(shape=[[.40,.58],[.46,.70]], bars='mesh', n=4)], spoiler=[dict(kind='roof', w=1.12, d=.2, h=.05)]),
 'drei330': pk('Sedan Body', 4.55, **sport, rim='five', low=.03, grille=[dict(shape=[[.3,.53],[.36,.70]], bars='v', n=13, frame='chrome')], spoiler=[dict(kind='lip', w=1.3, h=.035, paint=1)]),
 's4': pk('Wagon Body', 4.6, **sport, rim='five', low=.03, grille=[dict(shape=[[.26,.5],[.38,.71]], bars='mesh', n=5)], spoiler=[dict(kind='roof', w=1.15, d=.16, h=.04, paint=1)]),
 'c32': dz('7fd6e157', 4.53, **sport, rim='five', grille=[dict(shape=[[.42,.62],[.5,.74]], bars='h', n=4, chrome=1, frame='chrome')], spoiler=[dict(kind='lip', w=1.2, h=.03, paint=1)]),
 'e46': pk('Coupe Body', 4.49, **sport, rim='star', low=.02, grille=[dict(shape=[[.3,.56],[.32,.68]], bars='v', n=15)], spoiler=[dict(kind='duck', w=1.3, h=.06, d=.16)]),
 'm3': dict(src='aed05c29', L=4.79, **sport, recol={'front_light_cover': [.8,.85,.9]}, spoiler=[dict(kind='duck', w=1.35, h=.05, d=.16)], slots={'paint': '^car_paint', 'glass': '^window', 'tail': '^back_light', 'head': '^lights|front_light', 'ind': 'orange', 'rim': '^wheel|^disk'}),
 'rs6': dz('22abe528', 4.95, **sport, flip=True, rim='star', low=.03, spoiler=[dict(kind='roof', w=1.2, d=.18, h=.045)]),
 'maybach': dict(src='95f32d0d', shell=True, L=5.47, **sport, rim='blade', pf=.3, grille=[dict(shape=[[.32,.42],[.36,.66]], bars='v', n=19, chrome=1, frame='chrome')], slots=E95),
 'm5b': dict(src='95f32d0d', shell=True, L=5.0, **sport, rim='blade', pf=.34, grille=[dict(shape=[[.40,.42],[.46,.62]], bars='mesh', n=6)], spoiler=[dict(kind='duck', w=1.35, h=.05, d=.15)], slots=E95),
 'v10': dict(src='0a20e49a', L=4.52, **sport, wheel_re=r'(?:wheel|brake)_(..)', slots={'glass': '^car_glass', 'drop': '^car_shadow', 'paint': '^clearcoat'}, texw={'car_body': 768}, dedupe=True, pr=.5),
 'v12': dict(dims=dict(cowlX=1.25, cowlH=.84, roofF=.45, roofR=-.7, baseR=-1.4),src='f17b9d37', L=4.84, **sport, pf=0, recol={'chrome': [.012,.012,.014]}, spoiler=[dict(kind='wing', w=1.7, up=.22, ch=.3)], slots={'paint': '^body_color', 'glass': '^plasticShiny', 'rest': '^chrome$', 'tail': r'^Material\.001', 'head': '^headlightCovers|^chrome_turnlight', 'cab': '^blockers'}),
 'w16': dict(src='carconcept', L=4.72, **sport, slots={'paint': '^Paint 1', 'glass': '^Glass', 'tail': '^Brakelight', 'head': '^Headlight', 'ind': '^Signallight', 'rest': '^Paint 2|^Material_2|^Panel|^Rim1|^Tire|^Brake$', 'rim': '^Rim2|^Hardware', 'cab': 'Interior|Dash|Floor|Mechan'}, recol={'Headlight': [1, 1, 1], 'Brakelight': [.6, .01, .01], 'Signallight': [1, .35, 0]}),
 'r6': dict(src='055ff8a2', L=4.29, sz=.95, sx=1.03, **sport, flip=True, low=.04, spoiler=[dict(kind='roof', w=1.15, d=.24, h=.06)], pf=.34, grille=[dict(shape=[[.34,.44],[.43,.67]], bars='mesh', n=7)], paintcol={'MODERNHATCH_body': [225, 225, 225]}, dark=.55, rim='blade'),
 'g4': dict(src='off5', L=4.87, sx=1.1, low=-.12, wr=1.08, grille=[dict(shape=[[.44,.86],[.44,1.06]], bars='v', n=11)], **sport, texw={'other_T.001': 512}, paintcol={'body_t.001': [22, 22, 22]}, dark=.5, bright=2.5),
 'kay': dict(src='suvc', L=4.93, low=.04, pf=.38, grille=[dict(shape=[[.36,.5],[.5,.84]], bars='v', n=13)], spoiler=[dict(kind='roof', w=1.2, d=.2, h=.04)], **sport, lampglass='^material', allpaint='^body$', rim='star'),
 'xm': pk('SUV Body', 5.11, dark=.62, bright=1.3, **sport, rim='blade', grille=[dict(shape=[[.42,.72],[.56,1.04]], bars='mesh', n=7, frame='chrome')], spoiler=[dict(kind='roof', w=1.25, d=.18, h=.04)]),
 'dakar': dz('b2261c47', 4.4, sx=1.06, **sport, rim='stamp', low=-.14, wr=1.22, spots=[[-.45,.74,.08],[-.17,.74,.08],[.17,.74,.08],[.45,.74,.08]], pf=.36, spoiler=[dict(kind='duck', w=1.2, h=.09, d=.2)]),
 'gt3': pk('Sport body', 4.57, **sport, hue=.85, dark=.1, rim='star'),
 'gtb': dict(src='452cd113', L=4.6, **sport, smooth=60, spoiler=[dict(kind='wing', w=1.6, up=.24, ch=.28)], slots={'paint': '^Affekta_Body$', 'drop': '^Chrome', 'glass': '^Windows', 'tail': '^Red_lamps', 'head': '^Front_lamp', 'rim': '^Rim|^Bolts'}),
}
# body widths without mirrors, metres, as on real cars of each class (a lorry is 2.55)
C['kasten'] = dict(src='3be03b6a', L=7.1, slots={'paint': '^BODY$', 'cab': '^VOID', 'glass': '^GLASS$', 'lamp': '^LIGHT', 'chrome': '^METALL'}, grille=[dict(shape=[[.52, .62], [.58, .86]], bars='h', n=4)])
C['koffer'] = dict(src='663a0953', L=6.9, slots={'paint': '^bodycolor', 'cab': 'INTERIOR', 'glass': 'GLASS_CLEAN', 'lamp': 'headlights'}, grille=[dict(shape=[[.55, .92], [.6, 1.1]], bars='h', n=3)])
WID = dict(kasten=2.2, koffer=2.25, compact=1.68, city=1.60, hatch=1.79, sedan=1.83, wagon=1.83, suv=1.92, mpv=1.85, bus=1.95, coupe=1.80, pickup=1.92, offroad=1.76, crossover=1.84, classic=1.64, oldie=1.70, roadster=1.68, ev=1.86, limo=1.92, van=2.02,
    golfo=1.67, drei=1.68, d250=1.74, gti=1.77, drei330=1.79, s4=1.79, c32=1.73, e46=1.77, m3=1.89, rs6=1.94, maybach=1.93, m5b=1.90, v10=1.94, v12=1.99, w16=2.02, r6=1.80, g4=1.92, kay=1.95, xm=2.0, dakar=1.77, gt3=1.90, gtb=1.92)
for k, w in WID.items(): C[k]['W'] = w
for k in ('w16', 'city', 'golfo', 'rs6', 'gtb', 'drei', 'classic'): C[k]['steered'] = True      # front wheels turned in the source model
C['w16']['plain'] = {'^Tire': [.012, .012, .013]}                                                # no lettering on the tyres
json.dump(C, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cars.json'), 'w'), indent=1)
