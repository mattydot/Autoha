import { setNight, FAR } from './village.js';
import * as THREE from 'three';
import { pickStarter, starterOn } from './starter.js';
import { npcGrip } from './racer.js';
import { AtmosShader, updateAtmos, setShadows, followShadow, castShadows, addWetStreaks, setWet } from './gfx.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SharpOutput } from './sharp.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SpeedStreaks, RadialBlurShader, SanitizeShader } from './speedfx.js';
import { SkyEnv } from './skyenv.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CARS, buildPlayerCar, setCarColor, MATS, buildPlayerPolice, buildPlayerTruck, RIM_STYLES, WING_STYLES, LIVERIES, ROOF_STYLES, dentCar, getDents, setDents, LOD, loadCars } from './cars.js';
import { TRUCK } from './specs.js';
import { RANKS, rankOf } from './modes.js';
import { Patrol, Cannonball, Haulage, Drift, Bounty, Hitchhikers, Convoy, LEGS } from './modes.js';
import { World, LANES, PACE } from './world.js';
import { Sky, WEATHERS } from './sky.js';
import { Fireworks, newYearNow } from './fireworks.js';
import { Traffic } from './traffic.js';
import { Police } from './police.js';
import { Ads } from './ads.js';
import { t, applyLang, resolveLang, LANGS, LANG_NAMES } from './i18n.js';
import { Career, priceOf, PAINT_PRICE, tunedSpec, tunePrice, TUNE_PARTS, tuneMax, STYLE_PRICE, STARTERS, fromLegacy } from './career.js';
import { Store } from './store.js';
import { Games } from './games.js';
import { installErrorLog, sendErrorReport } from './errors.js';
installErrorLog();
const PRIVACY_URL = 'https://mattydot.github.io/Autoha/privacy.html';
import { GameAudio } from './audio.js';
import { STATIONS } from './radio.js';
import { Vehicle, DRIFT_FEEL } from './vehicle.js';
import { sat, resolve, walls } from './physics.js';
import { Cockpit } from './cockpit.js';
import { Replay, CAMS } from './replay.js';
import { Fx, setPointLimit } from './fx.js';
import { isTouch, TouchControls, enterGameMode, releaseWake, haptic, setHaptics } from './mobile.js';
import { Story, CHAPTERS, STEPS, CHAPTER_PAY, CAST, chapterCard } from './story.js';
import { Cutscene } from './cutscene.js';
import { Comms, RADIO_CAST, rivalPerson } from './comms.js';
import { avatarSVG, randomAvatar, SKINS, HAIR_COLS, EYE_COLS, TOP_COLS, HAIRS, FACIALS, GLASSES, HATS, TOPS, VOICES, SHAPES, LINES, OPTION_NAMES } from './avatar.js';
import { Campaign, EVENTS, CLUBS, CLUB_RANKS, GERMANY, project, clubRank } from './campaign.js';
import { shapeSteer } from './steering.js';
import { setPace } from './pace.js';
import { Track, TRACKS } from './track.js';
import { setSceneryDetail } from './scenery.js';
import { initFit } from './fit.js';
import { VIEW, setView, scaleView, pullIn } from './view.js';
import { Country } from './country.js';
import { Hamburg } from './hamburg.js';
import { CityJobs, startAt, SIGHTS } from './cityjobs.js';
import { MiniMap } from './minimap.js';
import { CityPhone } from './cityphone.js';
import { CityMission } from './citymission.js';
import { MISSIONS, NIGHT_JOBS } from './missions.js';
import { GOODS } from './port.js';
import { CityMap } from './citymap.js';
import { Ghost } from './ghost.js';
import { StreetSprint, HighwayBattle, Drag, lineUp, repLevel, REP_LEVELS, STAKES, PINK_LEVEL, addNeon, neonLight, NEON_STYLES, NOS_STYLES, weekNo as streetWeek, weekLeft, leagueRows, racePoints, heatNow, heatAdd } from './street.js';
import { Duel, BOSSES, SPONSORS, sponsorOf, sponsorMet, weeklyBoard, weekNo } from './rivals.js';
import { AutobahnEvents } from './events.js';
import { tour, tourOn } from './tour.js';
import { newSeason, scoreRound, cupTable, thisWeek, medalFor, MEDALS, CUP_PRIZE, WEEK_PRIZE, encodeGhost, decodeGhost } from './circuits.js';

const $ = (id) => document.getElementById(id);
const KMH = 3.6, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;

/* ------------------------------ settings ------------------------------ */
const DEFAULTS = { cityCycle: '1', phoneJobs: '1', voice: '1', storyVoice: '1', gearbox: 'auto', fuel: '0', xmas: 'auto', seasons: '1', tyres: 'summer', chains: '0', master: 80, music: 70, engine: 80, sfx: 80, time: 'cycle', weather: 'dynamic', traffic: '1', quality: 'auto', fps: 'auto', showfps: '0', units: 'kmh', shake: '1', car: 0, colors: {}, station: 0, best: 0, hidden: {}, cam: 0, controls: 'buttons', gas: 'pedal', haptics: '1', wevents: '1', tutSeen: {}, lang: 'auto', tutorialDone: false, noAds: false, lastCar: 0, trackId: 'spa', trackRace: '1', trackWeather: '0', trackElim: '0', laps: {}, cup: null, weekly: null };
let settings = { ...DEFAULTS };
try { settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('autobahn-rush') || '{}') }; } catch {}
// 1.7: gas and brake pedals are the standard now; automatic gas stays an option in the settings
if (!settings.pedals17) { settings.gas = 'pedal'; settings.pedals17 = true; }
// 1.13: the police career counts every arrest; older saves start from their best shift
if (settings.policeTotal == null) settings.policeTotal = settings.policeBest || 0;
const save = () => { try { localStorage.setItem('autobahn-rush', JSON.stringify(settings)); } catch {} };
const career = new Career(settings, save), store = new Store(), games = new Games();
const camp = new Campaign(settings, save, career);
const story = new Story(settings, save, camp);
// part three of the story: what you own earns money every day, paid when the game is opened (up to a week at a time)
const EMPIRE = [['e1', 600, 'Haulage contract'], ['e2', 400, 'Your drivers'], ['e3', 500, 'Taxi firm'], ['e4', 1000, 'Race team']];
function empirePay() {
  const day = Math.floor(Date.now() / 864e5), own = EMPIRE.filter(([id]) => settings.story.done.includes(id)); if (!own.length) return;
  if (!settings.empDay) { settings.empDay = day; save(); return; }
  const days = Math.min(7, day - settings.empDay); if (days <= 0) return;
  const per = own.reduce((a, [, v]) => a + v, 0); settings.empDay = day; career.earn(per * days);
  setTimeout(() => toast(t('YOUR COMPANY'), `+${euro(per * days)} · ${own.map(([, , n]) => t(n)).join(' · ')}`, 'good'), 2600);
}
let storyStep = null, spChap = -1, spSel = null;   // the story step being driven; the chapter and step shown on the story screen
let careerEv = null, crSel = null, crTab = 'map';   // the career event being driven, the one picked on the map
// language: the saved choice, or the phone's language
{ const sel = document.getElementById('set-lang'); for (const l of LANGS) { const o = document.createElement('option'); o.value = l; o.textContent = LANG_NAMES[l]; o.setAttribute('data-noi18n', ''); sel.appendChild(o); } }
applyLang(resolveLang(settings.lang));
const euro = (n) => `${Math.round(n).toLocaleString('de-DE')} €`;

/* ------------------------------ renderer ------------------------------ */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
// if the graphics driver resets (it happens on PCs: driver updates, sleep, another tab hogging the GPU) the canvas stays black: reload once it is back
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); console.warn('WebGL context lost'); });
canvas.addEventListener('webglcontextrestored', () => location.reload());
setPointLimit(renderer);
// the grade: less colour than the raw film curve, cool in the shadows, a little warm in the light; one place for every
// quality level (Low applies it in each material, the others in the last pass)
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/(color = ACESOutputMat \* color;[\s\S]*?)return saturate\( color \);/, `$1color = saturate( color );
	float gradeY = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
	color = mix( vec3( gradeY ), color, 1.2 );
	color = mix( color, color * color * ( 3.0 - 2.0 * color ), 0.3 );
	color *= mix( vec3( 0.93, 1.0, 1.09 ), vec3( 1.07, 1.0, 0.9 ), smoothstep( 0.04, 0.7, gradeY ) );
	return saturate( color );`);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 6000);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; const skyEnv = new SkyEnv(renderer, scene);

let composer = null, bloom = null, blurPass = null, atmosPass = null, gfxReady = false;
// dynamic resolution: when frames come too slowly the picture is drawn a little smaller (never below 60 %)
// and scaled up, which keeps every model and effect; it climbs back once there is headroom
const dyn = { s: 1, base: 1, t: 0, n: 0 };
let lightCity = false;   // the city with fewer small parts: Low everywhere, and Medium on a phone
let lowQ = false;   // Low draws straight to the screen and never lets the picture go soft
// Settings → TEST PERFORMANCE: the car drives itself down the Autobahn while each graphics level is timed
const BENCH_Q = ['high', 'medium', 'low'], bench = { on: false, phase: 0, t: 0, n: 0, res: [] };
// The size changes seldom and in clear steps: two slow stretches in a row before it goes down, a long quiet time before
// it goes up again, and longer still each time that turned out to be too early. Single hitches do not count.
const DYN = [1, 0.86, 0.74, 0.64];
function dynRes(real) {
  if (mode !== 'play' || settings.quality === 'saver' || bench.on || document.hidden) { dyn.t = dyn.n = 0; return; }
  if (real > 0.12) return; dyn.t += real; dyn.n++; if (dyn.t < 2) return;
  const fps = dyn.n / dyn.t; dyn.t = dyn.n = 0; dyn.bad = fps < 47 ? (dyn.bad || 0) + 1 : 0; dyn.good = fps > 57 ? (dyn.good || 0) + 1 : 0; const lv = DYN.reduce((a, v, i) => (Math.abs(v - dyn.s) < Math.abs(DYN[a] - dyn.s) ? i : a), 0), worst = up ? 2 : lowQ ? (VIEW.city ? 2 : 1) : 3;
  // when frames come too slowly: first pull the draw distance in (down to 60 %; High gets one if it had none), only then draw smaller
  if (dyn.bad >= 2) {
    dyn.bad = 0; if (!VIEW.base && (!course || VIEW.city)) { setView(1600); VIEW.auto = true; return; }
    const vmin = lowQ ? 0.5 : 0.6;   // Low gives up more distance so the picture can stay sharp
    if (VIEW.base && VIEW.scale > vmin + 0.01 && (!course || VIEW.city)) { scaleView(Math.max(vmin, VIEW.scale * 0.85)); return; }
    if (lv < worst) { if (dyn.climbed) dyn.hold = Math.min(150, (dyn.hold || 8) * 2.5); dyn.climbed = false; dyn.s = DYN[Math.min(worst, lv + (fps < 34 ? 2 : 1))]; dyn.want = true; }   // a new size empties the canvas: done right before the next frame is drawn, or the screen flashes black
  } else if (dyn.good >= (dyn.hold || 8)) {
    dyn.good = 0; if (lv > 0) { dyn.s = DYN[lv - 1]; dyn.climbed = dyn.want = true; }
    else if (VIEW.scale < 1) scaleView(Math.min(1, VIEW.scale + 0.1));
    else if (VIEW.auto) { VIEW.auto = false; setView(0); }
  }
}
// low graphics on a sharp screen: the scene is drawn at dyn.base into up.rt, then scaled up to the screen and sharpened
let up = null;
function applyRes() {
  if (up) { const w = Math.max(64, Math.round(innerWidth * dyn.base * dyn.s)), h = Math.max(64, Math.round(innerHeight * dyn.base * dyn.s)); up.rt.setSize(w, h); up.pass.setSource(w, h); return; }
  renderer.setPixelRatio(dyn.base * dyn.s); renderer.setSize(innerWidth, innerHeight, false);
  if (composer) composer.setPixelRatio(renderer.getPixelRatio());
}
let autoQ = isTouch ? 'mobile' : 'high';   // a phone starts on the setting made for it
// draw distance (see view.js): circuits keep their full view, they are much lighter than the open road
function viewTick() {
  const d = (course && !VIEW.city) || !VIEW.base ? 0 : Math.round(VIEW.base * VIEW.scale);
  if (d !== VIEW.d) VIEW.d = d;
  const far = d ? d + 60 : 6000; if (camera.far !== far) { camera.far = far; camera.updateProjectionMatrix(); }
  LOD.night = sky.night;
}
function setupQuality() {
  const saver = settings.quality === 'saver' && !bench.on, want = bench.on ? BENCH_Q[bench.phase] : settings.quality === 'auto' ? autoQ : saver ? 'low' : settings.quality;
  // Mobile: the light way of drawing that Low uses (straight to the screen, simple far objects), with the surface detail of Medium,
  // a little more to see, and a picture size that a phone's chip can hold for a long drive
  const mob = want === 'mobile', q = mob ? 'low' : want;
  // Low keeps a sharp picture: it draws straight to the screen (no glow, no effect passes) and the shorter draw
  // distance and simpler far objects pay for the pixels
  const dpr = saver ? 0.8 * Math.min(window.devicePixelRatio || 1, 1) : Math.min(window.devicePixelRatio || 1, isTouch ? (mob ? 1.45 : q === 'high' ? 1.75 : q === 'medium' ? 1.3 : 1.6) : (q === 'high' ? 2 : q === 'medium' ? 1.5 : 1.5));
  lowQ = q === 'low'; lightCity = lowQ || (isTouch && q === 'medium'); if (gfxReady && hamburg) hamburg.setLow(lightCity);
  dyn.base = dpr;
  if (up) { up.rt.dispose(); up.pass.dispose(); up = null; }
  const screen = Math.min(window.devicePixelRatio || 1, 2);
  if (saver) {   // battery saver: drawn small, then scaled up to the screen with sharpening and the same tone mapping as the other levels
    renderer.setPixelRatio(Math.max(screen, dpr)); renderer.setSize(innerWidth, innerHeight, false);
    up = { rt: new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, samples: 4 }), pass: new SharpOutput() };
    applyRes();
  } else { renderer.setPixelRatio(dpr * dyn.s); renderer.setSize(innerWidth, innerHeight, false); }
  setSceneryDetail(mob ? 0.65 : q === 'low' ? 0.5 : q === 'medium' ? 0.8 : 1);
  VIEW.auto = false; VIEW.scale = 1; setView(VIEW.city ? (mob ? 780 : q === 'low' ? 700 : q === 'medium' ? (isTouch ? 850 : 1100) : isTouch ? 1200 : 1700) : q === 'low' ? 750 : q === 'medium' ? 1100 : 0);
  // far-away stand-ins: traffic and village houses switch sooner on the lower settings (too small to tell apart)
  LOD.d = q === 'low' ? 70 : q === 'medium' ? 90 : 115; LOD.xfar = q === 'low' ? 220 : q === 'medium' ? 260 : 320; FAR.d = q === 'low' ? 150 : q === 'medium' ? 190 : 240;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (composer) { composer.dispose(); composer = null; blurPass = null; atmosPass = null; }
  bloom = null;
  if (!saver && q !== 'low') {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: q === 'high' ? 4 : 2 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new ShaderPass(SanitizeShader));   // no NaN / overflow pixels into the bloom (they turn into black boxes)
    if (q === 'high') { atmosPass = new ShaderPass(AtmosShader); atmosPass.enabled = false; composer.addPass(atmosPass); }   // sun shafts, wet road streaks
    bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.55, 0.7, 0.9); composer.addPass(bloom);
    blurPass = new ShaderPass(RadialBlurShader); blurPass.enabled = false; composer.addPass(blurPass);
    composer.addPass(new OutputPass());
  }
  if (gfxReady) applyGfx(want);
}
addEventListener('resize', setupQuality);

/* ------------------------------ world ------------------------------ */
// Compile every shader the game can need (all pools, effects, rain, nitrous, the far stand-ins) while the
// loading bar is up, so nothing stutters the first time it appears. Hidden things are shown just for this.
async function warmShaders() {
  const done = world.land.warmup(), hidden = [], samples = ['hatch', 'truck'].map((k) => { const c = traffic.factory.create(k); scene.add(c); return [k, c]; });
  const house = world.land.village.house(); scene.add(house);   // its far version too
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera); } catch (e) { try { renderer.compile(scene, camera); } catch { /* ignore */ } }
  for (const o of hidden) o.visible = false; done();
  scene.remove(house);
  for (const [k, c] of samples) { scene.remove(c); c.visible = false; (traffic.pool[k] || (traffic.pool[k] = [])).push(c); }   // the sample cars join the traffic pool
}
// start-up: the loading bar in index.html shows each step (a frame is let through between them so it moves)
function bootStep(p, msg) {
  const f = document.getElementById('bt-fill'), m = document.getElementById('bt-msg');
  if (f) { f.style.animation = 'none'; f.style.width = Math.round(p * 100) + '%'; } if (m && msg) m.textContent = msg;
  return new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
}
await bootStep(0.2, 'Sky and weather');
const sky = new Sky(scene, renderer);
const fireworks = new Fireworks(scene);
await bootStep(0.3, 'Building the Autobahn');
const world = new World(scene);
await bootStep(0.4, 'Cars'); await loadCars((q) => bootStep(0.4 + q * 0.1, 'Cars'));
await bootStep(0.5, 'Traffic');
const traffic = new Traffic(world);
const police = new Police(); traffic.police = police;
const events = new AutobahnEvents(traffic);
const duel = new Duel();
const patrol = new Patrol(traffic), cannon = new Cannonball(), haul = new Haulage(), drift = new Drift(), bounty = new Bounty(traffic), hitch = new Hitchhikers(), convoy = new Convoy(traffic), replay = new Replay();
const sprint = new StreetSprint(), battle = new HighwayBattle(traffic), drag = new Drag(traffic);
const CARGO = ['Autoteile', 'Bier', 'Möbel', 'Elektronik', 'Holz', 'Lebensmittel', 'Maschinen', 'Pakete', 'Getränke', 'Stahl'];
const audio = new GameAudio();
const cockpit = new Cockpit();
const fx = new Fx(world);
await bootStep(0.6, 'Race tracks');
// the other game modes: race tracks and the endless Landstraße ("courses": roads that go anywhere)
const track = new Track(scene, traffic.factory);
const minimap = new MiniMap($('h-map')), ghost = new Ghost(scene, traffic.factory);
const dragGhost = new Ghost(world.frame, traffic.factory);   // your best quarter mile, in your own lane
dragGhost.hideBehind = 18;
let driftKind = '', skyForced = false, nightJob = false;   // nightJob: a job in the story's city between two steps
// drift battles: each win brings a better rival
const BATTLE_RIVALS = [{ name: 'Lukas', kind: 'm3', col: 0x2a6cff, base: 7000 }, { name: 'Mira', kind: 'gtb', col: 0xff8a00, base: 12000 }, { name: 'Der Graf', kind: 'm5b', col: 0x111111, base: 18000 },
  { name: 'Yuki', kind: 'v10', col: 0xf2f2f2, base: 26000 }, { name: 'Phantom', kind: 'gtb', col: 0x7a2cff, base: 36000 }];   // Drift's events: '' plain, 'tandem', 'touge' (night mountain pass), 'week' (the weekly drift stage)
let country = null, hamburg = null, course = null, gameMode = 'autobahn', carH = 0;
const jobs = new CityJobs();
/** the city needs its own draw distance (tiles are loaded that far and no further) */
const cityView = (on) => { skyEnv.set(on); if (!!VIEW.city !== on) { VIEW.city = on; setupQuality(); } if (on && hamburg) hamburg.setLow(lightCity); document.body.classList.toggle('city', on); if (sky && world) { applySeason(); cityCycle(on); } };
// in Hamburg the day runs its course and the weather changes, whatever is set for the other roads (switch: Settings)
const dayNames = {}, dayName = (d) => { const l = settings.lang && settings.lang !== 'auto' ? settings.lang : navigator.language || 'en', k = l + d; if (!dayNames[k]) try { dayNames[k] = new Date(2024, 0, 7 + d).toLocaleDateString(l, { weekday: 'short' }).replace('.', '').toUpperCase(); } catch { dayNames[k] = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][d]; } return dayNames[k]; };
// Hamburg is the story's city and it is always night there: the clock runs from the evening to the small hours, the weather changes all the time
const cityCycle = (on) => { const go = on && !skyForced; sky.noSnow = sky.nightOnly = go; sky.dayLength = go ? 3600 : 420; if (go) { sky.timeMode = 'cycle'; if (sky.time < 22 && sky.time > 4) sky.time = 22.6; sky.weatherMode = 'dynamic'; if (sky.weather === 'snow') sky.setWeather('cloudy', true); sky.snowCover = 0; } else if (!skyForced) { sky.setTimeMode(settings.time); sky.setWeatherMode(settings.weather); } };
// variant: a mode on top of the Autobahn ('police', 'cannon', 'truck') or the Landstraße ('drift'); '' for the plain one
let variant = '';
const wrapA = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const streaks = new SpeedStreaks(world.frame);
const speedVig = document.getElementById('speedvig');
sky.onThunder = (d) => audio.thunder(d);

const spot = new THREE.SpotLight(0xfff0d8, 0, 260, 0.3, 0.95, 1.4);
const spotTarget = new THREE.Object3D(); scene.add(spot, spotTarget); spot.target = spotTarget;
const blueLight = new THREE.PointLight(0x2050ff, 0, 45, 1.6); scene.add(blueLight);

// the player car: rig (position, heading, pitch, roll about its centre) > body mesh
const rig = new THREE.Group(); rig.rotation.order = 'YXZ'; scene.add(rig);
let carMesh = null, shadow = null;
const veh = new Vehicle(CARS[0]);
const run = { score: 0, combo: 0, comboT: 0, near: 0, fines: 0, top: 0, time: 0, limit: 0, clubs: {}, wreckT: 0, end: '', recoverT: 0, hintShown: false, lastHit: 0 };
const view = { pitch: 0, lean: 0, camYaw: 0, head: new THREE.Vector3(), headRoll: 0, pull: 0, rush: 0, off: 0 };
const SPEED_FEEL = 1.5;
let mode = 'menu', prevScreen = 'main', camMode = +settings.cam || 0, shake = 0, orbit = 0.75, orbitV = 0, revHeld = false, flashT = 0, camX = 0, touchMode = isTouch;

// the garage shows the cars from cheapest to dearest
const GARAGE_ORDER = CARS.map((c, i) => i).sort((a, b) => priceOf(CARS[a].id) - priceOf(CARS[b].id));
function stepCar(d) { const n = GARAGE_ORDER.length, k = GARAGE_ORDER.indexOf(settings.car); setCar(GARAGE_ORDER[(k + d + n) % n]); }
// loaner: the weekly challenge's car, as it comes from the factory (the player's own car choice is kept)
function setCar(i, loaner = false) {
  i = (i + CARS.length) % CARS.length; if (!loaner) { settings.car = i; save(); }
  const spec = loaner ? { ...CARS[i], loaner: true } : tunedSpec(CARS[i], career.tuneOf(CARS[i].id)), ci = loaner ? 0 : settings.colors[spec.id] || 0;
  const mesh = buildPlayerCar(spec, ci, loaner ? {} : { ...career.styleOf(spec.id), club: clubLook() }); if (!loaner) addNeon(mesh, spec.body, career.styleOf(spec.id).neon || 0);
  installCar(spec, mesh);
  if (!loaner) updateGarageUI();
}
// the club look for every car: club paint, livery and rims, each opened by the club rank
function clubLook() {
  const c = camp.club, r = camp.rank, l = settings.clubLook || {}; if (!c || r < 1) return null;
  const k = { col: c.col, paint: !!l.paint, liv: !!l.liv && r >= 2, rims: !!l.rims && r >= 3 }; return k.paint || k.liv || k.rims ? k : null;
}
// the Polizei and LKW modes' own vehicles (given back by restoreAutobahn, like a loaner)
function setSpecial(kind) {
  if (kind === 'police') { const p = buildPlayerPolice(), base = CARS.find((c) => c.id === 'rs6'), rk = RANKS[rankOf(settings.policeTotal || 0)];   // the rank sets the patrol car's power
    installCar({ ...base, name: 'POLIZEI · 14-2', sub: 'Streifenwagen', ps: rk.ps, vmax: rk.vmax, zeroTo100: 3.2 * 720 / rk.ps, body: p.body, colors: [0xc9cdd2], loaner: true, police: true }, p.car); }
  else installCar({ ...TRUCK, loaner: true }, buildPlayerTruck());
}
function installCar(spec, mesh) {
  if (carMesh) { rig.remove(carMesh); carMesh.traverse((o) => { if (o.isMesh && o !== shadow) o.geometry.dispose(); }); }
  if (shadow) scene.remove(shadow);
  carMesh = mesh; carMesh.position.y = -spec.body.H / 2; rig.add(carMesh); castShadows(carMesh); addWetStreaks(carMesh, carMesh.userData.L || spec.body.L || 4.6, carMesh.userData.W || spec.body.W || 1.9);
  shadow = carMesh.children.find((c) => c.userData.isShadow); if (shadow) { carMesh.remove(shadow); scene.add(shadow); }
  const keep = { x: veh.x, s: veh.s, v: veh.vs }; veh.setSpec(spec); veh.reset(keep.x || LANES[1], keep.s, keep.v);
  if (spec.noCockpit) cockpit.dispose(); else cockpit.build(spec.cockpit ? { ...spec, body: { ...spec.body, ...spec.cockpit } } : spec, carMesh);
  audio.setEngine(spec); loadDents();
}
const player = veh;   // traffic and police read x, s, v, L, footW from the vehicle

/* ------------------------------ input ------------------------------ */
const keys = {};
const input = { throttle: 0, brake: 0, steer: 0 };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return; keys[e.code] = true; boot();
  if (mode === 'replay') { if (e.code === 'Escape' || e.code === 'Backspace') endReplay(); if (e.code === 'KeyC') replayCam(1); if (e.code === 'Space') replayPause(); return; }
  if (cityMap.open) { if (['Escape', 'KeyG', 'Enter'].includes(e.code)) cityMap.show(false); return; }
  if (phone.ringing && mode === 'play' && (e.code === 'Enter' || e.code === 'Backspace')) { phone.answer(e.code === 'Enter'); return; }
  if (e.code === 'KeyG' && mode === 'play') { openMap(); return; }
  if (tourOn() || starterOn()) return;   // the guided tour (or the starter pick) has the screen
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') go('pause'); else if (mode === 'paused') go(document.querySelector('#s-pause.hidden') ? 'back' : 'resume'); else if (mode !== 'over') go('main'); }
  if (e.code === 'KeyQ') audio.radio?.cycle(-1); if (e.code === 'KeyE') audio.radio?.cycle(1); if (e.code === 'KeyN') audio.radio?.next();
  if (e.code === 'KeyM') audio.radio?.stop();
  if (mode === 'play') {
    if (e.code === 'KeyC') { camMode = (camMode + 1) % 3; settings.cam = camMode; save(); toast(['CHASE CAM', 'FAR CAM', 'COCKPIT'][camMode], '', ''); }
    if (e.code === 'KeyF') { flashT = 0.35; traffic.flashAt(veh); }
    if (e.code === 'KeyH') { audio.horn(true); hornCity(); }
    if (e.code === 'KeyR') recover();
    if (e.code === 'KeyX') gearShift(1); if (e.code === 'KeyZ') gearShift(-1);
  } else if (e.code === 'Enter' && (mode === 'menu' || mode === 'over')) go('play');
  if (mode === 'garage') { if (e.code === 'ArrowLeft') stepCar(-1); if (e.code === 'ArrowRight') stepCar(1); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'KeyH') audio.horn(false); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; audio.horn(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') go('pause'); audio.setHidden(document.hidden); });
addEventListener('pagehide', () => audio.setHidden(true)); addEventListener('pageshow', () => { if (!document.hidden) audio.setHidden(false); });
// phones: on-screen pedals and steering, or tilt
const tc = new TouchControls($('touch'), (a) => {
  if (mode !== 'play') return;
  if (a === 'pause') go('pause');
  else if (a === 'cam') { camMode = (camMode + 1) % 3; settings.cam = camMode; save(); toast(['CHASE CAM', 'FAR CAM', 'COCKPIT'][camMode], '', ''); }
  else if (a === 'flash') { if (gameMode === 'city') { audio.horn(true); hornCity(); setTimeout(() => audio.horn(false), 380); } else { flashT = 0.35; traffic.flashAt(veh); } }   // in town the same button is the horn
  else if (a === 'radio') audio.radio?.cycle(1);
  else if (a === 'recover') recover();
  else if (a === 'up' || a === 'down') gearShift(a === 'up' ? 1 : -1);
});
function applyControls() { tc.setMode(settings.controls, settings.gas === 'auto'); setHaptics(settings.haptics); veh.manual = settings.gearbox === 'manual'; document.body.classList.toggle('manual', veh.manual); document.querySelector('.gear')?.classList.toggle('manual', veh.manual); }
// manual gearbox: a refused downshift (it would over-rev) says so
function gearShift(d) { if (!veh.manual || mode !== 'play') return; if (veh.shift(d)) { audio.click(); haptic(6); } else if (veh.events.some((e) => e.type === 'overrev')) { veh.events = veh.events.filter((e) => e.type !== 'overrev'); toast('TOO FAST', 'for that gear', 'bad'); } }
const gpPrev = [];
function setTouchMode(on) { touchMode = on; document.body.classList.toggle('touch', on); if (mode === 'play') show(null); }
setTouchMode(isTouch);
addEventListener('touchstart', () => { if (!touchMode) setTouchMode(true); }, { passive: true });
document.addEventListener('contextmenu', (e) => { if (touchMode) e.preventDefault(); });
// landscape only on phones
// both orientations are supported; the body class lets the layout adapt
function checkOrientation() { document.body.classList.toggle('portrait', innerHeight > innerWidth); }
addEventListener('resize', checkOrientation); addEventListener('orientationchange', () => setTimeout(checkOrientation, 200));

let steerState = { v: 0 };
// the performance test's driver: the middle lane at about 125 km/h, braking for anyone in front
function benchPilot() {
  let gap = 1e9; for (const c of traffic.cars) if (Math.abs(c.x - veh.x) < 2.4 && c.s > veh.s) gap = Math.min(gap, (c.s - veh.s) / PACE);
  const want = gap < 25 ? 0 : gap < 60 ? 22 : 35, v = veh.speed;
  return { t: v < want ? 0.8 : 0, b: v > want + 3 ? Math.min(1, (v - want) / 8) : 0, s: Math.max(-1, Math.min(1, -0.16 * veh.x - 0.14 * veh.vx)) };
}
function benchStart() {
  bench.on = true; bench.phase = 0; bench.t = 0; bench.n = 0; bench.res = [];
  gameMode = 'autobahn'; variant = ''; driftKind = ''; careerEv = null; go('play'); traffic.density = 0.7; dyn.s = 1; setupQuality();
  toast('PERFORMANCE TEST', 'about 20 seconds · hands off', '');
}
function benchUpdate(real) {
  if (!bench.on) return;
  if (mode !== 'play') { if (mode !== 'paused') { bench.on = false; setupQuality(); toast('TEST STOPPED', 'start it again from Settings', 'bad'); } return; }
  bench.t += real; if (bench.t > 2.5) bench.n++;
  const el = $('bench'); el.classList.remove('hidden'); el.textContent = 'PERFORMANCE TEST · ' + BENCH_Q[bench.phase].toUpperCase() + ' · ' + (bench.phase + 1) + '/3';
  if (bench.t < 7) return;
  bench.res.push([BENCH_Q[bench.phase], bench.n / (bench.t - 2.5)]); bench.phase++; bench.t = 0; bench.n = 0;
  if (bench.phase < BENCH_Q.length) { setupQuality(); return; }
  // the best level that stays smooth (50 fps or more; 60 fps screens report about 60)
  const ok = bench.res.find(([, f]) => f >= 50), pick = ok ? ok[0] : 'low';
  bench.on = false; el.classList.add('hidden'); settings.quality = pick; save();
  const sel = document.querySelector('[data-set=quality]'); if (sel) sel.value = pick;
  dyn.s = 1; setupQuality(); go('settings');
  const nm = (q) => t(q === 'high' ? 'High' : q === 'medium' ? 'Medium' : 'Low');
  $('set-bench').textContent = '✓ ' + nm(pick).toUpperCase() + ' · ' + bench.res.map(([q, f]) => nm(q) + ' ' + Math.round(f)).join(' · ') + ' fps';
  setTimeout(() => $('set-bench')?.scrollIntoView({ block: 'center' }), 50);
}
/** places where the driver is asked to stand on the brake: there it does not turn into reverse */
function standStill() {
  if (run.intro || run.doneT || run.wreckT > 0 || bench.on || police.phase === 'stop') return true;
  if (veh.speed > 1.5) return false; if (run.fuel < 0.98 && fuelOn() && run.event?.sub === 'refuelling …') return true;
  if (gameMode === 'city' && course === hamburg && hamburg) { const j = jobs.target; return hamburg.cops.phase === 'stop' || (!!j && Math.hypot(j.x - veh.x, j.s - veh.s) < 11) || jobs.state === 'load' || missionRun.standing || (run.svcT || 0) > 0 || hamburg.pumpDist(veh.x, veh.s) < 7; }
  if (gameMode === 'land') return hitch.state === 'seek' && (hitch.wait || 0) > 0; return false;
}
function readInput(dt) {
  let t = keys.KeyW || keys.ArrowUp ? 1 : 0, b = keys.KeyS || keys.ArrowDown || keys.Space ? 1 : 0, s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  let digital = true;   // keys and on-screen buttons are on/off; tilt and sticks are analogue
  if (touchMode) { t = Math.max(t, tc.throttle); b = Math.max(b, tc.brake); if (tc.steer) { s = tc.steer; digital = tc.mode !== 'tilt'; } }
  const gp = navigator.getGamepads ? navigator.getGamepads()[0] : null;
  if (gp) { for (const [k, d] of [[5, 1], [4, -1]]) { const on = !!gp.buttons[k]?.pressed; if (on && !gpPrev[k]) gearShift(d); gpPrev[k] = on; } }
  if (gp) { if (Math.abs(gp.axes[0]) > 0.12) { s = gp.axes[0]; digital = false; } t = Math.max(t, gp.buttons[7]?.value || 0, gp.buttons[0]?.value || 0); b = Math.max(b, gp.buttons[6]?.value || 0); }
  const bot = window.__bot; if (bot) { t = bot.throttle; b = bot.brake; s = bot.steer; digital = false; }   // test drivers (like a gamepad)
  if (bench.on && mode === 'play') { const ap = benchPilot(); t = ap.t; b = ap.b; s = ap.s; digital = false; }
  input.nos = !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyB || (touchMode && tc.state.nos) || gp?.buttons[2]?.pressed || bot?.nos);
  if (run.intro) { t = 0; b = variant === 'battle' ? 0 : 1; s = 0; input.nos = false; }
  input.noRev = standStill(); input.throttle = t; input.brake = b; steerState = shapeSteer(steerState, s, veh.speed, dt, digital, !course && !env.land ? 0.8 : 1); input.steer = steerState.v; if (window.__bot) Object.assign(input, window.__bot);
}

/* ------------------------------ daily run ------------------------------ */
// the same conditions for everyone on a given (UTC) day: car, weather, time of day and traffic, picked from
// the date; three minutes on the Autobahn, one try per day
const DAILY_LEN = 180;
function dailyDef() {
  const day = new Date().toISOString().slice(0, 10);
  let h = 2166136261; for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rnd = () => { h += 0x6d2b79f5; let x = h; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const pick = (a) => a[(rnd() * a.length) | 0];
  return { day, car: (rnd() * CARS.length) | 0, weather: pick(['clear', 'clear', 'cloudy', 'rain', 'mist', 'storm', 'snow']), time: pick(['dawn', 'day', 'day', 'sunset', 'night']), traffic: pick(['1', '1', '1.5']) };
}

/* ------------------------------ game flow ------------------------------ */
let challenge = null;   // a friend's lap from a ghost code, raced on the next start
function currentCup() { if (!settings.cup || settings.cup.done) { settings.cup = newSeason(); save(); } return settings.cup; }
function restoreAutobahn() { document.body.classList.remove('course'); wevStop();
  if (veh.spec.loaner) setCar(settings.car);
  police.disabled = false; traffic.playerSiren = false;
  if (!course && world.sceneObjs[0]?.visible !== false) return;
  if (course) { applyWorldSettings(); if (settings.weather !== 'rain') sky.wet = 0; }   // the circuit's own weather ends with it
  if (run.daily) { run.daily = false; applyWorldSettings(); sky.setWeather(settings.weather === 'dynamic' ? 'clear' : settings.weather, true); }   // the daily run's conditions end with it
  course = null; ghost.hide(); dragGhost.hide(); setPace(1.5); world.setVisible(true); track.setVisible(false); country?.setVisible(false); hamburg?.setVisible(false); cityView(false); fx.ground = null; fx.reset(); carH = 0;
  world.reset(); traffic.reset(); police.reset(); events.reset(); veh.reset(LANES[1], 0, 118 / KMH); camX = veh.x; view.camYaw = 0;
}
// Christmas: from the 1st of December to Epiphany (or forced in the settings)
function xmasOn() { if (settings.xmas === '0') return false; if (settings.xmas === '1') return true; const d = new Date(), m = d.getMonth(), day = d.getDate(); return m === 11 || (m === 0 && day <= 6); }
// fuel in the free runs (a setting): Autobahn rest stops every 12 km in the right lane, or stop in a village on the Landstraße
const fuelOn = () => settings.fuel === '1' && !variant && gameMode !== 'track';
function freeFuel(dt) {
  if (run.wreckT > 0 || run.doneT) return;
  const v = veh.speed, use = (0.3 + 0.7 * (input.throttle || 0)) * (0.5 + 0.5 * (v / 50) ** 2) * v * dt / 14000; run.fuel = Math.max(0, run.fuel - use);
  let at = false, txt = '';
  if (!course) { const km = veh.s / PACE / 1000, k = km % 12, inLane = veh.x > LANES[2] - 1.4; at = k > 11.2 && inLane && v * KMH < 80; txt = k > 11.2 ? (inLane ? 'below 80 to refuel' : 'REST STOP: right lane') : `rest stop ${(11.2 - k).toFixed(1)} km`; }
  else if (course === country) { const vil = country.VIL?.[country.loc.i]; at = vil >= 2 && v < 2; txt = vil >= 2 ? 'stop in town to refuel' : 'petrol in the next town'; }
  else if (course === hamburg) { const d = hamburg.pumpDist(veh.x, veh.s); at = d < 7 && v < 2; txt = d < 7 ? 'stop at the pump to refuel' : d < 1500 ? `petrol station ${Math.round(d / 50) * 50} m` : 'petrol stations: orange dots on the map'; }
  if (at) { const add = Math.min(1 - run.fuel, dt * 0.25); run.fuel += add; run.fuelPaid = (run.fuelPaid || 0) + add * 90; txt = 'refuelling …'; }
  else if (run.fuelPaid > 1) { career.spend(Math.min(career.st.money, Math.round(run.fuelPaid))); toast('⛽ GETANKT', `−${Math.round(run.fuelPaid)} €`, 'good'); run.fuelPaid = 0; }
  if (run.fuel < 0.18 && !run.fuelLow) { run.fuelLow = true; toast('⛽ RESERVE', t('Fuel low') + ' · ' + txt, 'bad'); } if (run.fuel > 0.4) run.fuelLow = false;
  if (run.fuel < 0.25 && !run.event) run.event = { title: run.fuel <= 0 ? 'OUT OF FUEL' : '⛽ RESERVE', sub: `⛽ ${Math.round(run.fuel * 100)}% · ${txt}`, bar: run.fuel, kind: 'warn' };
  if (run.fuel <= 0 && v < 0.5) { run.towT = (run.towT || 0) + dt; if (run.towT > 3) { run.towT = 0; run.fuel = 0.3; career.spend(Math.min(career.st.money, 400)); toast('ABSCHLEPPDIENST', 'A tow truck brought fuel · −400 €', 'bad'); } } else run.towT = 0;
}
// the city has a handful of petrol stations, each with a workshop: stop at the pumps with a damaged car and it is put right, for money
function cityService(dt) {
  if (run.wreckT > 0 || veh.wrecked || veh.damage < 2 || veh.speed > 1 || hamburg.pumpDist(veh.x, veh.s) > 7) { run.svcT = 0; return; }
  const cost = Math.max(40, Math.round(veh.damage * 1.5) * 10); run.svcT = (run.svcT || 0) + dt; if (!run.event) run.event = { title: 'WORKSHOP', sub: `${t('hold still')} · ${euro(cost)}`, bar: Math.min(1, run.svcT / 3), kind: 'info' };
  if (run.svcT > 3) { run.svcT = 0; if (career.spend(cost)) { veh.damage = 0; loadDents(true); toast('WORKSHOP', `${t('as good as new')} · −${euro(cost)}`, 'good'); } else { run.svcT = -6; toast('NOT ENOUGH MONEY', euro(cost), 'bad'); } }
}
function startRun() {
  loadDents(); runDents = getDents(carMesh);
  run.fuel = 1; run.fuelPaid = 0; run.fuelLow = false; run.spDone = false; run.pos = 0;
  replay.clear(); wevStop(); wev.t = 45 + Math.random() * 50; run.cev = careerEv; run.story = storyStep; run.storyDone = false; run.escapes = 0; run.mission = 0; run.alarm = false; run.cevHit = false; run.cevDone = false; coachStart();
  { const sp = document.querySelector('#touch .brake span'); if (sp) { const hb = gameMode === 'land' && variant === 'drift'; sp.textContent = t(hb ? 'HANDBRAKE' : 'BRAKE'); sp.classList.toggle('long', hb); } }   // in Drift the brake is the handbrake
  if (skyForced && !(gameMode === 'land' && ((variant === 'drift' && driftKind === 'touge'))) && !STREET.has(variant)) { skyForced = false; applyWorldSettings(); }
  if (STREET.has(variant)) { sky.setTimeMode('night'); skyForced = true; }   // street racing happens after dark
  run.nos = 1; run.nosOn = false; veh.nos = 0;   // the touge's night ends with it
  if (gameMode === 'city' && !storyStep) nightJob = true; else if (gameMode !== 'city') nightJob = false;   // the city opens only through the story: its missions and the night jobs of its people
  if (gameMode !== 'autobahn') return startCourse();
  restoreAutobahn();
  world.reset(); traffic.reset(); police.reset(); events.reset(); fx.reset();
  patrol.rank = rankOf(settings.policeTotal || 0); patrol.reset(); cannon.reset(); haul.reset(); bounty.need = careerEv?.count === 'caught' ? Math.max(5, careerEv.goal + 2) : 5; bounty.reset(); convoy.reset(); battle.reset(); drag.reset(); police.disabled = variant === 'police' || variant === 'bounty' || variant === 'convoy' || variant === 'drag';
  traffic.density = variant === 'drag' ? 0 : +settings.traffic;   // the drag strip is a closed stretch of Autobahn
  if (variant === 'police' || variant === 'truck') setSpecial(variant);
  if (meetCar) {   // a friend's build from a car code, driven as a loaner for this run
    const m = meetCar, spec = { ...tunedSpec(CARS[m.i], m.tune), loaner: true }; meetCar = null;
    installCar(spec, buildPlayerCar(spec, m.ci, m.style)); setTimeout(() => toast('TEST DRIVE', m.test ? `${spec.name} · 60 seconds · factory spec` : `${spec.name} · a friend's build`, 'good'), 2600);
    testing = !!m.test;
  } else testing = false;
  if (variant === 'daily' && settings.daily?.day === dailyDef().day) { variant = ''; setTimeout(() => toast('ALREADY PLAYED', 'One try per day · this one is a free run', ''), 2500); }   // a restart is not a second try
  if (variant === 'daily') {   // today's conditions; the try counts from the start
    const d = dailyDef(), y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    setCar(d.car, true); sky.setTimeMode(d.time); sky.setWeatherMode(d.weather); sky.setWeather(d.weather, true); traffic.density = +d.traffic;
    settings.dailyStreak = settings.daily?.day === y ? (settings.dailyStreak || 0) + 1 : 1; settings.daily = { day: d.day, score: 0 }; save();
  }
  veh.reset(variant === 'truck' ? LANES[2] : LANES[1], 0, (variant === 'truck' ? 70 : variant === 'drag' ? 0 : variant === 'battle' ? 120 : 100) / KMH);
  Object.assign(run, { temp: 90, hot: false, tyreWarn: false, dailyT: 0, daily: variant === 'daily', score: 0, combo: 0, comboT: 0, near: 0, fines: 0, top: 0, time: 0, limit: 0, clubs: {}, wreckT: 0, end: '', recoverT: 0, hintShown: false, lastHit: 0, continued: false, adDue: false, doubled: false, paidScore: 0, paidKm: 0, cleanKm: 0, statT: 0, statKm: 0, statLand: 0, draft: 0, draftPts: 0, events: 0, kind: '', cupRes: null, weekRes: null, challenge: null, doneT: 0, testT: testing ? TEST_T : 0 });
  camX = veh.x; view.camYaw = 0; $('toasts').innerHTML = '';
  if (variant === 'police') toast('POLIZEI · STREIFE', `${t(RANKS[patrol.rank].name)}${patrol.heli ? ' · 🚁' : ''} · catch the speeders, don't hit anyone`, 'good');
  else if (variant === 'cannon') toast('CANNONBALL', `Hamburg → München · ${LEGS[LEGS.length - 1].km} km · fuel up at the Raststätten`, 'good');
  else if (variant === 'truck') toast('SPEDITION', 'Your load is on the way', 'good');
  else if (variant === 'daily') toast('DAILY RUN', `${veh.spec.name} · 3 minutes · one try · day ${settings.dailyStreak} in a row`, 'good');
  else if (variant === 'convoy') toast('CONVOY', 'Follow the green car 12 km to the meet · do not lose him', 'good');
  else if (variant === 'battle' || variant === 'drag') { run.rivals = streetStart(); run.heatAt = undefined; if (variant === 'drag') { dragGhost.begin('drag', true); run.dg = 0; if (dragGhost.best) toast(t('YOUR GHOST'), dragGhost.best.time.toFixed(3) + ' s · ' + t('beat it'), ''); } toast(variant === 'drag' ? 'DRAG NIGHT' : 'HIGHWAY BATTLE', `${run.rivals[0].crew} · ${run.stake ? t('stake') + ' ' + euro(run.stake) : t('for rep')}`, 'good'); }
  else if (variant === 'bounty') toast('BOUNTY HUNTER', 'Five wanted cars · ram them off the road · leave the others alone', 'good');
  else toast('FREIE FAHRT', 'No limit. Don\'t hit anything.', 'good');
  cevToast(); showRadioPop(); commsStart();
  if (touchMode) { enterGameMode(); setTimeout(() => tc.calibrate(), 250); }
}
// race track or Landstraße: same car, same physics, true scale
async function startCourse() {
  if (gameMode !== 'city') cityView(false);
  traffic.reset(); police.reset(); events.reset(); fx.reset(); world.setVisible(false); setPace(1); $('toasts').innerHTML = '';
  // what kind of session: solo, race, a championship round, the weekly challenge, or a friend's ghost
  const kind = gameMode === 'track' ? (challenge ? '0' : settings.trackRace) : '', cup = kind === 'cup' ? currentCup() : null, wk = kind === 'week' ? thisWeek() : null;
  const tid = challenge ? challenge.track : cup ? cup.order[cup.round] : wk ? wk.track : settings.trackId;
  const wet = gameMode === 'track' && (cup ? cup.wet[cup.round] : !wk && !challenge && settings.trackWeather === '1');
  if (gameMode === 'track') {
    course = track; country?.setVisible(false); hamburg?.setVisible(false);
    if (wk) setCar(wk.car, true); else if (veh.spec.loaner) setCar(settings.car);
    if (!track.def || track.def.id !== tid) {
      mode = 'loading'; showLoading(TRACKS.find((q) => q.id === tid));
      try { await track.load(tid); }
      catch (e) {
        // never leave the player on a blank screen: say so, and go back to the track list
        console.error(e); hideLoading(); track.def = null; course = null;
        restoreAutobahn(); go('tracks'); toast('COULD NOT LOAD THE TRACK', 'Please try again', 'bad'); return;
      }
      hideLoading();
    }
    track.setVisible(true);
  } else if (gameMode === 'city') {
    track.setVisible(false); country?.setVisible(false); hitch.reset(null); if (variant === 'truck' || variant === 'police') setSpecial(variant); else if (veh.spec.loaner) setCar(settings.car);
    mode = 'loading'; showLoading({ name: 'Hamburg', flag: '🇩🇪', country: 'Germany' });
    try {
      if (!hamburg) hamburg = new Hamburg(scene, traffic.factory, (m, k) => world._snowy(m, k), renderer); course = hamburg; hamburg.sky = sky; hamburg.onSteam = (x, y, s) => fx.puff(x, y, s, 0.4, 0.3, 1, false, 2.2); hamburg.setLow(lightCity); await hamburg.load(); cityView(true); sky.day = settings.cityDay ?? 6; settings.cityDay = (sky.day + 1) % 7; save(); if (!skyForced) { sky.time = 21.9 + Math.random() * 1.6; const w = ['clear', 'cloudy', 'rain', 'overcast', 'rain', 'mist'][Math.random() * 6 | 0]; sky.setWeather(w, true); sky.wet = w === 'rain' ? 1 : w === 'overcast' ? 0.5 : 0; sky.nextChange = 40 + Math.random() * 40; } hamburg.setVisible(true); hamburg.shineOn(carMesh); hamburg.start(...cityStart());
      for (let k = 0; k < 400 && !hamburg.ready; k++) await new Promise((r) => setTimeout(r, 50));
      await hamburg.warm(renderer, camera, scene);
    } catch (e) { console.error(e); hideLoading(); hamburg?.setVisible(false); hamburg = null; course = null; restoreAutobahn(); go('main'); toast('COULD NOT LOAD HAMBURG', 'Please try again', 'bad'); return; }
    hideLoading(); jobs.reset(hamburg, variant, driftKind === 'mob', settings.sights || (settings.sights = [])); phone.as = null; phone.reset(hamburg, jobs, !variant && settings.phoneJobs !== '0'); if (variant === 'story') { phone.C = hamburg; phone.J = jobs; missionRun.start(driftKind, hamburg, jobs, phone); } else missionRun.reset(); minimap.setCity(hamburg);
  } else {
    duel.clear(); sprint.clear();
    {
      if (!country) country = new Country(scene, traffic.factory, world.land.village);
      course = country; track.setVisible(false); hamburg?.setVisible(false); country.setVisible(true); drift.reset();
      drift.kind = variant === 'drift' ? driftKind : ''; drift.factory = traffic.factory; drift.crowd = drift.kind === 'touge' ? () => world.land.village.ped() : null;
      if (drift.kind === 'touge') { sky.setTimeMode('night'); sky.setWeather('clear', true); sky.wet = 0; skyForced = true; }
      if (drift.kind === 'week') drift.clock = 180;
      if (drift.kind === 'battle') { const w = settings.battleWins || 0, r = BATTLE_RIVALS[Math.min(w, BATTLE_RIVALS.length - 1)]; drift.clock = 150; drift.battle = { phase: 1, half: 75, rival: { ...r, lead: r.base, chase: r.base * 0.85 } }; }
      hitch.reset(variant === 'drift' || variant === 'sprint' ? null : country, variant !== 'taxi'); hitch.mob = variant === 'taxi' && driftKind === 'mob';
    }
  }
  world.s = 0; world.frame.position.z = 0; document.body.classList.add('course');
  fx.ground = (x, s) => course.heightAt(x, s);
  if (gameMode === 'track') {   // the weather on the circuit: dry unless a rain race was chosen (or the round is wet)
    sky.setWeatherMode(wet ? 'rain' : 'clear'); sky.setWeather(wet ? 'rain' : 'clear', true); sky.wet = wet ? 1 : 0;
    if (wk && !(settings.weekly?.week === wk.week && settings.weekly.targets)) {   // medal times from the racing line, in the loaner
      const sp = CARS[wk.car]; settings.weekly = { week: wk.week, best: 0, medal: 0, targets: [1.13, 1.075, 1.035].map((f, k) => Math.round(track.lapEstimate(sp, [0.9, 0.95, 1][k]) * f * 10) / 10) }; save();
    }
  }
  const race = kind === '1' || kind === 'cup';
  const p = gameMode === 'city' ? { ...hamburg.place(...cityStart()), ...(variant === 'truck' ? hamburg.yard() : {}) } : gameMode === 'track' ? track.start(race, CARS[settings.car], cup ? { laps: 2, drivers: cup.drivers, wet } : kind === '1' && settings.trackElim === '1' ? { wet, elim: true, laps: 4 } : { wet }) : (country.wide = variant === 'drift', country.touge = (variant === 'drift' && driftKind === 'touge') || variant === 'hill', country.noTraffic = variant === 'attack' || variant === 'hill' || variant === 'duel' || (variant === 'drift' && driftKind === 'week'), country.start(variant === 'hill' ? hillSeed() : variant === 'attack' ? stageSeed() : variant === 'drift' && driftKind === 'week' ? dweekSeed() : undefined));
  if (gameMode === 'track') { ghost.begin(track.def.id, !track.race_, challenge); minimap.setTrack(track.path); } else if (variant === 'attack') { ghost.begin('stage:' + stageSeed(), true, challenge); run.stageBest = ghost.best?.time || 0; } else if (variant === 'hill') { ghost.begin('hill:' + hillSeed(), true, challenge); run.stageBest = ghost.best?.time || 0; pace.last = ''; } else if (variant === 'drift' && driftKind === 'week') ghost.begin('dstage:' + dweekSeed(), true, challenge); else ghost.hide();
  run.kind = kind; run.wet = wet; run.challenge = challenge; challenge = null;
  veh.reset(p.x, p.s, 0); veh.psi = p.psi; veh.x = p.x; veh.s = p.s; course.loc.i = p.i;
  dshot.pend = dshot.best = null; dshot.meta = null; dshot.t = 0;
  Object.assign(run, { score: 0, combo: 0, comboT: 0, near: 0, fines: 0, top: 0, time: 0, limit: 0, clubs: {}, wreckT: 0, end: '', recoverT: 0, hintShown: false, lastHit: 0, continued: false, adDue: false, doubled: false, paidScore: 0, paidKm: 0, cleanKm: 0, atk: null, atkTime: 0, dist: 0, laps: 0, overtakes: 0, squeeze: null, pos: 0, lastPos: 0, candPos: 0, candT: 0, cupRes: null, weekRes: null, elimT: 0, doneT: 0, event: null });
  camX = veh.x; view.camYaw = veh.psi; mode = 'play'; show(null);
  if (gameMode === 'track') {
    const name = track.def.name.toUpperCase(), rain = wet ? ' · 🌧' : '';
    if (cup) toast(`CUP ${cup.round + 1}/${cup.order.length} · ${name}`, `2 laps${rain} · lights out and away`, 'good');
    else if (wk) toast(`WEEKLY · ${name}`, `${CARS[wk.car].name} · ${MEDALS[1]} ${lapFmt(settings.weekly.targets[0])} · ${MEDALS[2]} ${lapFmt(settings.weekly.targets[1])} · ${MEDALS[3]} ${lapFmt(settings.weekly.targets[2])}`, 'good');
    else if (run.challenge) toast('GHOST-DUELL', `${t('Beat')} ${lapFmt(run.challenge.time)}`, 'good');
    else if (track.elim) toast(name, `${t('Elimination')} · 4 laps${rain} · ${t('last two out every lap')}`, 'good');
    else toast(name, track.race_ ? `Race · 3 laps${rain} · lights out and away` : `Time trial${rain} · go when you are ready`, 'good');
  }
  else if (variant === 'drift' && driftKind === 'tandem') toast('TANDEM', 'Slide right behind the lead car, at his angle · closer pays more', 'good');
  if (variant === 'duel') { const b = BOSSES.find((q) => q.id === run.cev?.boss) || BOSSES[0]; duel.reset(country, b, traffic.factory); }
  if (variant === 'sprint') { run.rivals = streetStart(); sprint.reset(country, traffic.factory, veh, { rivals: run.rivals, pink: run.street.pink, len: run.street.pink ? 3000 : 4000 });
    toast(run.street.pink ? `PINK SLIP · ${run.rivals[0].name.toUpperCase()}` : `STREET SPRINT · ${run.rivals[0].crew}`, run.street.pink ? `${CARS.find((c) => c.id === run.rivals[0].car)?.name} vs your ${veh.spec.name} · winner keeps both` : `4 km · 3 rivals · ${run.stake ? t('stake') + ' ' + euro(run.stake) : t('for rep')}`, 'good'); }
  if (variant === 'duel') toast(`DUEL · ${duel.boss.name.toUpperCase()}`, `First to 3 km wins · his ${CARS.find((c) => c.id === duel.boss.car)?.name || 'car'} is the prize`, 'good');
  else if (variant === 'hill') toast(`HILL CLIMB · STAGE ${hillSeed() - 8260}`, `3 km of mountain road · listen to the pace notes · ${run.stageBest ? t('best') + ' ' + timeFmt(run.stageBest) : t('set a time')}`, 'good');
  else if (variant === 'drift' && driftKind === 'battle') { const r = drift.battle.rival; toast(`DRIFT BATTLE · VS ${r.name.toUpperCase()}`, 'Run 1: you lead, he chases · run 2: chase him · the judges add both', 'good'); }
  else if (variant === 'drift' && driftKind === 'touge') toast('TOUGE · NIGHT', 'A mountain pass after dark · the crowd lines every zone · zones pay ×1.5', 'good');
  else if (variant === 'drift' && driftKind === 'week') toast(`${t('DRIFT STAGE')} ${dweekSeed() - 10960}`, `3 km · no traffic · ${ghost.best ? t('beat your ghost') + ' · ' + Math.round(-ghost.best.time).toLocaleString('en') : t('set a ghost for this week')}`, 'good');
  else if (gameMode === 'city' && variant === 'story') void 0;
  else if (gameMode === 'city') toast('HAMBURG', variant === 'taxi' ? 'Your shift starts at the taxi company' : variant === 'courier' ? 'Three parcels, from the depot to the door' : variant === 'truck' ? 'Three loads, from the yard in the port' : variant === 'police' ? 'Your patrol starts at the police station' : driftKind === 'ring' ? 'The big ring: 51 km round the whole city' : `${settings.sights.length}/${SIGHTS.length} ${t('sights found')} · ${t('drive where you like')}`, 'good');
  else if (variant === 'drift') toast('DRIFT', 'Brake = handbrake · throttle holds the slide · chain drifts', 'good');
  else toast('LANDSTRASSE', 'Endless country road. Mind the hairpins.', 'good');
  cevToast(); showRadioPop(); commsStart();
  if (touchMode) { enterGameMode(); setTimeout(() => tc.calibrate(), 250); }
}
// loading screen while a circuit is built: its name, country and a tip
const TIPS = ['Brake in a straight line, then turn in: the tyres can only do one thing at full grip.', 'Right behind another car you get a tow: pull out at the end of the straight to pass.',
  'The red and white kerbs are fine to use. The grass and gravel are not.', 'Wide entry, clip the apex, use all the track on the way out.', 'Tap R (or the ↻ button) to put the car back on the track.',
  'Your best lap on each circuit is saved. In time trial a ghost car shows it.', 'Every place you gain in a race pays: overtakes score points, the podium pays most.'];
function showLoading(def) {
  const el = $('loading'); $('ld-name').textContent = def?.name || ''; $('ld-where').textContent = def ? def.flag + ' ' + t(def.country) : '';
  $('ld-tip').textContent = t(TIPS[(Math.random() * TIPS.length) | 0]); el.classList.remove('hidden'); show(null);
}
function hideLoading() { $('loading').classList.add('hidden'); }
function toast(text, sub, cls = '') {
  if (showHook(String(text), sub, cls)) return;
  const el = document.createElement('div'); el.className = 'toast ' + cls; el.textContent = t(text);
  if (sub) { const s = document.createElement('small'); s.textContent = t(sub); el.appendChild(s); }
  const box = $('toasts'); box.appendChild(el); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => el.remove(), 2400);
}
const SCREENS = ['profile', 'story', 'nights', 'main', 'garage', 'music', 'settings', 'pause', 'over', 'tracks', 'modes', 'career', 'advent', 'street'];
function show(name) { for (const s of SCREENS) $('s-' + s).classList.toggle('hidden', s !== name); $('hud').classList.toggle('hidden', mode !== 'play'); $('touch').classList.toggle('hidden', !(touchMode && mode === 'play')); }
function go(target) {
  audio.click();
  if (target === 'back') target = prevScreen;
  // leaving the first street race from the pause menu settles it as a loss: the stake comes back
  if (mode === 'paused' && (target === 'main' || target === 'play') && run.street?.first && !run.street.paid) streetResult({ win: false, pos: 0 });
  switch (target) {
    case 'play':
      if (!career.owns(CARS[settings.car].id)) setCar(settings.lastCar || 0);
      if (!settings.tutorialDone) { showTutorial(() => go('play')); return; }
      mode = 'play'; startRun(); show(null); break;
    case 'resume': mode = 'play'; show(null); if (touchMode) { enterGameMode(); tc.calibrate(); } break;
    case 'pause': mode = 'paused'; prevScreen = 'pause'; endPhoto(); show('pause'); releaseWake(); break;
    case 'photo': if (mode === 'paused') startPhoto(); break;
    case 'profile': mode = 'menu'; renderProfile(); show('profile'); break;
    case 'story': mode = 'menu'; prevScreen = 'main'; careerEv = null; storyStep = null; restoreAutobahn(); renderStory(); show('story'); break;
    case 'main': testFrom = -1; mode = 'menu'; prevScreen = 'main'; careerEv = null; storyStep = null; restoreAutobahn(); resetToCruise(); updateMainUI(); updateRepUI(); show('main'); setTimeout(guideCheck, 500); break;
    case 'garage': mode = 'garage'; prevScreen = 'main'; restoreAutobahn(); resetToCruise(); if (testFrom >= 0) { setCar(testFrom); testFrom = -1; } updateGarageUI(); show('garage'); break;
    case 'nights': mode = 'menu'; prevScreen = 'story'; careerEv = null; storyStep = null; restoreAutobahn(); renderNights(); show('nights'); break;
    case 'modes': mode = 'menu'; prevScreen = 'main'; careerEv = null; storyStep = null; restoreAutobahn(); renderModes(); show('modes'); break;
    case 'street': mode = 'menu'; prevScreen = 'main'; careerEv = null; storyStep = null; restoreAutobahn(); renderStreet(); show('street'); break;
    case 'advent': mode = 'menu'; prevScreen = 'main'; renderAdvent(); show('advent'); break;
    case 'career': mode = 'menu'; prevScreen = 'main'; restoreAutobahn(); careerEv = null; storyStep = null; renderCareer(); show('career'); break;
    case 'tracks': mode = 'menu'; prevScreen = 'main'; careerEv = null; storyStep = null; restoreAutobahn(); renderTrackList(); show('tracks'); break;
    case 'music': if (mode !== 'paused') { if (mode !== 'menu') { restoreAutobahn(); resetToCruise(); } mode = 'menu'; prevScreen = 'main'; } musicSel = audio.radio?.station >= 0 ? audio.radio.station : musicSel; updateMusicUI(); show('music'); break;
    case 'settings': if (mode !== 'paused') { if (mode !== 'menu') { restoreAutobahn(); resetToCruise(); } mode = 'menu'; prevScreen = 'main'; } show('settings'); break;
    case 'over': mode = 'over'; show('over'); releaseWake(); break;
  }
}
// the advent calendar: a door a day from the 1st to the 24th of December, each pays; the 24th pays most
const ADVENT_PAY = (d) => (d === 24 ? 5000 : d % 6 === 0 ? 1500 : 400 + d * 40);
function updateRepUI() { const el = $('m-rep'); if (el) el.textContent = `${t('REP')} · ${t(REP_LEVELS[repLevel(settings.rep || 0)].name)}`; }
function renderAdvent() {
  const now = new Date(), dec = now.getMonth() === 11, today = dec ? now.getDate() : now.getMonth() === 0 && now.getDate() <= 6 ? 24 : 0, yr = dec ? now.getFullYear() : now.getFullYear() - 1;
  const A = settings.advent?.year === yr ? settings.advent : (settings.advent = { year: yr, open: [] }), g = $('adv-grid'); g.innerHTML = '';
  // the doors in a fixed muddle, like a real calendar
  for (const d of [7, 19, 2, 13, 22, 5, 16, 10, 1, 24, 11, 4, 18, 8, 21, 14, 3, 12, 23, 6, 17, 9, 20, 15]) {
    const b = document.createElement('button'), open = A.open.includes(d); b.className = (open ? 'open' : '') + (d === Math.min(today, 24) && !open ? ' today' : ''); b.disabled = d > today && !open;
    b.innerHTML = open ? `${d === 24 ? '🎄' : d % 6 === 0 ? '⭐' : '🎁'}<small data-noi18n>${euro(ADVENT_PAY(d))}</small>` : `<span data-noi18n>${d}</span>`;
    b.onclick = () => { if (open || d > today) return; A.open.push(d); career.earn(ADVENT_PAY(d)); save(); audio.bonus(); haptic(20);
      toast(d === 24 ? 'FROHE WEIHNACHTEN!' : `DOOR ${d}`, `+${euro(ADVENT_PAY(d))}`, 'good'); renderAdvent(); updateMainUI(); };
    g.appendChild(b);
  }
}
// snow falling over the main menu at Christmas
const menuSnow = { flakes: [], on: false };
function snowMenu() {
  const c = $('menu-snow'); if (!c) return; const on = xmasOn() && mode === 'menu' && !$('s-main').classList.contains('hidden');
  if (!on) { if (menuSnow.on) { c.getContext('2d').clearRect(0, 0, c.width, c.height); menuSnow.on = false; } return; }
  menuSnow.on = true; const w = c.clientWidth, h = c.clientHeight; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const F = menuSnow.flakes; while (F.length < 90) F.push({ x: Math.random() * w, y: Math.random() * h, r: 0.8 + Math.random() * 2.4, v: 18 + Math.random() * 40, p: Math.random() * 6 });
  const g = c.getContext('2d'), t = performance.now() / 1000; g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.85)';
  for (const f of F) { f.y += f.v / 60; if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; } const x = f.x + Math.sin(t + f.p) * 12; g.beginPath(); g.arc(x, f.y, f.r, 0, 7); g.fill(); }
}
// the street hub: rep, the stake for tonight, and the pink slip on offer
// the crew league: a new week starts on Monday; last week's finish pays out once
function leagueCheck() {
  const w = streetWeek(), L = settings.league;
  if (L && L.week < w && !L.done) {
    const rows = leagueRows(L.week, L.pts, repLevel(settings.rep || 0), 1), pos = rows.findIndex((r) => r.you) + 1, prize = [0, 8000, 4000, 2000][pos] || 0;
    if (L.pts > 0) setTimeout(() => toast(t('CREW LEAGUE') + ' · ' + pos + '.', prize ? '+' + euro(prize) + (pos === 1 ? ' · +5 ' + t('REP') : '') : t('last week'), prize ? 'good' : ''), 1200);
    if (prize && L.pts > 0) { career.earn(prize); if (pos === 1) settings.rep = (settings.rep || 0) + 5; }
  }
  if (!L || L.week !== w) { settings.league = { week: w, pts: 0 }; save(); }
}
let stLeague = false;
function renderLeague() {
  leagueCheck(); const L = settings.league, left = weekLeft(), frac = 1 - left / (7 * 864e5);
  const rows = leagueRows(L.week, L.pts, repLevel(settings.rep || 0), frac), pos = rows.findIndex((r) => r.you) + 1;
  $('st-league').textContent = `${t('CREW LEAGUE')} · ${pos}.`;
  const d = Math.floor(left / 864e5), h = Math.floor(left % 864e5 / 36e5);
  $('st-ltable').innerHTML = `<div class="lhead">${t('This week')} · ${t('ends in')} ${d ? d + 'd ' : ''}${h}h · 1. ${euro(8000)} · 2. ${euro(4000)} · 3. ${euro(2000)}</div>` +
    rows.map((r, i) => `<div class="lrow${r.you ? ' you' : ''}"><span>${i + 1}</span><b style="color:#${r.col.toString(16).padStart(6, '0')}">${r.you ? t('YOU') : r.name}</b><em>${r.pts}</em></div>`).join('') +
    `<div class="lhead">${t('Win street races for points: sprint 30 · battle 25 · drag 20 · pink slip +40 · stake +1 per 100 €')}</div>`;
  $('s-street').classList.toggle('league', stLeague);
}
function renderStreet() {
  $('st-league').onclick = () => { stLeague = !stLeague; audio.click(); renderLeague(); };
  const rp = settings.rep || 0, lvl = repLevel(rp), cur = REP_LEVELS[lvl], nx = REP_LEVELS[lvl + 1];
  $('st-rep').textContent = `${t('REP')} · ${t(cur.name)}`; $('st-repbar').style.width = (nx ? (rp - cur.at) / (nx.at - cur.at) * 100 : 100).toFixed(0) + '%';
  $('st-next').textContent = nx ? `${rp}/${nx.at} · ${t(nx.name)}` : `${rp} · ${t('top of the scene')}`;
  const row = $('st-stakes'); row.querySelectorAll('.chip').forEach((c) => c.remove());
  STAKES.forEach((v, i) => { const b = document.createElement('button'); b.className = 'chip' + ((settings.stake || 0) === i ? ' on' : ''); b.innerHTML = v ? `${euro(v)}<small data-noi18n>${t('win')} ${euro(v * 4)}</small>` : `${t('FOR REP')}<small data-noi18n>${t('no money')}</small>`;
    b.onclick = () => { settings.stake = i; save(); audio.click(); renderStreet(); }; row.appendChild(b); });
  { const h = heatNow(settings.heat), n = Math.ceil(h - 0.05), el = $('st-heat'); el.innerHTML = `${t('HEAT')} <span>${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
    el.title = n ? t('More police in highway battles. Win at 3 stars or more for +1 rep. Cools off one star every 6 hours.') : t('The police do not know you yet');
    $('st-heatsub').textContent = n >= 3 ? t('police are watching · +1 rep per win') : n ? t('cools off over time') : ''; }
  renderLeague();
  const w = settings.streetWins || 0; $('md-sprint').textContent = w ? `${w} ${t(w === 1 ? 'win' : 'wins')}` : ''; $('md-sbattle').textContent = ''; $('md-drag').textContent = settings.dragBest ? `${t('BEST')} ${settings.dragBest.toFixed(3)} s` : '';
  // the pink slip: a crew boss and a car you do not have; you put up the car you drive
  const pb = $('st-pink'), mine = CARS[settings.car], open = lvl >= PINK_LEVEL;
  if (open && (!settings.pinkOffer || career.owns(settings.pinkOffer.car))) {
    const want = CARS.filter((c) => !career.owns(c.id) && priceOf(c.id) > priceOf(mine.id) && c.ps <= mine.ps * 1.7 && !c.special);   // a step up, not a supercar const c = want[(Math.random() * want.length) | 0];
    if (c) { const r = lineUp(1, lvl)[0]; settings.pinkOffer = { car: c.id, name: r.name, crew: r.crew }; save(); } }
  const off = settings.pinkOffer, theirs = off && CARS.find((c) => c.id === off.car), can = open && theirs && priceOf(mine.id) > 0 && career.owns(mine.id);
  pb.classList.toggle('locked', !can); pb.classList.remove('armed');
  $('st-pinktxt').textContent = open && theirs && !career.owns(mine.id) ? `${t('Your')} ${mine.name} ${t('is gone · pick one of your cars in the garage')}` : !open ? `${t('Opens at')} ${t(REP_LEVELS[PINK_LEVEL].name)} · ${t('race a crew boss for his car')}` : !theirs ? t('No one left to race · you own every car') : priceOf(mine.id) > 0 ? `${off.name} (${off.crew}) · ${theirs.name} vs ${t('your')} ${mine.name} · ${t('3 km, winner keeps both')}` : `${off.name} ${t('wants a car worth taking · pick a bought car in the garage')}`;
  pb.onclick = () => { if (!can) { audio.click(); return; }
    if (!pb.classList.contains('armed')) { pb.classList.add('armed'); $('st-pinktxt').textContent = `${t('Tap again to race')} · ${t('lose and your')} ${mine.name} ${t('is gone')}`; audio.click(); return; }
    gameMode = 'land'; variant = 'sprint'; driftKind = 'pink'; careerEv = null; go('play'); };
}
// more modes: three tabs so each page is short
let mdTab = 'a';
function modeTabs() {
  for (const b of $('md-tabs').children) { b.classList.toggle('on', b.dataset.mt === mdTab); b.onclick = () => { mdTab = b.dataset.mt; audio.click(); modeTabs(); }; }
  for (const c of $('md-grid').children) c.classList.toggle('hidden', c.dataset.cat !== mdTab);
}
function renderModes() {
  modeTabs();
  { const n = settings.policeTotal || 0, r = rankOf(n), nx = RANKS[r + 1]; $('md-police').textContent = `${t(RANKS[r].name)} · ${n} ${t('arrests')}${nx ? ` · ${t(nx.name)} ${nx.at}` : ''}`; }
  $('md-cannon').textContent = settings.cannonBest ? `${t('BEST')} ${timeFmt(settings.cannonBest)}` : '';
  $('md-truck').textContent = settings.truckJobs ? `${settings.truckJobs} ${t('deliveries')}` : '';
  { const d = dailyDef(), done = settings.daily?.day === d.day; $('md-daily').textContent = done ? `${t('TODAY')} ${(settings.daily.score || 0).toLocaleString('en')} · ${t('come back tomorrow')}` : `${CARS[d.car].name} · ${t(WEATHERS[d.weather]?.label || d.weather)} · ${t({ dawn: 'Sunrise', day: 'Midday', sunset: 'Sunset', night: 'Night' }[d.time])}`; }
  $('md-convoy').textContent = settings.convoyBest ? `${t('BEST')} ${settings.convoyBest.toLocaleString('en')}` : '';
  $('md-bounty').textContent = settings.bountyBest ? `${t('BEST')} ${settings.bountyBest.toLocaleString('en')} €` : '';
  document.body.classList.toggle('xmas', xmasOn());
  $('md-hill').textContent = `${t('Stage')} ${hillSeed() - 8260}${settings.hillBest?.seed === hillSeed() ? ` · ${t('BEST')} ${timeFmt(settings.hillBest.t)}` : ''}`; $('md-battle').textContent = `${settings.battleWins || 0} ${t('wins')} · ${t('next')}: ${BATTLE_RIVALS[Math.min(settings.battleWins || 0, BATTLE_RIVALS.length - 1)].name}`;
  if ($('md-dweek')) $('md-dweek').textContent = `${t('Stage')} ${dweekSeed() - 10960}${Ghost.saved('dstage:' + dweekSeed()) ? ` · ${t('BEST')} ${Math.round(-Ghost.saved('dstage:' + dweekSeed()).time).toLocaleString('en')}` : ''}`;
  if ($('md-attack')) $('md-attack').textContent = `${t('Stage')} ${stageSeed() - 9960}${settings.stageBest?.seed === stageSeed() ? ` · ${t('BEST')} ${timeFmt(settings.stageBest.t)}` : ''}`;
  $('md-drift').textContent = settings.driftBest ? `${t('BEST')} ${settings.driftBest.toLocaleString('en')}` : '';
  for (const k of ['police', 'cannon', 'truck', 'drift', 'convoy', 'bounty', 'daily', 'attack', 'tandem', 'touge', 'dweek']) { const el = $('md-' + k); if (!el) continue; const n = career.starsOf(k), st = '★'.repeat(n) + '☆'.repeat(3 - n), txt = el.textContent.replace(/^[★☆]{3}( · )?/, ''); el.textContent = txt ? `${st} · ${txt}` : st; }
}
function showTutorial(done) {
  const el = $('tutorial'), steps = [...el.querySelectorAll('.tut-step')]; let i = 0;
  const draw = () => { steps.forEach((s, k) => s.classList.toggle('hidden', k !== i)); $('tut-next').textContent = t(i === steps.length - 1 ? "LET'S GO" : 'NEXT'); };
  const finish = () => { el.classList.add('hidden'); settings.tutorialDone = true; save(); done?.(); };
  $('tut-next').onclick = () => { audio.click(); if (++i >= steps.length) finish(); else draw(); }; $('tut-skip').onclick = () => { audio.click(); finish(); };
  draw(); el.classList.remove('hidden');
}
function resetToCruise() { traffic.reset(); police.reset(); events.reset(); fx.reset(); veh.reset(LANES[1], veh.s, veh.vs); }
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-go]'); if (!b) return; boot();
  if (b.id === 'o-again' && b.dataset.story) { b.dataset.story = ''; if (mode === 'over' && run.adDue && !settings.noAds) { run.adDue = false; await ads.interstitial(adOn, adOff); } storyNext(run.story); return; }
  if (mode === 'over' && run.adDue && !settings.noAds) { run.adDue = false; await ads.interstitial(adOn, adOff); }   // every 3rd run, between runs
  if (b.dataset.variant === 'daily' && settings.daily?.day === dailyDef().day) { toast('ALREADY PLAYED', 'One try per day · come back tomorrow', ''); return; }
  if (b.dataset.mode) { gameMode = b.dataset.mode; variant = b.dataset.variant || ''; driftKind = b.dataset.sub || ''; careerEv = null; storyStep = null; }
  go(b.dataset.go);
});
// a championship round is over: points by the finishing order; after the last round, the trophy and the prize
function cupFinish() {
  const cup = settings.cup, order = track.standings().map((q) => (q.player ? 'YOU' : q.name)), round = cup.round;
  const res = scoreRound(cup, order), me = res.find((r) => r.name === 'YOU');
  run.cupRes = { round, pts: me.pts };
  if (cup.done && !cup.paid) { const place = cupTable(cup).findIndex((r) => r.name === 'YOU') + 1, prize = CUP_PRIZE[place - 1] || 0;
    cup.paid = true; cup.place = place; career.earn(prize); run.cupRes.prize = prize; run.cupRes.place = place; if (place === 1) games.unlock?.('cupWin'); }
  save();
}
// a lap in the weekly challenge: personal best of the week, medals pay once each
function weeklyLap(time) {
  const w = settings.weekly; if (!w) return;
  if (!w.best || time < w.best) { w.best = time; games.submit('weekly', time * 1000); }
  const m = medalFor(time, w.targets);
  if (m > (w.medal || 0)) { let pay = 0; for (let k = (w.medal || 0); k < m; k++) pay += WEEK_PRIZE[k]; w.medal = m; career.earn(pay); run.weekRes = { medal: m, pay };
    setTimeout(() => { toast(`${MEDALS[m]} ${['', 'BRONZE', 'SILVER', 'GOLD'][m]}`, `+${euro(pay)}`, 'good'); audio.bonus(); }, 1400); }
  save();
}
// race track picker: SOLO / RACE pick a circuit; CUP shows the season; WEEKLY shows this week's challenge
function renderTrackList() {
  const kind = settings.trackRace, info = $('tr-info'), ul = $('tr-list');
  for (const [id, k] of [['tr-solo', '0'], ['tr-race', '1'], ['tr-cup', 'cup'], ['tr-week', 'week']]) $(id).classList.toggle('on', kind === k);
  $('tr-dry').classList.toggle('on', settings.trackWeather !== '1'); $('tr-wet').classList.toggle('on', settings.trackWeather === '1');
  $('tr-opts').classList.toggle('hidden', kind === 'cup' || kind === 'week'); $('tr-code').classList.toggle('hidden', kind !== '0'); $('tr-elim').classList.toggle('hidden', kind !== '1'); $('tr-elim').classList.toggle('on', settings.trackElim === '1');
  info.innerHTML = ''; info.classList.add('hidden');
  if (kind === 'cup') {
    ul.innerHTML = ''; const cup = settings.cup && !settings.cup.done ? settings.cup : settings.cup?.done ? settings.cup : null, view = cup || newSeason(0);
    view.order.forEach((id, k) => { const q = TRACKS.find((x) => x.id === id), r = cup?.results[k], li = document.createElement('li');
      li.className = 'cup' + (r ? ' done' : k === (cup?.round || 0) && !cup?.done ? ' next' : '');
      li.innerHTML = `<b data-noi18n>${k + 1}. ${q.flag} ${q.name}</b><small>${r ? 'P' + r.pos + ' · ' + (CUP_POINTS_OF(r.pos)) + ' ' + t('pts') : cup ? (view.wet[k] ? '🌧 ' + t('Rain') : '☀ ' + t('Dry')) : '—'}</small>`; ul.appendChild(li); });
    if (cup) { const tab = cupTable(cup), me = tab.findIndex((r) => r.name === 'YOU');
      info.innerHTML = `<span><b>${t(cup.done ? 'FINAL' : 'STANDINGS')}</b></span>` + tab.slice(0, 4).map((r, k) => `<span class="${r.name === 'YOU' ? 'me' : ''}">${k + 1}. ${r.name === 'YOU' ? t('YOU') : r.name} ${r.pts}</span>`).join('') + (me > 3 ? `<span class="me">${me + 1}. ${t('YOU')} ${tab[me].pts}</span>` : '') + `<button id="tr-newcup">${t('NEW SEASON')}</button>`;
      info.classList.remove('hidden'); $('tr-newcup').onclick = () => { audio.click(); settings.cup = newSeason(); save(); renderTrackList(); };
      requestAnimationFrame(() => ul.querySelector('.next')?.scrollIntoView({ block: 'nearest' }));
    } else { info.innerHTML = `<span>${t('8 rounds, 7 rivals, 2 laps each. Points 25-18-15-12-10-8-6-4. Champion wins')} ${euro(CUP_PRIZE[0])}.</span>`; info.classList.remove('hidden'); }
    return;
  }
  if (kind === 'week') {
    const wk = thisWeek(), q = TRACKS.find((x) => x.id === wk.track), car = CARS[wk.car], w = settings.weekly?.week === wk.week ? settings.weekly : null;
    const left = Math.ceil(((wk.week + 1) * 7 + 4) - Date.now() / 864e5);
    ul.innerHTML = `<li class="cup next"><b data-noi18n>${q.flag} ${q.name}</b><small data-noi18n>${car.name} · ${t('loaner, factory spec')}</small></li>
      <li class="cup"><b>${w?.best ? lapFmt(w.best) + ' ' + MEDALS[w.medal || 0] : '–:––.–––'}</b><small>${t('your best this week')} · ${left} ${t(left === 1 ? 'day left' : 'days left')}</small></li>`;
    info.innerHTML = w?.targets ? [1, 2, 3].map((m) => `<span>${MEDALS[m]} ${lapFmt(w.targets[m - 1])} · +${euro(WEEK_PRIZE[m - 1])}</span>`).join('') : `<span>${MEDALS[1]} +${euro(WEEK_PRIZE[0])} · ${MEDALS[2]} +${euro(WEEK_PRIZE[1])} · ${MEDALS[3]} +${euro(WEEK_PRIZE[2])} · ${t('medal times show after the first run')}</span>`;
    info.classList.remove('hidden'); return;
  }
  ul.innerHTML = ''; const best = settings.laps || {};
  for (const q of TRACKS) { const li = document.createElement('li'); li.className = q.id === settings.trackId ? 'on' : ''; li.dataset.track = q.id;
    const b = best[q.id]; li.innerHTML = `<b data-noi18n>${q.flag} ${q.name}</b><small>${t(q.country)}${b ? ' · ' + t('BEST') + ' ' + lapFmt(b) : ''}</small>`; ul.appendChild(li); }
}
$('tr-list').addEventListener('click', (e) => { const li = e.target.closest('li'); if (!li || !li.dataset.track) return; settings.trackId = li.dataset.track; save(); audio.click(); renderTrackList(); });
$('tr-solo').addEventListener('click', () => { settings.trackRace = '0'; save(); audio.click(); renderTrackList(); });
$('tr-race').addEventListener('click', () => { settings.trackRace = '1'; save(); audio.click(); renderTrackList(); });
$('tr-cup').addEventListener('click', () => { settings.trackRace = 'cup'; save(); audio.click(); renderTrackList(); });
$('tr-week').addEventListener('click', () => { settings.trackRace = 'week'; save(); audio.click(); renderTrackList(); });
$('tr-dry').addEventListener('click', () => { settings.trackWeather = '0'; save(); audio.click(); renderTrackList(); });
$('tr-elim').addEventListener('click', () => { settings.trackElim = settings.trackElim === '1' ? '0' : '1'; save(); audio.click(); renderTrackList(); });
$('tr-wet').addEventListener('click', () => { settings.trackWeather = '1'; save(); audio.click(); renderTrackList(); });
const CUP_POINTS_OF = (pos) => [25, 18, 15, 12, 10, 8, 6, 4][pos - 1] || 0;
// car meet: a build as a short code (car, paint, style, tuning) and a test drive of a friend's build
let nyeToast = false;
let meetCar = null, testing = false, testFrom = -1;
const TEST_T = 60;   // a showroom test drive, in seconds
const b64u = { enc: (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dec: (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))) };
function carCode(id) {
  const st = career.styleOf(id), tn = career.tuneOf(id), body = JSON.stringify([id, settings.colors[id] || 0, st.rim, st.wing, st.liv, 0, tn.tyres, tn.brakes, tn]);
  let h = 0; for (const ch of body) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `ARC1.${b64u.enc(body)}.${(h % 46656).toString(36)}`;
}
function readCarCode(code) {
  const m = /ARC1\.([A-Za-z0-9_-]+)\.([0-9a-z]+)/.exec(String(code).trim()); if (!m) throw new Error('code');
  const body = b64u.dec(m[1]); let h = 0; for (const ch of body) h = (h * 31 + ch.charCodeAt(0)) >>> 0; if ((h % 46656).toString(36) !== m[2]) throw new Error('checksum');
  const [id, ci, rim, wing, liv, engine, tyres, brakes, parts] = JSON.parse(body), i = CARS.findIndex((c) => c.id === id); if (i < 0) throw new Error('car');
  const n = (v, max) => Math.max(0, Math.min(max, v | 0));
  return { i, ci: n(ci, CARS[i].colors.length - 1), style: { rim: n(rim, RIM_STYLES.length - 1), wing: n(wing, WING_STYLES.length - 1), liv: n(liv, LIVERIES.length - 1) }, tune: parts && typeof parts === 'object' ? Object.fromEntries(TUNE_PARTS.map((p) => [p, n(parts[p], tuneMax(p))])) : fromLegacy({ engine: n(engine, 3), tyres: n(tyres, 3), brakes: n(brakes, 3) }) };
}
function meetMsg(m, bad) { const el = $('cm-msg'); el.textContent = t(m); el.style.color = bad ? '#ff7a6a' : ''; }
$('g-meet').addEventListener('click', () => { audio.click(); $('cm-text').value = ''; meetMsg(''); $('meetbox').classList.remove('hidden'); });
$('cm-close').addEventListener('click', () => { audio.click(); $('meetbox').classList.add('hidden'); });
$('cm-share').addEventListener('click', async () => {
  audio.click(); const s = CARS[settings.car], code = carCode(s.id); $('cm-text').value = code; $('cm-text').select();
  if (navigator.share) { try { await navigator.share({ text: `Autobahn Rush · ${s.name}\n${code}` }); meetMsg('Shared.'); return; } catch { /* cancelled */ } }
  try { await navigator.clipboard.writeText(code); meetMsg('Code copied. Send it to a friend.'); } catch { meetMsg('Copy the code above and send it to a friend.'); }
});
$('cm-drive').addEventListener('click', () => {
  audio.click();
  try { meetCar = readCarCode($('cm-text').value); } catch { meetMsg('That is not a valid car code.', true); return; }
  $('meetbox').classList.add('hidden'); gameMode = 'autobahn'; variant = ''; go('play');
});

// ghost codes: share the best lap on the chosen circuit, or race a friend's
function ghostMsg(m, bad) { const el = $('gb-msg'); el.textContent = t(m); el.style.color = bad ? '#ff7a6a' : ''; }
$('tr-code').addEventListener('click', () => { audio.click(); $('gb-text').value = ''; ghostMsg(''); $('ghostbox').classList.remove('hidden'); });
$('gb-close').addEventListener('click', () => { audio.click(); $('ghostbox').classList.add('hidden'); });
$('gb-share').addEventListener('click', async () => {
  audio.click(); const id = settings.trackId, g = Ghost.saved(id), q = TRACKS.find((x) => x.id === id);
  if (!g) { ghostMsg('No best lap on this circuit yet: drive a time trial first.', true); return; }
  try {
    const code = await encodeGhost(id, g); $('gb-text').value = code; $('gb-text').select();
    const text = `Autobahn Rush · ${q.name} · ${lapFmt(g.time)}\n${code}`;
    if (navigator.share) { try { await navigator.share({ text }); ghostMsg('Shared.'); return; } catch { /* cancelled: fall back to the clipboard */ } }
    try { await navigator.clipboard.writeText(code); ghostMsg('Code copied. Send it to a friend.'); } catch { ghostMsg('Copy the code above and send it to a friend.'); }
  } catch { ghostMsg('Could not make a code on this device.', true); }
});
$('gb-race').addEventListener('click', async () => {
  audio.click();
  try {
    const g = await decodeGhost($('gb-text').value), q = TRACKS.find((x) => x.id === g.track);
    if (g.track.startsWith('dstage:')) { challenge = g; $('ghostbox').classList.add('hidden'); toast('GHOST-DUELL', `${t('DRIFT STAGE')} ${+g.track.slice(7) - 10960} · ${Math.round(-g.time).toLocaleString('en')}`, 'good'); gameMode = 'land'; variant = 'drift'; driftKind = 'week'; go('play'); return; }
    if (g.track.startsWith('hill:')) { challenge = g; $('ghostbox').classList.add('hidden'); toast('GHOST-DUELL', `${t('HILL CLIMB')} ${+g.track.slice(5) - 8260} · ${timeFmt(g.time)}`, 'good'); gameMode = 'land'; variant = 'hill'; go('play'); return; }
    if (g.track.startsWith('stage:')) { challenge = g; $('ghostbox').classList.add('hidden'); toast('GHOST-DUELL', `${t('Stage')} ${+g.track.slice(6) - 9960} · ${timeFmt(g.time)}`, 'good'); gameMode = 'land'; variant = 'attack'; go('play'); return; }
    challenge = g; settings.trackId = g.track; settings.trackRace = '0'; save(); $('ghostbox').classList.add('hidden');
    toast('GHOST-DUELL', `${q.name} · ${lapFmt(g.time)}`, 'good'); gameMode = 'track'; go('play');
  } catch { ghostMsg('That is not a valid ghost code.', true); }
});
$('o-ghost').addEventListener('click', async (e) => {
  e.stopPropagation(); audio.click(); const dw = variant === 'drift', hl = variant === 'hill', id = dw ? 'dstage:' + dweekSeed() : hl ? 'hill:' + hillSeed() : 'stage:' + stageSeed(), g = Ghost.saved(id); if (!g) return;
  try { const code = await encodeGhost(id, g), text = dw ? `Autobahn Rush · ${t('DRIFT STAGE')} ${dweekSeed() - 10960} · ${Math.round(-g.time).toLocaleString('en')}\n${code}` : hl ? `Autobahn Rush · ${t('HILL CLIMB')} ${hillSeed() - 8260} · ${timeFmt(g.time)}\n${code}` : `Autobahn Rush · ${t('Stage')} ${stageSeed() - 9960} · ${timeFmt(g.time)}\n${code}`;
    if (navigator.share) { try { await navigator.share({ text }); return; } catch { /* cancelled */ } }
    try { await navigator.clipboard.writeText(code); toast(t('Code copied. Send it to a friend.'), '', 'good'); } catch { $('gb-text').value = code; ghostMsg(''); $('ghostbox').classList.remove('hidden'); }
  } catch { toast(t('Could not make a code on this device.'), '', 'bad'); }
});
function lapFmt(t) { if (!(t > 0)) return '–:––.–––'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(3).padStart(6, '0')}`; }
// keep going after a crash or an arrest by watching one rewarded ad (once per run)
$('o-continue').addEventListener('click', async (e) => {
  e.stopPropagation(); if (run.continued || mode !== 'over') return; boot();
  const ok = await rewarded();
  if (ok) revive(); else toast('KEINE WERBUNG VERFÜGBAR', 'Try again in a moment', '');
});
$('set-tutorial').addEventListener('click', () => { settings.tutSeen = {}; if (settings.guide === 'done' || !settings.guide) settings.guide = 'retour'; save(); showTutorial(() => { if (mode === 'menu') go('main'); }); toast('TUTORIALS RESET', 'Each mode shows its guide again', 'good'); });
// codes: only a hash is stored here, never the code itself
const CODES = { '5778141d117aae66ecb8a295ee0a533b6fb1f95fed6b36ef4b0241235abeca83': 'all' };
async function redeem(code) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code.trim()));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (CODES[hex] !== 'all') return false;
  settings.owned = CARS.map((c) => c.id); settings.paints = Object.fromEntries(CARS.map((c) => [c.id, c.colors.map((_, i) => i)]));
  settings.noAds = true; settings.money = Math.max(settings.money, 1000000); settings.tutorialDone = true; save();
  $('m-noads').classList.add('hidden'); games.unlock('collector'); updateMainUI(); updateGarageUI(); return true;
}
$('set-code-go').addEventListener('click', async () => { const el = $('set-code'); const ok = await redeem(el.value).catch(() => false); el.value = '';
  el.placeholder = t(ok ? 'Everything unlocked' : 'Invalid code'); el.classList.toggle('ok', ok); el.classList.toggle('bad', !ok); if (ok) audio.bonus(); });
$('set-code').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') $('set-code-go').click(); });
$('set-policy').addEventListener('click', () => { window.open(PRIVACY_URL, '_system') || (location.href = PRIVACY_URL); });
$('set-errors').addEventListener('click', async () => { const r = await sendErrorReport(`car ${veh.spec?.id} · lang ${settings.lang}`); if (r === 'copied') toast('Report copied – paste it into an e-mail or GitHub issue', '', ''); });
// in the app: "remove ads" purchase and Google Play Games
$('m-noads').addEventListener('click', async () => { boot(); if (await store.buy()) { settings.noAds = true; save(); toast('Ads removed. Thank you!', '', 'good'); $('m-noads').classList.add('hidden'); } });
$('set-restore').addEventListener('click', async () => { if (await store.restore()) { settings.noAds = true; save(); toast('Ads removed. Thank you!', '', 'good'); $('m-noads').classList.add('hidden'); } });
$('m-lb').addEventListener('click', () => games.showLeaderboards()); $('m-ach').addEventListener('click', () => games.showAchievements());
if (window.Capacitor?.isNativePlatform?.()) {
  store.init().then((owned) => { if (owned) { settings.noAds = true; save(); }
    $('m-noads').classList.toggle('hidden', settings.noAds || !store.available); $('set-restore').classList.toggle('hidden', !store.available); if (store.price) $('m-noads-price').textContent = store.price; });
  games.init().then((on) => ['m-lb', 'm-ach'].forEach((id) => $(id).classList.toggle('hidden', !on)));
}
// consent can be changed at any time (needed where the consent form applies)
$('privacy').addEventListener('click', () => ads.privacyOptions());
if (window.Capacitor?.isNativePlatform?.()) $('privacy').classList.remove('hidden');
// a rewarded ad (free and instant for players who bought "remove ads"); the game is held while it shows
async function rewarded() { if (settings.noAds) return true; const was = mode; if (was === 'play') mode = 'paused'; const ok = await ads.rewarded(adOn, adOff); if (was === 'play' && mode === 'paused') mode = 'play'; return ok; }
$('o-double').addEventListener('click', async (e) => { e.stopPropagation(); if (run.doubled) return; boot();
  if (await rewarded()) { run.doubled = true; career.earn(run.earned); $('o-money').textContent = '+' + euro(run.earned * 2); $('o-double').classList.add('hidden'); audio.bonus(); } });
// a speed-camera fine can be waived by watching an ad (offered for a few seconds)
let waiveT = 0;
$('h-waive').addEventListener('click', async (e) => { e.stopPropagation(); const f = run.lastFine; if (!f) return; $('h-waive').classList.add('hidden'); run.lastFine = 0;
  if (await rewarded()) { run.score += f; toast('FINE WAIVED', '+' + f, 'good'); } });
// every run starts with a sound car: damage and dents belong to the run they happened in and are never carried over.
// Continuing after a wreck patches the car up enough to finish the job.
const PATCHED = 35;
function revive() {
  run.continued = true; run.adDue = false; ads.runs = Math.max(0, ads.runs - 1);   // a continued run is the same try
  if (course) { course.recover(veh); veh.damage = PATCHED; veh.wrecked = false; view.camYaw = veh.psi; if (country && course === country) country.cars = country.cars.filter((c) => { if (Math.abs(c.d - country.loc.along) < 140) { country._release(c); return false; } return true; });
    run.wreckT = 0; run.end = ''; camX = veh.x; mode = 'play'; show(null); if (touchMode) enterGameMode(); loadDents(true); toast('WEITER GEHT\'S', 'Car patched up', 'good'); return; }
  const { rd, h } = roadHeading();
  let x; if (rd) { const lo = rd.kind === 'land' ? 2.2 : rd.kind === 'kreis' ? 1.75 : 0, xc = rd.xAt(veh.s); x = rd.kind === 'area' ? clamp(veh.x, xc - rd.hwAt(veh.s) + 2, xc + rd.hwAt(veh.s) - 2) : xc + lo; }
  else x = LANES.reduce((b, l) => (Math.abs(l - veh.x) < Math.abs(b - veh.x) ? l : b), LANES[1]);
  veh.reset(x, veh.s, 16); veh.damage = PATCHED; veh.psi = h; veh.vx = Math.sin(h) * 16; veh.vs = Math.cos(h) * 16;
  police.reset(); events.reset();
  if (variant === 'truck' && !haul.done) haul.resume(veh, world.land, CARGO[(Math.random() * CARGO.length) | 0]);   // the lorry keeps its job (or gets a fresh one if the drop is now behind it)
  for (const c of [...traffic.cars]) if (Math.abs(c.s - veh.s) < 140) { traffic._release(c); traffic.cars.splice(traffic.cars.indexOf(c), 1); }
  world.obstacles = world.obstacles.filter((o) => o.rock || Math.abs(o.s - veh.s) > 60 || Math.abs(o.x - veh.x) > 6);
  run.wreckT = 0; run.end = ''; camX = veh.x; mode = 'play'; show(null); if (touchMode) enterGameMode();
  loadDents(true); toast('WEITER GEHT\'S', 'Car patched up · police shaken off', 'good');
}

let booted = false;
// any first tap or key starts the sound (browsers only allow audio after the player has touched the page)
addEventListener('pointerdown', () => { if (!booted) boot(); }, { capture: true });
async function boot() {
  if (booted) { audio.resume(); return; } booted = true; if (settings.profile) ads.init(settings.profile.age);
  await audio.init(); applyAudioSettings(); audio.setEngine(veh.spec);
  audio.radio.hidden = settings.hidden;
  audio.radio.env = () => ({ weather: sky.weather, night: sky.night });   // the presenters' weather report follows the sky
  audio.radio.onChange = (info) => { settings.station = audio.radio.station; save(); updateRadioUI(info); showRadioPop(); };
  await audio.radio.user.ready; audio.radio.setStation(Math.min(settings.station, STATIONS.length - 1));
}
addEventListener('pointerdown', boot);

function fmtSpeed(ms) { return Math.round(ms * (settings.units === 'mph' ? 2.23694 : 3.6)); }

function gameOver() {
  if (settings.guide === 'free') settings.guide = run.story || storyStep ? 'street' : 'story';
  if (STREET.has(variant) && run.street && !run.street.paid) streetResult({ win: false, pos: 0 });   // a wreck or a bust loses the race (and a pink slip)
  const best = Math.max(settings.best, Math.round(run.score)), isBest = run.score > settings.best && run.score > 0; settings.best = best; save();
  $('o-kicker').textContent = t(run.end || 'TOTALSCHADEN');
  $('o-kicker').classList.toggle('win', (gameMode === 'track' && track.finished) || (STREET.has(variant) && run.pos === 1));
  $('o-score').textContent = Math.round(run.score).toLocaleString('en'); $('o-best').textContent = t(isBest ? 'NEW BEST' : 'BEST ' + best.toLocaleString('en'));
  $('o-dist').textContent = ((course ? run.dist : veh.s / PACE) / 1000).toFixed(1); $('o-top').textContent = fmtSpeed(run.top); $('o-unit').textContent = 'top ' + (settings.units === 'mph' ? 'mph' : 'km/h');
  $('o-near').textContent = run.near; $('o-fines').textContent = run.fines;
  if (gameMode === 'track') { $('o-near').textContent = run.laps; $('o-fines').textContent = track.best ? lapFmt(track.best) : '–'; }
  $('o-near').nextElementSibling.textContent = t(gameMode === 'track' ? 'laps' : 'near misses'); $('o-fines').nextElementSibling.textContent = t(gameMode === 'track' ? 'best lap' : gameMode === 'land' ? 'Kehren' : 'Blitzer');
  if (gameMode === 'land') $('o-fines').textContent = run.kehren || 0;
  // the extra modes show their own numbers
  const stat = (a, al, b, bl) => { $('o-near').textContent = a; $('o-near').nextElementSibling.textContent = t(al); $('o-fines').textContent = b; $('o-fines').nextElementSibling.textContent = t(bl); };
  if (variant === 'police' && !course) { stat(patrol.arrests, 'arrests', `${patrol.strikes}/3`, 'strikes'); if (patrol.arrests > (settings.policeBest || 0)) { settings.policeBest = patrol.arrests; save(); } }
  if (variant === 'cannon' && !course) stat(`${cannon.leg - 1}/${LEGS.length - 1}`, 'cities', cannon.done ? timeFmt(cannon.t) : '–', settings.cannonBest ? t('time') + ' · ' + t('best') + ' ' + timeFmt(settings.cannonBest) : 'time');
  if (gameMode === 'city' && (variant === 'truck' || variant === 'courier')) stat(jobs.drops, 'deliveries', jobs.earned.toLocaleString('en'), 'earned');
  if (gameMode === 'city' && variant === 'police') stat(jobs.arrests, 'tickets', jobs.lost, 'got away');
  if (variant === 'truck' && !course) stat(haul.drops, 'deliveries', haul.fines, 'fines');
  if (variant === 'daily' && !course) { settings.daily = { ...settings.daily, score: Math.round(run.score) }; settings.dailyBest = Math.max(settings.dailyBest || 0, Math.round(run.score)); save(); stat(settings.dailyStreak || 1, 'days in a row', (settings.dailyBest || 0).toLocaleString('en'), 'best daily'); }
  if (variant === 'convoy' && !course) { stat(`${Math.round(convoy.tightT / Math.max(1, run.time) * 100)}%`, 'right behind him', `${Math.min(convoy.goal, convoy.km).toFixed(1)} km`, 'distance'); if (run.score > (settings.convoyBest || 0)) { settings.convoyBest = Math.round(run.score); save(); } }
  if (variant === 'bounty' && !course) { stat(`${bounty.caught}/${bounty.total}`, 'caught', `${bounty.earned.toLocaleString('en')} €`, 'bounty'); if (bounty.earned > (settings.bountyBest || 0)) { settings.bountyBest = bounty.earned; save(); } }
  if (STREET.has(variant) && run.street) stat(variant === 'drag' && drag.et ? drag.et.toFixed(3) + ' s' : run.pos ? 'P' + run.pos : '–', variant === 'drag' ? 'ET' : 'position', `+${run.street.rep || 0}`, `${t('REP')} · ${t(REP_LEVELS[streetLevel()].name)}`);
  if (variant === 'hill' && course) stat(run.atkTime ? timeFmt(run.atkTime) : '–', 'time', settings.hillBest?.seed === hillSeed() ? timeFmt(settings.hillBest.t) : '–', 'best');
  if (variant === 'attack' && course) stat(run.atkTime ? timeFmt(run.atkTime) : '–', 'time', settings.stageBest?.seed === stageSeed() ? timeFmt(settings.stageBest.t) : '–', 'best');
  $('o-dphoto').classList.toggle('hidden', !(variant === 'drift' && dshot.best));
  $('o-ghost').classList.toggle('hidden', !(variant === 'attack' && Ghost.saved('stage:' + stageSeed()) || variant === 'hill' && Ghost.saved('hill:' + hillSeed()) || variant === 'drift' && driftKind === 'week' && Ghost.saved('dstage:' + dweekSeed())));
  if (variant === 'drift' && course) stat(Math.round(drift.best).toLocaleString('en'), 'best drift', Math.round(settings.driftBest || 0).toLocaleString('en'), 'record');
  // stars for the mode: bronze, silver, gold, each paid once
  let r0 = null;
  { const key = gameMode === 'track' ? null : variant === 'drift' && driftKind ? { tandem: 'tandem', touge: 'touge', week: 'dweek' }[driftKind] : variant || gameMode, r = key ? career.stars(key, Math.round(run.score)) : null, el = $('o-stars'); el.classList.toggle('hidden', !r); r0 = r;
    if (variant === 'drift') mission('driftRun', run.score, 'max');
    if (r) { el.innerHTML = `<span class="st">${[0, 1, 2].map((k) => `<i class="${k < r.stars ? 'on' : ''} s${k}">★</i>`).join('')}</span><small></small>`;
      el.querySelector('small').textContent = r.fresh ? `+${r.fresh} ★ · +${euro(r.pay)}` : r.next ? `${t('next star at')} ${r.next.toLocaleString('en')}` : t('all stars'); el.classList.toggle('fresh', r.fresh > 0); if (r.fresh) audio.bonus(); } }
  careerResult(r0);
  run.adDue = !settings.noAds && ads.countRun(); $('o-continue').classList.toggle('hidden', !!run.continued);
  // money for this run (once, even if the run is continued later: only the new part counts)
  const km = (course ? run.dist : veh.s / PACE) / 1000, earned = Math.round(career.payout(run.score - (run.paidScore || 0), km - (run.paidKm || 0)) * (camp.rank >= 4 ? 1.1 : 1)); run.paidScore = run.score; run.paidKm = km;
  career.earn(earned); run.earned = earned; $('o-money').textContent = '+' + euro(earned); $('o-double').classList.toggle('hidden', !!run.doubled || earned < 20);
  for (const el of document.querySelectorAll('.adcta small')) el.classList.toggle('hidden', !!settings.noAds);
  if (gameMode === 'track' || run.doneT || STREET.has(variant)) $('o-continue').classList.add('hidden');
  renderResults(); renderCupBox(); storyResult(); rivalQuote();
  if (!course) games.submit('score', run.score); games.submit('speed', run.top * KMH); games.submit('distance', km * 1000);
  // the modes' own boards (no-ops until the ids in games.js are filled in)
  if (variant === 'daily') games.submit('daily', run.score);
  if (variant === 'bounty') games.submit('bounty', bounty.earned);
  if (variant === 'convoy') games.submit('convoy', run.score);
  if (variant === 'police') games.submit('police', settings.policeTotal || 0);
  if (variant === 'drift' && settings.driftBest) games.submit('drift', settings.driftBest);
  if (variant === 'cannon' && cannon.done) games.submit('cannon', cannon.t * 1000);
  if (variant === 'truck') games.submit('truck', settings.truckJobs || 0);
  go('over');
}
// race results: finishing order, each car and its time or gap to the winner
function renderResults() {
  const ol = $('o-results'); ol.innerHTML = ''; const on = gameMode === 'track' && track.race_; ol.classList.toggle('hidden', !on); if (!on) return;
  const st = track.standings(), t0 = 5.6, win = st[0], lead = win.finishT !== null ? win.finishT - t0 : Math.max(1, track.clock - t0), pace = win.prog / Math.max(1, lead);
  st.forEach((q, k) => {
    const li = document.createElement('li'); if (q.player) li.className = 'me';
    const car = q.player ? veh.spec.name : (CARS.find((c) => c.id === q.kind)?.name || '');
    const time = q.out ? `OUT · L${q.out}` : k === 0 ? (win.finishT !== null ? lapFmt(lead) : '') : q.finishT !== null && win.finishT !== null ? '+' + (q.finishT - win.finishT).toFixed(1) + 's' : '+' + ((win.prog - q.prog) / Math.max(10, pace)).toFixed(1) + 's';
    li.innerHTML = `<em>${k + 1}</em><b></b><small></small><span>${time}</span>`;
    li.querySelector('b').textContent = q.player ? t('YOU') : q.name; li.querySelector('small').textContent = car; ol.appendChild(li);
  });
}
// over screen in the championship or the weekly challenge: the points, the table, a medal
function renderCupBox() {
  const box = $('o-cup'), again = $('o-again'); box.innerHTML = ''; let on = false; again.textContent = t('AGAIN');
  if (gameMode === 'track' && run.kind === 'cup' && settings.cup) {
    const cup = settings.cup, tab = cupTable(cup), r = run.cupRes; on = true;
    let head = r ? `${t('Round')} ${r.round + 1}/${cup.order.length} · +${r.pts} ${t('pts')}` : `${t('Round')} ${cup.round + 1}/${cup.order.length} · ${t('not finished: run it again')}`;
    if (r && r.place) head = `<div class="trophy">${r.place === 1 ? '🏆' : MEDALS[4 - r.place] || '🏁'}</div>${t(r.place === 1 ? 'CHAMPION!' : 'Season over')} · P${r.place} · +${euro(r.prize)}`;
    box.innerHTML = `<div>${head}</div><ol>${tab.map((q) => `<li class="${q.name === 'YOU' ? 'me' : ''}">${q.name === 'YOU' ? t('YOU') : q.name}<span>${q.pts}</span></li>`).join('')}</ol>`;
    again.textContent = t(cup.done ? 'NEW SEASON' : r ? 'NEXT ROUND' : 'RETRY');
  } else if (gameMode === 'track' && run.kind === 'week' && settings.weekly) {
    const w = settings.weekly; on = true;
    box.innerHTML = `<div>${t('WEEKLY')} · ${t('best')} ${w.best ? lapFmt(w.best) : '–'} ${MEDALS[w.medal || 0]}${run.weekRes ? ' · +' + euro(run.weekRes.pay) : ''}</div><div class="muted">${[1, 2, 3].map((m) => MEDALS[m] + ' ' + lapFmt(w.targets[m - 1])).join(' · ')}</div>`;
  }
  box.classList.toggle('hidden', !on);
}
// the time-attack stage: the same 4 km for everyone this week (or the stage of a ghost code)
const STAGE_M = 4000;
function dweekSeed() { const c = run.challenge?.track?.startsWith('dstage:') ? run.challenge : challenge?.track?.startsWith('dstage:') ? challenge : null; return c ? +c.track.slice(7) : 8000 + Math.floor(Date.now() / 6048e5); }
const DSTAGE_M = 3000, HILL_M = 3000;
function hillSeed() { const c = run.challenge?.track?.startsWith('hill:') ? run.challenge : challenge?.track?.startsWith('hill:') ? challenge : null; return c ? +c.track.slice(5) : 5300 + Math.floor(Date.now() / 6048e5); }
// rally pace notes: the next bend from the road's curvature, graded 6 (fast) to 1 and hairpin
const pace = { last: '', t: 0, note: null };
function paceNote(c) {
  const P = c.path, here = c.loc.along; let a = -1;
  for (let d = here + 25; d < here + 190; d += 4) { if (Math.abs(P.K[c._idx(d)]) > 1 / 260) { a = d; break; } }
  if (a < 0) return null;
  let kmax = 0, e = a, k1 = 0, k2 = 0, n1 = 0, n2 = 0; for (let d = a; d < a + 260; d += 4) { const k = Math.abs(P.K[c._idx(d)]); if (k < 1 / 320) break; kmax = Math.max(kmax, k); e = d; }
  for (let d = a; d <= e; d += 4) { const k = Math.abs(P.K[c._idx(d)]); if (d < (a + e) / 2) { k1 += k; n1++; } else { k2 += k; n2++; } }
  const i0 = c._idx(a), i1 = c._idx(e), dh = ((P.heading(i1) - P.heading(i0) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, R = 1 / Math.max(kmax, 1e-4);
  const grade = R < 22 ? 'HAIRPIN' : R < 38 ? '1' : R < 60 ? '2' : R < 95 ? '3' : R < 150 ? '4' : R < 250 ? '5' : '6';
  const extra = [e - a > 90 ? 'LONG' : '', n2 && n1 && k2 / n2 > (k1 / n1) * 1.35 ? 'TIGHTENS' : n2 && n1 && k1 / n1 > (k2 / n2) * 1.35 ? 'OPENS' : ''].filter(Boolean);
  return { text: `${dh > 0 ? 'RIGHT' : 'LEFT'} ${grade}${extra.length ? ' · ' + extra.join(' · ') : ''}`, dist: Math.round(a - here), at: Math.round(a) };
}
function sayNote(n) {
  if (settings.voice === '0' || !window.speechSynthesis) return;
  try { const u = new SpeechSynthesisUtterance(n.text.toLowerCase().replace(/ · /g, ', ').replace('hairpin', 'hair pin')); u.rate = 1.25; u.lang = 'en-GB'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { /* no voice */ }
}
function stageSeed() { return run.challenge?.track?.startsWith('stage:') ? +run.challenge.track.slice(6) : (challenge?.track?.startsWith('stage:') ? +challenge.track.slice(6) : 7000 + Math.floor(Date.now() / 6048e5)); }
const timeFmt = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(1).padStart(4, '0')}`; };
// street racing: the stake is paid at the start and comes back with the winnings; wins earn street rep,
// and from KNOWN on a pink slip can be raced: the winner keeps the loser's car
const STREET = new Set(['sprint', 'battle', 'drag']);
const streetLevel = () => repLevel(settings.rep || 0);
function streetStart() {
  const lvl = streetLevel(), pink = variant === 'sprint' && driftKind === 'pink' && !!settings.pinkOffer && priceOf(veh.spec.id) > 0 && career.owns(veh.spec.id) && !veh.spec.loaner;
  if (driftKind === 'pink' && !pink) driftKind = '';   // the slip was settled: a rematch is a plain sprint
  let stake = pink || run.story ? 0 : STAKES[settings.stake || 0] || 0; const first = firstStreet; firstStreet = false; if (first) stake = FIRST_STAKE;
  if (stake && !career.spend(stake)) { setTimeout(() => toast('NOT ENOUGH MONEY', `${t('stake')} ${euro(stake)} · ${t('racing for rep only')}`, 'bad'), 1800); stake = 0; }
  run.stake = stake; run.street = { lvl, pink, rep: 0, paid: false, first: first && stake > 0 }; if (run.street.first) { settings.firstOwed = stake; save(); }
  const rivals = lineUp(variant === 'sprint' && !pink ? 3 : 1, Math.min(REP_LEVELS.length - 1, lvl + (pink ? 1 : 0)), veh.spec.ps);
  const sr = run.story?.rival; if (sr) Object.assign(rivals[0], { name: sr.name || rivals[0].name, crew: sr.crew || rivals[0].crew, car: sr.car || rivals[0].car, skill: sr.boss ? Math.min(1, rivals[0].skill + 0.05) : rivals[0].skill });
  if (sr) rivals.forEach((r) => { r.crew = sr.crew || r.crew; });
  if (pink) Object.assign(rivals[0], { car: settings.pinkOffer?.car || 'gtb', name: settings.pinkOffer?.name || rivals[0].name, crew: settings.pinkOffer?.crew || rivals[0].crew, skill: Math.min(1, rivals[0].skill + 0.04) });
  return rivals;
}
function streetResult(m) {
  const S = run.street; if (!S || S.paid) return; S.paid = true;
  const stake = run.stake || 0, field = variant === 'sprint' && !S.pink ? 4 : 2;
  let money = 0, rep = 0;
  if (m.win) { money = stake * field; rep = (variant === 'sprint' ? 3 : 2) + (stake >= 2000 ? 1 : 0) + (stake >= 5000 ? 1 : 0) + (S.pink ? 4 : 0); }
  else if (m.pos === 2 && field > 2) { money = stake; rep = 1; }   // second in a sprint: the stake back
  if (money) { career.earn(money); setTimeout(() => toast('WINNINGS', '+' + euro(money), 'good'), 900); }
  if (S.first) { settings.firstOwed = 0; settings.guide = 'done'; if (!money && stake) { career.earn(stake); setTimeout(() => toast('STAKE REFUNDED', `${t('Your first street race is on us')} · +${euro(stake)}`, 'good'), 900); } }
  const l0 = repLevel(settings.rep || 0); settings.rep = (settings.rep || 0) + rep; S.rep = rep; const l1 = repLevel(settings.rep);
  if (rep) setTimeout(() => toast(`+${rep} ${t('REP')}`, t(REP_LEVELS[l1].name), 'good'), 1500);
  if (l1 > l0) setTimeout(() => toast('STREET REP UP!', `${t(REP_LEVELS[l1].name)}${l1 === PINK_LEVEL ? ' · ' + t('pink slips are open') : ''}`, 'good'), 2300);
  settings.streetWins = (settings.streetWins || 0) + (m.win ? 1 : 0);
  // the crew league and the police heat
  leagueCheck(); settings.league.pts += racePoints(variant, m.win, S.pink, stake);
  const hot = heatNow(settings.heat); settings.heat = heatAdd(settings.heat, m.win ? (S.pink ? 1.5 : 1) : 0.3);
  if (m.win && hot >= 3) { settings.rep += 1; S.rep = (S.rep || 0) + 1; setTimeout(() => toast(t('WON WHILE HOT'), '+1 ' + t('REP'), 'good'), 3800); }
  if (variant === 'drag' && drag.et && !m.red && (!settings.dragBest || drag.et < settings.dragBest)) settings.dragBest = drag.et;
  if (S.pink) {
    const theirs = run.rivals[0].car, mine = veh.spec.id;
    if (m.win) { if (!settings.owned.includes(theirs)) settings.owned.push(theirs); setTimeout(() => toast('NEW CAR', `${CARS.find((c) => c.id === theirs)?.name} · in your garage`, 'good'), 3000); }
    else if (priceOf(mine) > 0) { settings.owned = settings.owned.filter((id) => id !== mine); const i = CARS.findIndex((c) => career.owns(c.id)); settings.lastCar = Math.max(0, i); setTimeout(() => toast('CAR LOST', `${veh.spec.name} · ${run.rivals[0].name} drives it home`, 'bad'), 3000); }
    settings.pinkOffer = null;
  }
  save();
}
// a mode reached its end (München, the delivery, or a missed exit)
function modeFinish(m) {
  if (run.doneT || run.wreckT > 0) return;
  if (variant === 'cannon') { const tm = cannon.t, bonus = 10000 + Math.max(0, Math.round((1200 - tm) * 25)); run.score += bonus;
    if (!settings.cannonBest || tm < settings.cannonBest) { settings.cannonBest = tm; save(); toast('NEUER REKORD', timeFmt(tm), 'good'); } run.end = `MÜNCHEN · ${timeFmt(tm)}`; }
  else if (variant === 'bounty' || variant === 'convoy') run.end = m.title;
  else if (STREET.has(variant)) { run.end = m.title; run.pos = m.pos ?? (m.win ? 1 : 2); streetResult(m); raceFinish(m); }
  else if (variant === 'truck') { run.end = m.fail ? 'AUSFAHRT VERPASST' : m.title; settings.truckJobs = (settings.truckJobs || 0) + haul.drops; save(); }
  run.doneT = 0.001;
}
function endRun(reason) { if (run.wreckT > 0) return; run.end = reason; run.wreckT = 0.001; }

/* ------------------------------ physics ------------------------------ */
// tyres (settings): winter tyres keep far more grip on snow and a little more in the wet, but give up a
// little on a dry road; snow chains (on snow only) bite almost like a dry road, limited to 50 km/h
const chainsOn = () => settings.chains === '1' && sky.snowCover > 0.25;
function grip() {
  const winter = settings.tyres === 'winter', snowK = chainsOn() ? 0.12 : winter ? 0.3 : 0.62;
  let g = 1 - (winter ? 0.11 : 0.14) * sky.wet - 0.03 * sky.cur.storm - snowK * sky.snowCover;
  if (winter && sky.snowCover < 0.1 && sky.wet < 0.2) g *= 0.96;
  if (!veh.spec.loaner) g *= 1 - 0.15 * (settings.wear?.[veh.spec.id] || 0);   // worn tyres
  if (sky.cur.rain > 0.3) g *= 1 - 0.06 * clamp((veh.speed - 38) / 40, 0, 1) * sky.cur.rain;   // aquaplaning
  return Math.max(0.3, g);
}
// Autobahn mode: a calmer car on the Autobahn itself (less of the extra cornering grip, a slower rack); the
// circuits, the Landstraße and the country roads off the Autobahn keep the quick steering
const env = { mu: null, base: 1, assist: true, canRoll: true, cgMix: 0.3, steerScale: 0.8 };
const PAINT = () => carMesh.userData.paint.color.getHex();
const ads = new Ads();
const adOn = () => audio.setHidden(true), adOff = () => audio.setHidden(document.hidden);

function physics(dt, driving) {
  if (course) return coursePhysics(dt, driving);
  const n = 4, h = dt / n, base = grip();
  env.base = base; env.mu = (x, s) => base * world.surface(x, s);
  env.land = !world.land.onAutobahn(veh.x, veh.s);
  env.drag = (x, s) => (x > 8.9 ? world.land.drag(x, s) : 0);   // grass, mud and rough ground slow you down   // country-road steering, and no pull back to the Autobahn's heading
  // slipstream (Windschatten): right behind a car at speed there is less air to push, up to half the drag
  let draft = 0;
  if (!env.land && veh.vs * KMH > 100 && !veh.wrecked) for (const c of traffic.cars) {
    if (c.crashed || c.vs * KMH < 60 || Math.abs(c.x - veh.x) > 1.4) continue;
    const d = (c.s - veh.s - (c.L + veh.L) / 2) / PACE;
    if (d > 0.5 && d < 30) draft = Math.max(draft, (1 - d / 30) * clamp((veh.vs * KMH - 100) / 60, 0, 1) * (c.kind === 'truck' || c.kind === 'kasten' || c.kind === 'koffer' || c.kind === 'van' || c.kind === 'bus' ? 1.25 : 1));
  }
  run.draft = (run.draft || 0) + (Math.min(1, draft) - (run.draft || 0)) * Math.min(1, dt * 4); env.dragMul = 1 - 0.5 * run.draft;
  let inp = driving && !veh.wrecked ? input : { throttle: 0, brake: veh.wrecked ? 0.6 : 0, steer: 0, noRev: true };
  if ((variant === 'cannon' && cannon.fuel <= 0) || (fuelOn() && run.fuel <= 0)) inp = { ...inp, throttle: 0 };   // out of fuel: the engine is dead
  inp = chainLimit(inp, dt);
  if (variant === 'drag' && drag.hold && driving) inp = { throttle: 0, brake: 1, steer: 0, noRev: true };   // on the line until green
  for (let k = 0; k < n; k++) {
    veh.step(h, inp, env);
    // guardrails and closures
    const hw = walls(veh, (s) => world.bounds(s, veh.x), 0.2, 0.35);
    if (hw && hw.j > 0) {
      const dv = hw.j / veh.m;
      if (dv > 0.6) { hurt(dv, 'wall'); dentAt(hw.p[0], hw.p[1], dv); }
      veh.scrape = Math.min(1, veh.speed / 25);
      if (Math.random() < 0.5) fx.spark(hw.p[0], 0.35, hw.p[1], veh.vx, veh.vs, 2);
      if (dv > 4) { audio.crash(clamp(dv / 15, 0.2, 1)); haptic(Math.round(20 + dv * 6)); fx.debris(hw.p[0], 0.5, hw.p[1], veh.vx, veh.vs, 4, PAINT()); shake = Math.max(shake, clamp(dv / 25, 0.1, 0.5)); }
      if (dv > 4 && veh.sideways > 0.55 && Math.abs(veh.w) > 11 && Math.random() < 0.22) veh.startRoll(Math.sign(hw.n[0]), Math.abs(veh.w));
    }
    // traffic
    for (const c of traffic.cars) {
      if (Math.abs(c.s - veh.s) > 14 || Math.abs(c.x - veh.x) > 5) continue;
      const hit = sat(veh, c); if (!hit) continue;
      const pre = { v: veh.speed, closing: Math.hypot(veh.vs - c.vs, veh.vx - (c.vx || 0)) };   // before the impulse changes them
      const j = resolve(veh, c, hit, 0.12, 0.35);
      if (j > 0) carHit(c, j, hit, pre);
    }
    for (const o of world.obstacles) {
      if (Math.abs(o.s - veh.s) > 14 || Math.abs(o.x - veh.x) > 10) continue;
      const hit = sat(veh, o); if (!hit) continue;
      const j = resolve(veh, o, hit, 0.1, 0.4);
      if (j > 0) { const dv = j / veh.m; hurt(dv, 'obstacle'); dentAt(hit.p[0], hit.p[1], dv); if (dv > 2) { audio.crash(clamp(dv / 15, 0.3, 1)); fx.debris(hit.p[0], 0.6, hit.p[1], veh.vx, veh.vs, 6, PAINT()); shake = Math.max(shake, 0.3); } }
    }
  }
  // rollover events
  for (const e of veh.events) {
    if (e.type === 'tip') { audio.crash(0.3); shake = Math.max(shake, 0.25); haptic(60); }
    if (e.type === 'land') { audio.impact(e.strength); hurt(2.5 + e.strength * 3, 'land'); shake = Math.max(shake, 0.35); haptic(80); toast('GLÜCK GEHABT', 'Back on four wheels', 'good'); }
    if (e.type === 'roll') { roofDent(1); endRun('ÜBERSCHLAG'); toast('ÜBERSCHLAG!', '', 'bad'); audio.crash(1); audio.glass(); shake = 0.6; }
    if (e.type === 'impact' && e.strength > 0.3) roofDent(Math.min(1, e.strength));
    if (e.type === 'impact') { audio.impact(e.strength); haptic(Math.round(30 + e.strength * 80)); fx.debris(veh.x, 0.4, veh.s, veh.vx, veh.vs, 3 + (e.strength * 8 | 0), PAINT()); fx.puff(veh.x, 0.3, veh.s, veh.vx, veh.vs, 3, false, 2); shake = Math.max(shake, e.strength * 0.5); if (e.strength > 0.5) audio.glass(); }
  }
  veh.events.length = 0; flushDents(dt);
}
const cenv = { mu: null, base: 1, assist: true, canRoll: true, land: true, drag: null, grade: null };
// snow chains: no throttle above 50 km/h; say so once when they go on.
// wear: the tyres wear with distance and much faster when sliding or spinning (kept per car until a service in
// the garage; loaners do not wear); the engine heats up when held near the redline and loses power when it overheats
function chainLimit(inp, dt = 0) {
  const on = chainsOn(); if (on !== !!run.chains) { run.chains = on; if (mode === 'play') toast(on ? 'SNOW CHAINS ON' : 'SNOW CHAINS OFF', on ? 'Max 50 km/h' : 'The road is clear', ''); }
  if (mode === 'play' && dt > 0 && !veh.wrecked) {
    const id = veh.spec.id, w = settings.wear || (settings.wear = {});
    if (!veh.spec.loaner) { const k = veh.speed / 120000 + 0.006 * veh.skid + 0.004 * (veh.wheelspin || 0); w[id] = Math.min(1, (w[id] || 0) + k * dt); if (w[id] > 0.8 && !run.tyreWarn) { run.tyreWarn = true; toast('TYRES WORN', 'Less grip · service them in the garage', 'bad'); } }
    const rn = veh.rpm / veh.spec.redline, target = 90 + 36 * clamp((rn - 0.82) / 0.16, 0, 1) * inp.throttle;
    run.temp = run.temp || 90; run.temp += (target - run.temp) * (target > run.temp ? 0.035 : 0.09) * dt * 1.0;
    if (run.temp > 118 && !run.hot) { run.hot = true; toast('ENGINE OVERHEATING', 'Ease off · power reduced until it cools', 'bad'); haptic([60, 40, 60]); }
    else if (run.hot && run.temp < 104) { run.hot = false; toast('ENGINE COOL', 'Full power again', 'good'); }
  }
  if (run.hot) inp = { ...inp, throttle: inp.throttle * 0.6 };
  return on && veh.speed * KMH > 50 ? { ...inp, throttle: 0 } : inp;
}
// the garage's drift setup on top of the drift model
let _dfKey = '', _df = null;
function driftFeel() {
  const T = settings.driftTune || {}, key = `${T.lock || 0}${T.hb || 0}${T.rear || 0}`; if (key === _dfKey && _df) return _df;
  const L = T.lock || 0, H = T.hb || 0, Rr = T.rear || 0, D = DRIFT_FEEL;
  _dfKey = key; return (_df = { ...D, lock: D.lock * (1 + 0.16 * L), flick: D.flick * (1 + 0.15 * L), hbLoss: D.hbLoss * (1 + 0.3 * H), hbDrag: D.hbDrag * (1 + 0.25 * H), grip: D.grip * (1 - 0.07 * Rr), front: D.front * (1 + 0.075 * Rr), spinAt: D.spinAt * (1 + 0.04 * Rr) });
}
// how high the car is above the ground on hills, kerbs and roundabouts: when the ground falls away faster than the car can drop, it flies
const hop = { z: 0, v: 0, g: 0, t: 0, x: 0, s: 0, on: false, side: 0, rough: 0, best: 0 };
function hopReset(c) { Object.assign(hop, { z: 0, v: 0, t: 0, x: veh.x, s: veh.s, on: true, side: 0, rough: 0 }); hop.g = c.hill(veh.x, veh.s); }
function hopStep(h, c) {
  const d = Math.hypot(veh.x - hop.x, veh.s - hop.s); if (!hop.on || d > 6 || veh.rolling) return hopReset(c); hop.x = veh.x; hop.s = veh.s;
  // the ground under the car, evened out over its wheelbase
  // (on bridges and the Autobahn over a longer stretch: they are built with rounded tops)
  const w = c.swell ? c.swell() : 0; hop.w = (hop.w ?? w) + (w - (hop.w ?? w)) * Math.min(1, h * 3); const q = Math.max(veh.L * 0.3, hop.w), sn = Math.sin(veh.psi) * q, cs = Math.cos(veh.psi) * q; let g = (c.hill(veh.x + sn, veh.s + cs) + c.hill(veh.x - sn, veh.s - cs)) / 2; if (q > 3) g = g * 0.4 + (c.hill(veh.x, veh.s) + c.hill(veh.x + sn / 2, veh.s + cs / 2) + c.hill(veh.x - sn / 2, veh.s - cs / 2)) * 0.2;
  const up = g - hop.g; hop.g = g;
  if (Math.abs(up) > 0.45) { hop.z = 0; hop.v = 0; hop.t = 0; return; }   // onto or off a bridge: no real step
  if (hop.z <= 0) {   // on its wheels: the springs follow the ground until it drops away too fast
    const rate = up / h, free = hop.v - 7.5 * h; if (free - rate > 0.32 && veh.speed > 7) { hop.v = Math.min(free, 3); hop.z = Math.max(0.001, (hop.v - rate) * h); hop.t = 0; } else hop.v += (rate - hop.v) * Math.min(1, h * 15);
  } else {
    hop.v -= 7.5 * h; hop.z += hop.v * h - up; hop.t += h; if (hop.z > hop.best) hop.best = hop.z;
    if (hop.z <= 0) { const hit = up / h - hop.v; hop.z = 0; if (hop.t > 0.14) { view.dive = Math.max(view.dive || 0, clamp(hit * 0.03, 0.03, 0.16)); audio.impact(clamp(hit / 9, 0.12, 0.8)); haptic(Math.round(20 + hit * 9)); shake = Math.max(shake, clamp(hit / 18, 0.06, 0.4)); veh.vx *= 0.985; veh.vs *= 0.985; for (const q of [-1, 1]) fx.puff(veh.x + Math.cos(veh.psi) * q * 0.7, 0.2, veh.s, veh.vx * 0.3, veh.vs * 0.3, 2, false, 0.8); if (hit > 7) hurt((hit - 6) * 1.4, 'land'); } hop.v = clamp(up / h, -3, 3); }
  }
}
// two wheels up a kerb: a knock through the car, and rough going as long as it stays there
function kerbs(dt, c) {
  const sn = Math.sin(veh.psi), cs = Math.cos(veh.psi), a = veh.L * 0.33, w = veh.W * 0.44; let side = 0, soft = 0; for (const [f, r] of [[a, w], [a, -w], [-a, w], [-a, -w]]) { const k = c.surf(veh.x + sn * f + cs * r, veh.s + cs * f - sn * r); if (k) side++; if (k === 2) soft++; }
  const v = veh.speed; if (side !== hop.side && v > 1.5 && hop.z <= 0) { const n = Math.abs(side - hop.side), up = side > hop.side, q = clamp(v / 22, 0.1, 1); audio.thud(); if (up && v > 9) audio.impact(q * 0.35); haptic(Math.round(14 + q * 40)); shake = Math.max(shake, q * (up ? 0.22 : 0.12)); const keep = 1 - (up ? 0.028 : 0.01) * n * q; veh.vx *= keep; veh.vs *= keep; veh.r += (Math.random() - 0.5) * q * (up ? 0.34 : 0.14); if (up && v > 25) hurt(0.35 + (v - 25) * 0.03, 'kerb'); }
  hop.side = side; hop.rough = (hop.z > 0 ? 0 : side / 4 * 0.35 + soft / 4 * 0.65); if (hop.rough && v > 4) shake = Math.max(shake, hop.rough * clamp(v / 26, 0, 1) * 0.16);
}
function coursePhysics(dt, driving) {
  const n = 4, h = dt / n, base = grip(), c = course;
  veh.driftFeel = variant === 'drift' ? driftFeel() : null;
  cenv.assist = variant !== 'drift'; cenv.canRoll = variant !== 'drift'; cenv.drift = variant === 'drift' ? 1 : 0;   // drift mode: stability control off, and a big slide does not trip the car over
  cenv.base = base; const fly = !!c.feel; cenv.mu = (x, s) => base * (fly && hop.z > 0.02 ? 0.03 : c.grip(x, s)); cenv.drag = (x, s) => (fly && hop.z > 0.02 ? 0 : c.drag(x, s));
  cenv.grade = (x, s, psi) => { if (fly && hop.z > 0.02) return 0; const d = 2.5, a = c.heightAt(x + Math.sin(psi) * d, s + Math.cos(psi) * d), b = c.heightAt(x - Math.sin(psi) * d, s - Math.cos(psi) * d); return (a - b) / (2 * d); };
  const held = (gameMode === 'track' && !track.lightsOut) || (variant === 'sprint' && sprint.count > 0);     // on the grid until the lights go out
  const inp = chainLimit(driving && !veh.wrecked && !held && !(fuelOn() && run.fuel <= 0) ? input : !held && driving && !veh.wrecked ? { ...input, throttle: 0 } : held ? { throttle: 0, brake: 1, steer: 0, noRev: true } : { throttle: 0, brake: veh.wrecked ? 0.6 : 0, steer: 0, noRev: true }, dt);
  for (let k = 0; k < n; k++) {
    veh.step(h, inp, cenv); if (fly) hopStep(h, c);
    const hw = c.walls(veh);
    if (hw && hw.j > 0) {
      const dv = hw.j / veh.m;
      if (hw.soft) { if (dv > 1.5) { hurt(clamp(dv * 0.22, 0.4, 1.2), 'tree'); dentAt(hw.p[0], hw.p[1], dv * 0.5); } }   // rolled into a tree: a scratch
      else if (dv > 0.6) { hurt(dv * (gameMode === 'track' ? 0.75 : 1), 'wall'); dentAt(hw.p[0], hw.p[1], dv); }
      veh.scrape = Math.min(1, veh.speed / 25);
      if (Math.random() < 0.5) fx.spark(hw.p[0], 0.35, hw.p[1], veh.vx, veh.vs, 2);
      if (dv > 4) { audio.crash(clamp(dv / 15, 0.2, 1)); haptic(Math.round(20 + dv * 6)); fx.debris(hw.p[0], 0.5, hw.p[1], veh.vx, veh.vs, 4, PAINT()); shake = Math.max(shake, clamp(dv / 25, 0.1, 0.5)); }
    }
    if (k === n - 1 && c.knock) for (const f of c.knock.update(dt, veh)) {   // lamp posts and signs fall without a scratch; a tree costs some speed and a dent
      const tree = f.kind === 'tree', big = tree || f.kind === 'lamp' || f.kind === 'signal' || f.kind === 'board', keep = tree ? 0.8 : big ? 0.95 : 0.985; veh.vx *= keep; veh.vs *= keep;
      if (tree) { const dv = clamp(f.v * 0.11, 0.9, 4); hurt(dv, 'tree'); dentAt(f.x, f.s, dv); audio.impact(clamp(f.v / 30, 0.4, 1)); shake = Math.max(shake, 0.3); for (let i = 0; i < 3; i++) fx.puff(f.x, 1 + i * 1.6, f.s, veh.vx * 0.2, veh.vs * 0.2, 2, false, 1.6); fx.debris(f.x, 1.2, f.s, veh.vx * 0.5, veh.vs * 0.5, 6, 0x4f6b2a); }
      else { audio.impact(big ? 0.35 : 0.15); fx.spark(f.x, 0.4, f.s, veh.vx, veh.vs, big ? 6 : 2); shake = Math.max(shake, big ? 0.16 : 0.06); } haptic(big ? 45 : 18);
    }
    c.collide(veh, (o, j, pre) => {
      const dv = j / veh.m; dentAt((veh.x + o.x) / 2, (veh.s + o.s) / 2, dv); if (gameMode === 'track') { if (dv > 1.5) hurt(dv * 0.5, 'car', pre * KMH < 120 ? 60 : 100); } else hurt(dv, 'car', pre * KMH < 150 ? 88 : 100);
      const strength = clamp(dv / 12, 0.15, 1);
      if (performance.now() - run.lastHit > 180) { audio.crash(strength); if (strength > 0.4) audio.glass(); run.lastHit = performance.now(); haptic(Math.round(25 + strength * 90)); }
      fx.debris(veh.x, 0.6, veh.s, veh.vx, veh.vs, 2 + (strength * 8 | 0), PAINT()); shake = Math.max(shake, strength * 0.4); run.combo = 0;
    });
  }
  for (const e of veh.events) {
    if (e.type === 'land') { audio.impact(e.strength); hurt(2.5 + e.strength * 3, 'land'); shake = Math.max(shake, 0.35); haptic(80); }
    if (e.type === 'roll') { roofDent(1); endRun('ÜBERSCHLAG'); audio.crash(1); audio.glass(); shake = 0.6; }
    if (e.type === 'impact' && e.strength > 0.3) roofDent(Math.min(1, e.strength));
    if (e.type === 'impact') { audio.impact(e.strength); haptic(Math.round(30 + e.strength * 80)); shake = Math.max(shake, e.strength * 0.5); }
  }
  veh.events.length = 0; flushDents(dt); if (fly) kerbs(dt, c);
}
// dents where the car was hit: the contact point in car space, pushed in along the face it hit.
// the strongest hit of each frame is kept and applied once (a scrape along a rail does not stack up dents)
let dentQ = null, dentCool = 0;
function dentAt(px, ps, dv, py = 0.5) {
  if (dv < 1.2 || !carMesh?.userData?.dent) return;
  const D = carMesh.userData.dent, dx = px - veh.x, ds = ps - veh.s, c = Math.cos(veh.psi), sn = Math.sin(veh.psi);
  const fwd = ds * c + dx * sn, right = dx * c - ds * sn;
  const x = clamp(right, -D.W / 2, D.W / 2), z = clamp(-fwd, -D.L / 2, D.L / 2);
  const fz = Math.abs(z) / (D.L / 2), fx_ = Math.abs(x) / (D.W / 2), end = fz > 0.86 ? 1 : 0, side = fx_ > 0.8 ? 1 : 0;
  let nx = -Math.sign(x) * (side || !end ? 1 : 0.5), nz = -Math.sign(z) * (end ? 1 : 0);
  if (!end && !side) nx = -Math.sign(x || 1);
  const m = Math.hypot(nx, nz) || 1, s = clamp((dv - 1) / 10, 0.05, 1);
  if (!dentQ || s > dentQ.s) dentQ = { p: { x, y: Math.min(py, D.H * 0.8), z }, n: { x: nx / m, y: 0, z: nz / m }, s };
}
function roofDent(s) { const D = carMesh?.userData?.dent; if (D) dentQ = { p: { x: (Math.random() - 0.5) * D.W * 0.4, y: D.H, z: (Math.random() - 0.5) * D.L * 0.3 }, n: { x: 0, y: -1, z: 0 }, s }; }
function flushDents(dt) {
  dentCool -= dt; if (!dentQ) return;
  if (dentCool <= 0 || dentQ.s > 0.5) { dentCar(carMesh, dentQ.p, dentQ.n, dentQ.s); dentCool = 0.3; save(); }
  dentQ = null;
  // a pushed-in front corner knocks the tracking out: the car pulls to that side
  const P = carMesh.userData.dent.U.uDent.value, N = carMesh.userData.dent.U.uDDir.value; let pull = 0;
  for (let i = 0; i < P.length; i++) if (P[i].w > 0.3 && P[i].z < -carMesh.userData.dent.L * 0.3) pull += Math.sign(P[i].x) * (P[i].w - 0.3) * Math.abs(N[i].z > 0 ? 1 : 0.6);
  veh.pull = clamp(pull * 0.05, -0.08, 0.08);
}
let runDents = [];
function loadDents(fresh) { if (!carMesh?.userData?.dent) return; setDents(carMesh, fresh ? runDents : []); veh.pull = 0; }
// nitrous (a garage option): a bottle per run, held down for a big shove; near misses and time top it up
const nosHave = () => !veh.spec.loaner && !veh.spec.special && career.styleOf(veh.spec.id).nos === 1;
function nosUpdate(dt) {
  const have = mode === 'play' && nosHave(), held = (variant === 'drag' && drag.hold) || (variant === 'sprint' && sprint.count > 0);
  const on = have && input.nos && run.nos > 0.01 && input.throttle > 0.5 && !veh.wrecked && !held && run.wreckT <= 0;
  veh.nos = on ? 0.55 : 0;
  if (have) run.nos = on ? Math.max(0, run.nos - dt / 5.5) : Math.min(1, (run.nos ?? 1) + dt * 0.012);
  if (on && !run.nosOn) { audio._burst({ dur: 0.6, type: 'bandpass', f0: 2400, f1: 500, q: 0.6, gain: 0.35 }); haptic(25); shake = Math.max(shake, 0.18); }
  if (on) shake = Math.max(shake, 0.06);   // a steady rumble while it burns
  run.nosOn = on;
  if (on && carMesh && Math.random() < dt * 40) { const n = veh.spec.body.exhaust === 'quad' ? [-0.55, 0.55] : [-0.12, 0.12];
    carMesh.localToWorld(_v.set(n[(Math.random() * n.length) | 0], veh.spec.body.c + 0.1, veh.L / 2 + 0.08)); fx.nos(_v.x, _v.y - carH, -_v.z + world.s, veh.vx, veh.vs); }
}
function hurt(dv, what, cap = 100) {
  if (variant === 'drift' && dv > 1) drift.fail();
  if (variant === 'drift') dv *= 0.6;   // sliding means scraping walls now and then: the car takes it better here
  hitch.hit(dv); if (course === hamburg && hamburg) { jobs.hit(dv); phone.hit(dv); }
  if (run.wreckT > 0 && what !== 'car') return;
  if (course === track && track.finished) return;   // past the flag: a bump on the slowing-down lap does not wreck the car
  veh.damage = Math.min(Math.max(veh.damage, cap), veh.damage + (dv * dv * 0.3 + dv * 1.2) * (veh.spec.tough ?? 1));   // the old diesel takes half
  if (veh.damage >= 100 && !veh.wrecked) { veh.wrecked = true; endRun('TOTALSCHADEN'); audio.crash(1); audio.glass(); shake = 0.5; toast('TOTALSCHADEN', '', 'bad'); fx.puff(veh.x, 0.9, veh.s, 0, veh.vs, 8, true, 1.8); }
}
function carHit(c, j, hit, pre) {
  const dv = j / veh.m, dvc = j / c.m; dentAt(hit.p[0], hit.p[1], dv);
  // below 150 km/h, or when both cars were going about the same speed, a car-to-car hit dents and smokes but never writes the car off
  const hostile = c.police && (police.phase === 'chase' || police.phase === 'hunt');
  if (hostile) hurt(dv * (c.kind === 'swat' ? 1.5 : 1.2), 'car', 100);
  else hurt(dv * (c.bounty ? 0.35 : 1), 'car', pre.v * KMH < 150 || pre.closing * KMH < 40 ? 88 : 100);   // bounty targets: the job is ramming them, so the player's car takes it better
  traffic.knock(c, dvc);
  const strength = clamp(Math.max(dv, dvc) / 12, 0.15, 1);
  if (performance.now() - run.lastHit > 180) { audio.crash(strength); if (strength > 0.4) audio.glass(); run.lastHit = performance.now(); haptic(Math.round(25 + strength * 90)); }
  fx.debris(hit.p[0], 0.55, hit.p[1], (veh.vx + c.vx) / 2, (veh.vs + c.vs) / 2, 2 + (strength * 10 | 0), c.mesh.userData.paint ? c.mesh.userData.paint.color.getHex() : PAINT());
  shake = Math.max(shake, strength * 0.6); run.combo = 0;
  if (mode !== 'play' || veh.wrecked) return;
  if (variant === 'bounty') { bounty.hit(c, strength); return; }
  if (c.crew) { convoy.hit(c, strength); return; }
  if (c.street) { battle.hit(c, strength); return; }   // trading paint with the rival is racing   // ramming the target is the job, anyone else costs money
  if (c.rival) { events.hit(c); return; }   // an event car: the event decides what a touch means
  if (variant === 'police') { patrol.hit(c, strength); return; }
  // touching another car and driving on is a crime
  // ramming a patrol car is resistance; being bumped by one is not your fault
  const myFault = c.s > veh.s + 1 || (Math.abs(veh.vx) > 2 && Math.sign(c.x - veh.x) === Math.sign(veh.vx));
  if (c.police) { if (police.active && myFault) police.trigger('WIDERSTAND', 40, 4); }
  else if (!c.touched) { c.touched = true; if (police.trigger('UNFALLFLUCHT', 45, 3)) { toast('UNFALLFLUCHT', 'Polizei alarmiert', 'bad'); haptic([40, 40, 40]); } }
  if (Math.abs(hit.n[0]) > 0.7 && veh.sideways > 0.55 && Math.abs(veh.w) > 12 && Math.random() < 0.12) veh.startRoll(Math.sign(-hit.n[0]) || 1, Math.abs(veh.w));
}
// the direction of the road under the car (0 on the Autobahn)
function roadHeading() { const rd = world.land.onAutobahn(veh.x, veh.s) ? null : world.land.roadAt(veh.x, veh.s); return { rd, h: rd ? Math.atan(rd.slope(veh.s)) : 0 }; }
function recover() {
  if (course) { if (veh.rolling || veh.wrecked || veh.speed > 6) return; course.recover(veh); run.recoverT = 0; view.camYaw = veh.psi; if (gameMode === 'land') run.score = Math.max(0, run.score - 500); toast('ZURÜCK AUF DER SPUR', gameMode === 'land' ? '−500' : '', ''); return; }
  const { rd, h } = roadHeading();
  if (veh.rolling || veh.wrecked || veh.speed > 6 || (Math.abs(veh.psi - h) < 0.5 && veh.speed > 1)) return;
  let x;
  if (rd) { const lo = rd.kind === 'land' ? 2.2 : rd.kind === 'kreis' ? 1.75 : 0, xc = rd.xAt(veh.s); x = rd.kind === 'area' ? clamp(veh.x, xc - rd.hwAt(veh.s) + 2, xc + rd.hwAt(veh.s) - 2) : xc + lo; }
  else x = LANES.reduce((b, l) => (Math.abs(l - veh.x) < Math.abs(b - veh.x) ? l : b), LANES[1]);
  Object.assign(veh, { psi: h, r: 0, vx: Math.sin(h) * 4, vs: Math.cos(h) * 4, x }); run.recoverT = 0; run.score = Math.max(0, run.score - 500); toast('ZURÜCK AUF DER SPUR', '−500', '');
}

/* ------------------------------ career ------------------------------ */
function mission(stat, v, how) {
  for (const q of career.track(stat, v, how)) { toast('MISSION COMPLETE', `${t(q.text, { n: q.target })} · +${euro(q.reward)}`, 'good'); audio.bonus(); }
  if (career.daily().list.every((q) => q.done)) games.unlock('missions');
}
function renderMissions() {
  const ul = $('m-missions'); ul.innerHTML = '';
  for (const q of career.daily().list) { const li = document.createElement('li'); if (q.done) li.className = 'done';
    li.innerHTML = `<small>${q.done ? '✓' : '+' + euro(q.reward)}</small>${t(q.text, { n: q.target })}<i><u style="width:${Math.min(100, q.progress / q.target * 100)}%"></u></i>`; ul.appendChild(li); }
  const L = career.daily().list; $('m-misn').textContent = `${L.filter((q) => q.done).length}/${L.length} ${t('missions')}`;
}

/* ------------------------------ scoring & rules ------------------------------ */
/** the Hamburg police: seen speeding, a red light or a hit and run costs a fine if you stop, and more if you run */
function cityPolice(dt) {
  const K = hamburg.cops, live = run.wreckT <= 0 && !run.doneT && !veh.wrecked; if (!live) { if (K.active) K._end(); return; }
  if (variant === 'truck' && driftKind === 'hot' && !run.alarm && run.time > 35 && !K.active) { run.alarm = true; K.cool = 0; K.trigger('KONTROLLE', 2); toast('KONTROLLE', t('Police check ahead. Stop and they open the trailer.'), 'bad'); }
  const res = K.update(dt, veh, variant === 'police'); for (const m of K.msgs.splice(0)) { toast(m.title, m.sub, m.kind); haptic([40, 40, 40]); } if (!res) return;
  if (res === 'busted' || (res === 'ticket' && variant === 'truck' && driftKind === 'hot')) { const hot = res === 'ticket'; endRun(hot ? 'LADUNG ENTDECKT' : 'FESTGENOMMEN'); toast(hot ? 'LADUNG ENTDECKT' : 'FESTGENOMMEN', hot ? t('They opened the trailer. The job is over.') : 'Aussteigen, Hände aufs Dach.', 'bad'); audio.busted(); haptic([80, 60, 80, 60, 200]); }
  else if (res === 'escaped') { run.escapes++; run.score += 2500; toast('ENTKOMMEN!', 'Polizei abgehängt · +2500', 'good'); audio.bonus(); mission('escapes', 1); games.unlock('firstEscape'); }
  else if (res === 'ticket') { mission('tickets', 1); games.unlock('ticket'); const fine = { RASEREI: 900, UNFALLFLUCHT: 1200, ROTLICHT: 700 }[K.reason] || 600; run.score = Math.max(0, run.score - fine); toast('VERKEHRSKONTROLLE', `Bußgeld −${fine} · Gute Fahrt!`, ''); }
}
// the city answers the horn; what its people, drivers and squares have to say comes back as events (citypulse.js)
let hornAt = 0;
function hornCity() { if (mode !== 'play' || gameMode !== 'city' || !hamburg?.pulse || performance.now() - hornAt < 700) return; hornAt = performance.now(); hamburg.pulse.horn(veh); }
function cityVoice(e) {
  if (e.type === 'say') toast(e.name, e.text, e.good ? 'good' : 'bad');
  else if (e.type === 'tip') toast(e.a, e.b, '');
  else if (e.type === 'goal') toast('GOAL!', e.b, 'good');
  else if (e.type === 'honk') setTimeout(() => { if (audio.ready && mode === 'play') { audio._honk(); if (e.long) setTimeout(() => audio._honk(), 420); } }, (e.delay || 0.15) * 1000);
  else if (e.type === 'gasp') audio.gasp(); else if (e.type === 'crowd') audio.crowd(e.loud); else if (e.type === 'cheer') audio.cheer(e.loud);
  else if (e.type === 'pay') { if (e.n > 0) { career.earn(e.n); toast('A PRESENT', '+' + euro(e.n), 'good'); audio.bonus(); } else { const n = Math.min(career.st.money, -e.n); if (n > 0) { career.spend(n); toast('SORRY ACCEPTED', '−' + euro(n), ''); } } }
}
function courseRules(dt) {
  const c = course; run.time += dt; run.top = Math.max(run.top, veh.speed); run.dist += veh.speed * dt;
  const ev = c.update(dt, veh, input);
  if (gameMode === 'city') for (const e of ev) { if (e.type === 'bell') audio.tramBell?.(); else if (e.type === 'beat') audio.clubBeat?.(e.loud, e.off, e.step); else cityVoice(e); }
  if (gameMode === 'city') for (const e of ev) if (e.type === 'cargo') cargo(e.goods);
  if (gameMode === 'track') {
    for (const e of ev) {
      if (e.type === 'light') { audio.click(); haptic(10); }
      if (e.type === 'go') { toast('GO!', '', 'good'); audio.bonus(); haptic(40); }
      if (e.type === 'lapstart') { toast('LAP 1', 'the clock is running', ''); ghost.lapStart(); }
      if (e.type === 'lapreset') ghost.lapStart();
      if (e.type === 'out') { toast(`${e.name} · OUT`, t('eliminated'), ''); run.score += 300; run.lastPos = 0; run.candPos = 0; }
      if (e.type === 'eliminated') { run.pos = e.pos; run.end = `${t('ELIMINATED')} · P${e.pos}`; run.elimT = 0.001; toast('ELIMINIERT', t('Last at the line'), 'bad'); audio.crash(0.2); }
      if (e.type === 'lap') {
        run.laps++; const best = settings.laps[track.def.id], pb = !best || e.t < best; if (pb) { settings.laps[track.def.id] = e.t; save(); }
        ghost.lapDone(e.t, veh.spec.id); ghost.lapStart();
        if (run.kind === 'week') weeklyLap(e.t);
        if (run.challenge && e.t < run.challenge.time && !run.beat) { run.beat = true; run.score += 3000; setTimeout(() => toast('GHOST GESCHLAGEN!', `${lapFmt(e.t)} vs ${lapFmt(run.challenge.time)} · +3000`, 'good'), 1200); }
        run.score += 1000 + (pb ? 1500 : 0); toast(pb ? 'NEW LAP RECORD' : `LAP ${run.laps}`, lapFmt(e.t) + (best && !pb ? ` · +${(e.t - best).toFixed(3)}` : ''), pb ? 'good' : ''); audio.bonus();
      }
      if (e.type === 'finish') { const pos = e.pos; run.score += [0, 6000, 4000, 2800, 2000, 1500, 1100, 800, 500][pos] || 300; run.end = `P${pos} · ${t('RACE FINISHED')}`; run.pos = pos; run.wreckT = 0.001; run.finishT = 0;
        toast(pos === 1 ? 'SIEG!' : `P${pos}`, t('RACE FINISHED'), pos <= 3 ? 'good' : ''); if (pos === 1) games.unlock?.('raceWin');
        if (run.kind === 'cup' && settings.cup && !settings.cup.done) cupFinish(); }
    }
    ghost.update(dt, veh, (x, s) => course.heightAt(x, s));
    // places gained in a race pay out (once the new place has held for a moment, so side by side does not flicker)
    if (track.race_ && track.lightsOut && !track.finished && run.wreckT <= 0) {
      const pos = track.position(); if (!run.lastPos) run.lastPos = pos;
      if (pos !== run.candPos) { run.candPos = pos; run.candT = 0; } else run.candT += dt;
      if (run.candT > 0.6 && pos !== run.lastPos) {
        if (pos < run.lastPos) { const n = run.lastPos - pos, pts = 400 * n * (pos <= 3 ? 2 : 1); run.score += pts; run.overtakes += n; toast(`P${pos}`, `+${n} ${t(n > 1 ? 'places' : 'place')} · +${pts}`, 'good'); audio.bonus(); haptic(15); }
        else toast(`P${pos}`, t('lost a place'), 'bad');
        run.lastPos = pos;
      }
    }
  } else {
    const lim = c.limit(); run.limit = lim;
    if (variant === 'attack') {   // time attack: a fixed 4 km stage with no traffic, against the best ghost
      if (!run.atk) { run.atk = { t: 0, on: false }; }
      const A = run.atk; if (!A.on && run.wreckT <= 0) { A.on = true; ghost.lapStart(); }
      if (A.on && !run.doneT && run.wreckT <= 0) A.t += dt;
      ghost.update(dt, veh, (x, s) => c.heightAt(x, s));
      const km = Math.min(STAGE_M, c.dist) / 1000, dl = ghost.delta(veh);
      run.event = run.doneT ? null : { title: `TIME ATTACK · ${km.toFixed(1)}/${STAGE_M / 1000} km`, sub: `${timeFmt(A.t)}${dl !== null ? ` · ${dl <= 0 ? '−' : '+'}${Math.abs(dl).toFixed(1)} s ${t('vs ghost')}` : run.stageBest ? ` · ${t('best')} ${timeFmt(run.stageBest)}` : ''}`, bar: km * 1000 / STAGE_M, kind: dl !== null && dl > 0 ? 'warn' : 'escort' };
      if (c.dist >= STAGE_M && !run.doneT && run.wreckT <= 0) {
        const time = A.t, beat = ghost.best && time < ghost.best.time; ghost.lapDone(time, veh.spec.id); run.atkTime = time;
        run.score = Math.max(0, Math.round((300 - time) * 50)); run.end = 'STAGE COMPLETE'; run.doneT = 0.001;
        toast(beat ? t('GHOST BEATEN!') : t('STAGE COMPLETE'), `${timeFmt(time)}${ghost.best && !beat ? ` · ${t('best')} ${timeFmt(ghost.best.time)}` : ''}`, 'good'); audio.bonus();
        if (beat) mission('ghostWins', 1);
        if (!run.challenge && (!settings.stageBest || settings.stageBest.seed !== stageSeed() || time < settings.stageBest.t)) { settings.stageBest = { seed: stageSeed(), t: time }; save(); }
      }
    } else if (variant === 'sprint') {   // a street sprint (or a pink slip) on the Landstraße after dark
      run.event = run.wreckT <= 0 && !run.doneT ? sprint.update(dt, veh) : null;
      for (const m of sprint.msgs.splice(0)) { if (m.title) toast(m.title, m.sub, m.kind); if (m.beep) audio.click();
        if (m.finish) { run.pos = m.pos; run.end = m.title; run.score += m.pts || 0; if (m.win) audio.bonus(); streetResult(m); raceFinish(m); run.doneT = 0.001; } }
    } else if (variant === 'duel') {   // a boss race on the Landstraße: his car is the prize
      run.event = run.wreckT <= 0 && !run.doneT ? duel.update(dt, veh) : null;
      for (const m of duel.msgs.splice(0)) { toast(m.title, m.sub, m.kind); if (m.beep) audio.click();
        if (m.finish) { run.pos = m.win ? 1 : 2; run.end = m.win ? 'DUEL WON' : 'DUEL LOST'; run.doneT = 0.001; if (m.win) { run.score += 6000; audio.bonus();
          const id = duel.boss.car; if (!career.owns(id)) { settings.owned.push(id); save(); setTimeout(() => toast('NEW CAR', `${CARS.find((c) => c.id === id)?.name} · in your garage`, 'good'), 1500); } } } }
    } else if (variant === 'hill') {   // hill climb: this week's mountain stage, against the clock and the ghost, with pace notes
      if (!run.atk) { run.atk = { t: 0, on: false }; }
      const A = run.atk; if (!A.on && run.wreckT <= 0) { A.on = true; ghost.lapStart(); }
      if (A.on && !run.doneT && run.wreckT <= 0) A.t += dt;
      ghost.update(dt, veh, (x, s) => c.heightAt(x, s));
      if ((pace.t -= dt) <= 0) { pace.t = 0.25; pace.note = paceNote(c); if (pace.note && pace.note.at + pace.note.text !== pace.last && pace.note.dist < 150) { pace.last = pace.note.at + pace.note.text; sayNote(pace.note); } }
      const km = Math.min(HILL_M, c.dist) / 1000, dl = ghost.delta(veh), n = pace.note;
      run.event = run.doneT ? null : { title: n ? `${n.text} · ${n.dist} m` : 'STRAIGHT', sub: `${t('HILL CLIMB')} ${km.toFixed(1)}/${HILL_M / 1000} km · ${timeFmt(A.t)}${dl !== null ? ` · ${dl <= 0 ? '−' : '+'}${Math.abs(dl).toFixed(1)} s` : run.stageBest ? ` · ${t('best')} ${timeFmt(run.stageBest)}` : ''}`, bar: km * 1000 / HILL_M, kind: n && /HAIRPIN| 1| 2/.test(n.text) ? 'warn' : 'race' };
      if (c.dist >= HILL_M && !run.doneT && run.wreckT <= 0) {
        const time = A.t, beat = ghost.best && time < ghost.best.time; ghost.lapDone(time, veh.spec.id); run.atkTime = time;
        run.score = Math.max(0, Math.round((260 - time) * 60)); run.end = 'SUMMIT · HILL CLIMB'; run.doneT = 0.001;
        toast(beat ? t('GHOST BEATEN!') : t('AT THE SUMMIT'), `${timeFmt(time)}${ghost.best && !beat ? ` · ${t('best')} ${timeFmt(ghost.best.time)}` : ''}`, 'good'); audio.bonus();
        if (!settings.hillBest || settings.hillBest.seed !== hillSeed() || time < settings.hillBest.t) { settings.hillBest = { seed: hillSeed(), t: time }; save(); }
      }
    } else     if (variant === 'drift') {   // drift mode: only sliding scores
      run.event = run.wreckT <= 0 && !run.doneT ? drift.update(dt, veh, c) : null;
      if (drift.cur > 300 && drift.angle > 26 && (dshot.t -= dt) <= 0 && drift.cur > drift.best * 0.5) { dshot.t = 0.7; dshot.want = true; dshot.pmeta = { deg: drift.angle, kmh: veh.speed * KMH }; }
      if (drift.newBest) { if (dshot.pend) { dshot.best = dshot.pend; dshot.meta = { ...dshot.pendMeta, pts: drift.newBest }; dshot.pend = null; } drift.newBest = 0; }
      if (drift.leadSmoke && Math.random() < dt * 14) { const L = drift.leadSmoke; fx.puff(L.x - Math.sin(L.head) * 2, 0.4, L.s - Math.cos(L.head) * 2, Math.sin(L.head) * L.v * 0.5, Math.cos(L.head) * L.v * 0.5, 2, false, 1.6); }
      if (driftKind === 'week') {   // the weekly stage: 3 km, the best run as a ghost
        if (!run.atk) { run.atk = { on: true }; ghost.lapStart(); } ghost.update(dt, veh, (x, s) => c.heightAt(x, s));
        const km = Math.min(DSTAGE_M, c.dist); if (run.event && !run.doneT) run.event = { ...run.event, sub: `${(km / 1000).toFixed(1)}/3 km · ${run.event.sub}${ghost.best ? ` · ${t('ghost')} ${Math.round(-ghost.best.time).toLocaleString('en')}` : ''}`, bar: km / DSTAGE_M };
        if (c.dist >= DSTAGE_M && !run.doneT && run.wreckT <= 0) { drift.clock = 0; ghost.lapDone(-Math.round(run.score + drift.cur), veh.spec.id); run.end = 'STAGE COMPLETE · DRIFT'; run.doneT = 0.001; }
      }
      for (const m of drift.msgs.splice(0)) { toast(m.title, m.sub, m.kind); if (m.stat) mission(m.stat, 1); if (m.pts) { run.score += m.pts; audio.bonus(); haptic(15); } }
      if (drift.clock <= 0 && !run.doneT && run.wreckT <= 0 && drift.battle) { const v = drift.verdict(); run.end = v.win ? 'BATTLE WON' : 'BATTLE LOST'; run.doneT = 0.001;
        toast(v.win ? `YOU BEAT ${v.rival.name.toUpperCase()}!` : `${v.rival.name.toUpperCase()} WINS`, `${v.me.toLocaleString('en')} – ${v.him.toLocaleString('en')} · run 2: ${v.me2.toLocaleString('en')} vs ${v.him2.toLocaleString('en')}`, v.win ? 'good' : 'bad');
        if (v.win) { run.score += 5000; settings.battleWins = (settings.battleWins || 0) + 1; save(); audio.bonus(); } }
      if (drift.clock <= 0 && !run.doneT && run.wreckT <= 0) { run.end = 'TIME UP · DRIFT'; run.doneT = 0.001; if (run.score > (settings.driftBest || 0)) { settings.driftBest = Math.round(run.score); save(); } }
    } else if (run.wreckT <= 0) run.score += veh.speed * dt * 0.1 * Math.pow(veh.speed * KMH / 100, 2) * (c.biome() === 'mountain' ? 1.5 : 1);
    if (gameMode === 'city') {   // Hamburg: taxi, courier, or just driving and finding the sights
      run.event = run.wreckT <= 0 && !run.doneT ? jobs.update(dt, veh) : null;
      if (variant === 'story' && run.wreckT <= 0 && !run.doneT && missionRun.on) { run.event = missionRun.update(dt, veh, hamburg.cops); if (missionRun.res === 'won') { run.mission = 1; run.score += 5000; run.end = 'MISSION COMPLETE'; run.doneT = 0.001; toast('MISSION COMPLETE', storyStep ? stepName(storyStep) : '', 'good'); audio.bonus(); haptic([20, 30, 60]); } else if (missionRun.res) endRun(missionRun.res === 'late' ? 'TOO LATE' : 'MISSION FAILED'); }
      if (!variant) { const ev = run.wreckT <= 0 && !run.doneT ? phone.update(dt, veh, hamburg.cops) : (phone.reset(hamburg, jobs, false), null); run.event = ev || (jobs.target?.user ? { title: jobs.target.label, sub: `${(jobs.nav.left / 1000).toFixed(1)} km · ${jobs.nav.text()}`, bar: clamp(1 - jobs.nav.left / jobs.len, 0, 1), kind: 'good' } : null); }
      for (const m of jobs.msgs.splice(0)) { toast(m.title, m.sub, m.kind); if (m.found) { settings.sights = m.found; save(); } if (m.stat) mission(m.stat, 1); if (m.drop) { settings.truckJobs = (settings.truckJobs || 0) + 1; save(); } if (m.pts) { run.score += m.pts; audio.bonus(); haptic(15); } if (m.finish) { run.end = m.finish === true ? 'TOUR COMPLETE' : m.finish; run.doneT = 0.001; } }
      cityPolice(dt); if (variant === 'police' && jobs.clock <= 0 && !jobs.sus && !run.doneT && run.wreckT <= 0) { run.end = 'SHIFT COMPLETE!'; run.doneT = 0.001; }
      if (variant === 'taxi' && jobs.clock <= 0 && jobs.state !== 'ride' && !run.doneT && run.wreckT <= 0) { run.end = 'SHIFT OVER · TAXI'; run.doneT = 0.001; }
    } else if (!variant || variant === 'taxi') {   // plain Landstraße: the odd hitchhiker at the roadside (taxi: one fare after another)
      run.event = run.wreckT <= 0 && !run.doneT ? hitch.update(dt, veh) : null; if (!hitch.active) run.event = null;
      for (const m of hitch.msgs.splice(0)) { toast(m.title, m.sub, m.kind); if (m.stat) mission(m.stat, 1); if (m.pts) { run.score += m.pts; run.hitch = (run.hitch || 0) + 1; audio.bonus(); haptic(15); } }
      if (variant === 'taxi' && hitch.clock <= 0 && hitch.state !== 'ride' && !run.doneT && run.wreckT <= 0) { run.end = 'SHIFT OVER · TAXI'; run.doneT = 0.001; }
    }
    for (const e of ev) { if (e.type === 'quarter' && run.time > 4) toast(e.name.toUpperCase(), 'Hamburg', ''); if (e.type === 'village') toast(e.name.toUpperCase(), t('Ortseingang'), ''); if (e.type === 'hairpin' && veh.speed * KMH > 35 && run.wreckT <= 0) { run.score += 250; run.kehren = (run.kehren || 0) + 1; toast('KEHRE', '+250', 'good'); } }
    for (const p of c.passes(veh)) {
      if (run.wreckT > 0 || p.gap < 0.02 || variant === 'drift') continue;
      if (p.oncoming && p.gap < 1.4 && p.closing * KMH > 100) { run.combo = Math.min(9, run.combo + 1); run.comboT = 5; run.near++; mission('near', 1); if (nosHave()) run.nos = Math.min(1, (run.nos ?? 1) + 0.12); const pts = Math.round((150 + p.closing * KMH * 0.6) * run.combo); run.score += pts; toast(`NEAR MISS ×${run.combo}`, `+${pts}`, 'good'); audio.bonus(); haptic(12); }
      else if (!p.oncoming && p.closing > 3) { run.overtakes++; const pts = 120 * Math.max(1, run.combo); run.score += pts; if (p.gap < 1.2) { run.combo = Math.min(9, run.combo + 1); run.comboT = 5; toast(`ÜBERHOLT ×${run.combo}`, `+${pts}`, 'good'); } }
      if (Math.abs(p.closing) > 15) audio.whoosh(0, clamp(p.closing / 60, 0, 1));
    }
  }
  if (run.comboT > 0) { run.comboT -= dt; if (run.comboT <= 0) run.combo = 0; }
  // stuck or pointing the wrong way: offer a recovery
  const off = Math.abs(wrapA(veh.psi - c.roadHeading()));
  if (!veh.wrecked && veh.speed < 3 && (off > 0.8 || Math.abs(c.loc.lat) > 9) && (gameMode !== 'track' || track.lightsOut)) { run.recoverT += dt; if (run.recoverT > 1.2 && !run.hintShown) { run.hintShown = true; toast(touchMode ? 'TAP ↻' : 'DRÜCKE R', 'to get back on track', ''); } }
  else { run.recoverT = 0; if (veh.speed > 10) run.hintShown = false; }
  if (run.doneT > 0) { run.doneT += dt; if (run.doneT > 2.5 && mode === 'play') gameOver(); return; }
  if (run.elimT > 0) { run.elimT += dt; if (run.elimT > 3 && mode === 'play') gameOver(); return; }
  if (run.finishT !== undefined && gameMode === 'track' && track.finished) { run.finishT += dt; if (run.finishT > 3.5 && mode === 'play') gameOver(); return; }
  if (run.wreckT > 0) { run.wreckT += dt; if (run.wreckT > (veh.rolling ? 2 : 2.4) && (veh.settled || !veh.rolling) && veh.speed < 4 && mode === 'play') gameOver(); else if (run.wreckT > 9 && mode === 'play') gameOver(); }
}
function rules(dt) {
  if (course) return courseRules(dt);
  const vk = veh.vs * KMH, limit = world.limitAt(veh.s, veh.x);
  run.time += dt; run.top = Math.max(run.top, veh.speed);
  if (run.wreckT <= 0) run.score += Math.max(0, veh.vs) * dt * 0.1 * Math.pow(Math.max(0, vk) / 100, 2);
  if (run.comboT > 0) { run.comboT -= dt; if (run.comboT <= 0) run.combo = 0; }
  // which road we are on: announce it when it changes (off the Autobahn, onto a Feldweg, back on)
  const rd = world.land.onAutobahn(veh.x, veh.s) ? null : world.land.roadAt(veh.x, veh.s), rk = rd ? rd.kind + rd.id : 'A';
  if (rk !== run.roadKey && run.time > 0.5) {
    const was = run.roadKind; run.roadKey = rk; run.roadKind = rd ? rd.kind : 'A';
    if (!rd) { if (was && was !== 'A') toast('AUTOBAHN', 'Back on the A 9', 'good'); }
    else if (rd.kind === 'ramp') { if (!rd.toAutobahn) mission('exits', 1); const j = world.land.junctions.find((q) => q.exit === rd || q.entry === rd);
      if (variant === 'truck' && j && !rd.toAutobahn) haul.exit(j, veh.damage); toast(rd.toAutobahn ? 'AUFFAHRT' : `AUSFAHRT ${j ? j.no : ''}`, rd.toAutobahn ? 'A 9 · München' : j ? j.name : '', ''); }
    else if (rd.kind === 'land' && was !== 'land') toast('LANDSTRASSE', 'Limit 100 · mind the curves and tractors', '');
    else if (rd.kind === 'kreis') toast('KREISSTRASSE', 'Narrow and quiet', '');
    else if (rd.kind === 'dirt') toast('FELDWEG', 'Gravel · Landwirtschaftlicher Verkehr frei', '');
  } else if (run.time <= 0.5) { run.roadKey = rk; run.roadKind = rd ? rd.kind : 'A'; }
  const town = rd && rd.kind === 'land' ? world.land.townAt(veh.s) : null;
  if (town !== run.town) { if (town) { toast(town.name.toUpperCase(), 'Ortschaft · 50 km/h', ''); mission('towns', 1); } run.town = town; }
  // distance-based missions, counted once a second
  const dKm = Math.max(0, veh.vs) * dt / 1000; run.statKm += dKm; if (rd && (rd.kind === 'land' || rd.kind === 'kreis' || rd.kind === 'street')) run.statLand += dKm;
  run.cleanKm = veh.damage < 0.5 ? run.cleanKm + dKm : 0; if (police.phase === 'hunt') run.sawHunt = true;
  if ((run.statT += dt) > 1) { run.statT = 0; mission('km', run.statKm); mission('landKm', run.statLand); run.statKm = run.statLand = 0; mission('top', veh.speed * KMH, 'max'); mission('cleanKm', run.cleanKm, 'max'); }
  const onA = !rd;
  if (limit !== run.limit) { if (limit) toast(`TEMPOLIMIT ${limit}`, onA ? 'Blitzer ahead? Maybe.' : '', ''); else if (onA) toast('FREIE FAHRT', 'End of all restrictions', 'good'); run.limit = limit; }
  for (const b of world.blitzers) if (!b.done && veh.s > b.s && variant !== 'police') {
    b.done = true; const over = vk - b.limit;
    if (over > 9) { const fine = Math.round(over * 15); run.score = Math.max(0, run.score - fine); run.fines++; b.obj.userData.flash.opacity = 1; audio.blitz();
      const f = $('flash'); f.style.transition = 'none'; f.style.background = '#ff3020'; f.style.opacity = 0.55; requestAnimationFrame(() => { f.style.transition = 'opacity 0.5s'; f.style.opacity = 0; });
      toast('GEBLITZT!', `${fmtSpeed(veh.vs)} in a ${b.limit} zone · −${fine}`, 'bad');
      run.lastFine = fine; $('h-waive').classList.remove('hidden'); clearTimeout(waiveT); waiveT = setTimeout(() => $('h-waive').classList.add('hidden'), 6000);
      if (over > 50 && police.trigger('RASEREI', 60, 4)) setTimeout(() => toast('RASEREI', `${Math.round(over)} km/h zu schnell · Polizei alarmiert`, 'bad'), 900); }
  }
  for (const club of [300, 350, 400]) if (vk >= club && !run.clubs[club]) { run.clubs[club] = 1; if (club === 300) games.unlock('club300'); if (club === 400) games.unlock('club400'); run.score += club * 5; toast(`${club} KM/H CLUB`, `+${club * 5}`, 'good'); audio.bonus(); }
  // overtakes and near misses (clean passes only: touching is a crime, not a bonus)
  for (const c of traffic.cars) {
    if (c.crashed) continue;
    const dx = veh.x - c.x, sw = (veh.footW + c.W) / 2;
    if (!c.passed && veh.s - veh.L / 2 > c.s - c.L * 0.25) {
      c.passed = true; const gap = Math.abs(dx) - sw, dvk = (veh.vs - c.vs) * KMH;
      if (gap < 5 && dvk > 15) audio.whoosh(clamp((c.x - veh.x) / 4, -1, 1), clamp(dvk / 200, 0, 1) * (c.kind === 'truck' ? 1.3 : 1));
      // squeeze: threading the gap between two cars side by side (one passed on each side within a moment)
      if (gap < 1.7 && gap > 0.02 && dvk > 25 && !c.touched && run.wreckT <= 0 && !c.police && c.dir !== -1) {
        const side = Math.sign(dx), q = run.squeeze;
        if (q && q.side !== side && run.time - q.t < 0.45) {
          run.squeeze = null; run.combo = Math.min(9, run.combo + 1); run.comboT = 5; run.near++; mission('near', 1); run.squeezes = (run.squeezes || 0) + 1;
          const pts = Math.round((350 + dvk * 2) * run.combo); run.score += pts; toast(`SQUEEZE ×${run.combo}`, `+${pts}`, 'good'); audio.bonus(); haptic(22); continue;
        }
        run.squeeze = { side, t: run.time };
      }
      if (gap < 1.15 && gap > 0.02 && dvk > 30 && !c.touched && run.wreckT <= 0 && !c.police && c.dir !== -1) {
        run.combo = Math.min(9, run.combo + 1); run.comboT = 5; run.near++; mission('near', 1); const pts = Math.round((100 + dvk) * run.combo); run.score += pts;
        toast(`NEAR MISS ×${run.combo}`, `+${pts}`, 'good'); audio.bonus(); haptic(12);
      }
    } else if (c.passed && c.s - c.L / 2 > veh.s + veh.L / 2 + 4) c.passed = false;
  }
  // police
  const res = police.update(dt, veh, traffic, sky.night); world.policeActive = police.active;
  if (police.events.includes('spikes')) { audio.crash(0.5); audio.glass(); shake = Math.max(shake, 0.45); haptic([60, 30, 60, 30, 120]); }
  if (res === 'escaped' || res === 'gaveup') run.escapes++;
  const caught = res === 'ticket' && variant === 'truck' && driftKind === 'hot';   // a hot load: stopping for the check loses it
  if (caught) { endRun('LADUNG ENTDECKT'); toast('LADUNG ENTDECKT', t('They opened the trailer. The job is over.'), 'bad'); audio.busted(); }
  if (res === 'busted') { endRun('FESTGENOMMEN'); toast('FESTGENOMMEN', 'Aussteigen, Hände aufs Dach.', 'bad'); audio.busted(); haptic([80, 60, 80, 60, 200]); }
  else if (res === 'escaped') { run.score += 2500; toast('ENTKOMMEN!', 'Polizei abgehängt · +2500', 'good'); audio.bonus(); mission('escapes', 1); games.unlock('firstEscape'); if (police.phase === 'hunt' || run.sawHunt) games.unlock('hunt'); }
  else if (res === 'gaveup') { run.score += 1500; toast('POLIZEI GIBT AUF', '+1500', 'good'); audio.bonus(); }
  else if (res === 'ticket' && !caught) { mission('tickets', 1); games.unlock('ticket'); const fine = { RASEREI: 900, UNFALLFLUCHT: 1200 }[police.reason] || 600; run.score = Math.max(0, run.score - fine); toast('VERKEHRSKONTROLLE', `Bußgeld −${fine} · Gute Fahrt!`, ''); }
  for (const m of police.msgs.splice(0)) { toast(m.title, m.sub, m.kind); if (m.kind === 'bad') haptic([40, 40, 40]); }
  // events: getaway cars, VIP escorts, night-time street races
  const running = mode === 'play' && run.wreckT <= 0 && !run.doneT;
  let src = events;
  if (variant === 'police') { run.event = patrol.update(dt, veh, { running, vmax: veh.vmax }); src = patrol; traffic.playerSiren = !!patrol.ev; }
  else if (variant === 'cannon') { run.event = running ? cannon.update(dt, veh, input) : null; src = cannon; }
  else if (variant === 'bounty') { run.event = bounty.update(dt, veh, { running, vmax: veh.vmax }); src = bounty; }
  else if (variant === 'convoy') { run.event = convoy.update(dt, veh, { running, time: run.time, vmax: veh.vmax }); src = convoy; }
  else if (variant === 'battle') { run.event = run.doneT ? null : battle.update(dt, veh, { running, time: run.time, vmax: veh.vmax, rival: run.rivals?.[0], hold: !!run.intro }); src = battle;
    // police heat: the hotter you are, the likelier someone reports the race and a patrol turns up
    if (running && !run.doneT) { if (run.heatAt === undefined) run.heatAt = Math.random() < heatNow(settings.heat) * 0.18 ? 12 + Math.random() * 50 : Infinity;
      if (run.time > run.heatAt && !police.active) { run.heatAt = Infinity; if (police.trigger('STRASSENRENNEN', 55, 2 + Math.ceil(heatNow(settings.heat)))) toast(t('POLICE!'), t('someone reported the street race'), 'bad'); } } }
  else if (variant === 'drag') { run.event = run.doneT ? null : drag.update(dt, veh, { running, time: run.time, hold: !!run.intro, rival: run.rivals?.[0], spec: veh.spec, throttle: input.throttle, autoGas: touchMode && settings.gas === 'auto' && !window.__bot }); src = drag;
    // the ghost of your best run leaves on green with you; a clean run that beats it becomes the new ghost
    if (drag.phase === 'run' && run.dg === 0) { run.dg = 1; dragGhost.lapStart(); }
    if (drag.et !== null && run.dg === 1) { run.dg = 2; dragGhost.lapDone(drag.et, veh.spec.id); }
    if (drag.phase === 'red') dragGhost.hide();
    dragGhost.update(dt, veh, () => 0); }
  else if (variant === 'truck') { if (!haul.job && run.time > 1 && running) haul.start(veh, world.land, CARGO[(Math.random() * CARGO.length) | 0]); run.event = running ? haul.update(dt, veh, { onA }) || (haul.done ? null : { title: 'NEXT DROP', sub: `${haul.drops + 1}/${haul.shift} · ${t('dispatch is finding the next exit')}`, bar: 0, kind: 'escort' }) : null; src = haul; }
  else run.event = events.update(dt, veh, { night: sky.night, blocked: police.active || !onA || run.wreckT > 0, running, vmax: veh.vmax });
  // underworld jobs: a getaway starts with the police already chasing; a hot load meets a roadside check
  if (variant === 'getaway' && !run.alarm && run.time > 2 && running) { run.alarm = true; police.trigger('WIDERSTAND', driftKind === 'hard' ? 120 : 90, driftKind === 'hard' ? 6 : 4); toast('ALARM', t('The police are right behind you. Lose them.'), 'bad'); audio.busted(); }
  if (variant === 'truck' && driftKind === 'hot' && !run.alarm && run.time > 35 && running && !police.active) { run.alarm = true; police.trigger('KONTROLLE', 50, 3); toast('KONTROLLE', t('Police check ahead. Stop and they open the trailer.'), 'bad'); }
  if (variant === 'daily' && !course) {   // the clock; the pill shows it while no event is running
    if (running) run.dailyT = (run.dailyT || 0) + dt;
    const left = Math.max(0, DAILY_LEN - (run.dailyT || 0));
    if (!run.event) run.event = { title: 'DAILY RUN', sub: `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} · ${Math.round(run.score).toLocaleString('en')}`, bar: left / DAILY_LEN, kind: left < 20 ? 'warn' : 'race' };
    if (left <= 0 && running) { run.end = 'TIME UP'; run.doneT = 0.001; toast('TIME UP', `${Math.round(run.score).toLocaleString('en')} points`, 'good'); }
  }
  for (const m of src.msgs.splice(0)) {
    if (m.title) toast(m.title, m.sub, m.kind); if (m.beep) audio.click(); if (m.stat) mission(m.stat, 1);
    if (m.pts) { run.score = Math.max(0, run.score + m.pts); if (m.pts > 0) { run.events++; audio.bonus(); haptic([30, 30, 60]); } } else if (m.ok === false) haptic([40, 40, 40]);
    if (m.finish) modeFinish(m);
    if (variant === 'police' && m.ok && m.pts > 0) {   // an arrest counts for the career; a promotion takes effect next shift
      mission('arrests', 1);
      const r0 = rankOf(settings.policeTotal || 0); settings.policeTotal = (settings.policeTotal || 0) + 1; const r1 = rankOf(settings.policeTotal); save();
      if (r1 > r0) setTimeout(() => toast('PROMOTED!', `${t(RANKS[r1].name)} · ${RANKS[r1].ps} PS${RANKS[r1].heli ? ' · 🚁' : ''} next shift`, 'good'), 1600);
    }
  }
  if (variant === 'police' && patrol.ev && patrol.heli && run.wreckT <= 0) { police.heliOn = true; police.heliT = 5; }   // air support overhead on a call
  else if (variant === 'police' && police.heliOn && !police.active) police.heliOn = false;
  if (variant === 'police' && patrol.strikes >= 3 && !run.doneT && run.wreckT <= 0) { run.end = 'SUSPENDIERT'; run.doneT = 0.001; toast('SUSPENDIERT', 'Three strikes: hand in the badge', 'bad'); }
  if (variant === 'cannon' && cannon.fuel <= 0 && veh.speed < 2 && !run.doneT && run.wreckT <= 0) { run.end = 'TANK LEER'; run.doneT = 0.001; toast('TANK LEER', 'Out of fuel', 'bad'); }
  if (run.testT > 0 && !run.doneT && run.wreckT <= 0) { const was = run.testT; run.testT -= dt;
    for (const k of [30, 10]) if (was > k && run.testT <= k) toast('TEST DRIVE', `${k} s left`, '');
    if (run.testT <= 0) { run.end = 'TEST DRIVE OVER'; run.doneT = 0.001; toast('TEST DRIVE OVER', `${veh.spec.name} · ${euro(priceOf(veh.spec.id))} in the garage`, 'good'); } }
  if (run.doneT > 0) { run.doneT += dt; if (run.doneT > 2.5 && mode === 'play') gameOver(); }
  // slipstream: points for every second tucked in behind a car at speed
  if (run.draft > 0.15 && run.wreckT <= 0) { const p = run.draft * dt * 120; run.score += p; run.draftPts += p; }
  // stuck facing the wrong way: offer a recovery
  if (!veh.wrecked && veh.speed < 3 && Math.abs(veh.psi - roadHeading().h) > 0.5 && (run.roadKind !== 'area')) { run.recoverT += dt; if (run.recoverT > 1.2 && !run.hintShown) { run.hintShown = true; toast(touchMode ? 'TAP ↻' : 'DRÜCKE R', 'to get back on track', ''); } if (run.recoverT > 6) recover(); }
  else { run.recoverT = 0; if (veh.speed > 10) run.hintShown = false; }
  if (run.wreckT > 0) { run.wreckT += dt; if (run.wreckT > (veh.rolling ? 2 : 2.4) && (veh.settled || !veh.rolling) && veh.speed < 4 && mode === 'play') gameOver(); else if (run.wreckT > 9 && mode === 'play') gameOver(); }
}

/* ------------------------------ per-frame visuals ------------------------------ */
const _v = new THREE.Vector3(), _t = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
function updateCar(dt) {
  const u = carMesh.userData, H = veh.H;
  view.pitch += (clamp(veh.ax, -12, 8) * 0.0032 - view.pitch) * Math.min(1, dt * 6);
  view.lean += (clamp(-veh.ay, -12, 12) * 0.0045 - view.lean) * Math.min(1, dt * 5);
  // rough ground: the body bounces and rocks over ruts and stones (more with speed)
  const rg = !course && veh.x > 8 && !veh.rolling ? world.land.rough(veh.x, veh.s) : 0, sp = clamp(veh.speed / 10, 0, 1.6), ss = veh.s;
  const bump = rg * sp * (Math.sin(ss * 1.9) * 0.6 + Math.sin(ss * 4.7 + veh.x * 0.8) * 0.4), rock = rg * sp * Math.sin(ss * 3.3 + veh.x) * 0.9;
  let gp = 0, gr = 0; carH = 0;
  if (course && mode !== 'menu' && mode !== 'garage') {   // hills and banking: sit the car on the road
    const sn = Math.sin(veh.psi), cs = Math.cos(veh.psi), a = veh.L * 0.4, w = veh.W * 0.45;
    const at = course.feel ? (x, s) => course.feel(x, s) : (x, s) => course.heightAt(x, s), hf = at(veh.x + sn * a, veh.s + cs * a), hr = at(veh.x - sn * a, veh.s - cs * a);
    const hR = at(veh.x + cs * w, veh.s - sn * w), hL = at(veh.x - cs * w, veh.s + sn * w);
    carH = (hf + hr + hR + hL) / 4; gp = Math.atan2(hf - hr, 2 * a); gr = Math.atan2(hR - hL, 2 * w);
    if (course.feel) {   // the body takes a moment to follow the ground, and keeps its attitude in the air
      const k = 1 - Math.exp(-dt * (hop.z > 0.02 ? 1.6 : 15)); hop.gp = (hop.gp || 0) + (gp - (hop.z > 0.02 ? 0.05 : 0) - (hop.gp || 0)) * k; hop.gr = (hop.gr || 0) + (gr - (hop.gr || 0)) * k; gp = hop.gp; gr = hop.gr;
      hop.sm = hop.sm === undefined || Math.abs(carH - hop.sm) > 1 ? carH : hop.sm + (carH - hop.sm) * (1 - Math.exp(-dt * 28)); view.dive = (view.dive || 0) * Math.exp(-dt * 6); const q = (hop.rough || 0) * clamp(veh.speed / 14, 0, 1); carH = hop.sm + Math.max(0, hop.z) - view.dive + q * 0.022 * (Math.sin(ss * 5.1 + veh.x * 3.3) + Math.sin(ss * 11.7 - veh.x * 7.9) * 0.6);
    }
  }
  rig.position.set(veh.x, carH + (veh.rolling ? veh.yc : H / 2) + bump, -(veh.s - world.s));
  rig.rotation.set((veh.rolling ? 0 : view.pitch) + bump * 0.5 + gp, -veh.psi, -(veh.phi + (veh.rolling ? 0 : view.lean)) + rock * 0.35 + gr);
  if (rg && veh.speed > 3) shake = Math.max(shake, rg * sp * 0.8);
  rig.updateMatrixWorld(true);
  shadow.position.set(veh.x, carH + 0.02, rig.position.z); shadow.rotation.set(-Math.PI / 2, 0, -veh.psi); shadow.material.opacity = 0.75 * clamp(1 - (veh.yc - H / 2) / 3, 0, 1);
  const spin = veh.u * dt * PACE / u.wheelR; for (const w of u.wheels) w.rotation.z -= spin;
  for (const f of u.front) f.rotation.y = -input.steer * 0.42 * clamp(1 - veh.speed / 50, 0.12, 1);
  const braking = mode === 'play' && ((veh.back ? input.throttle : input.brake) > 0.1 || veh.wrecked);
  u.tail.emissiveIntensity = braking ? 8 : 0.35 + sky.night * 2 + sky.cur.rain;
  // headlights, aimed along the car
  const needLights = clamp(sky.night + sky.cur.rain * 0.5 + sky.fogLevel * 0.8, 0, 1);
  flashT = Math.max(0, flashT - dt);
  spot.intensity = veh.rolling ? 0 : needLights * 620 + (flashT > 0 ? 1100 : 0);
  carMesh.localToWorld(spot.position.set(0, 0.95, -veh.L / 2 + 0.2)); carMesh.localToWorld(spotTarget.position.set(0, -2.5, -130));
  if (flashT > 0) MATS.head.emissiveIntensity = 14;
  // skid marks and tyre smoke from the rear wheels (and the fronts when they lock)
  const fxs = Math.sin(veh.psi), fcs = Math.cos(veh.psi), t2 = veh.track / 2, onRoad = !veh.rolling;
  const wheelsAt = (d) => [[veh.x + fxs * d - fcs * t2, veh.s + fcs * d + fxs * t2], [veh.x + fxs * d + fcs * t2, veh.s + fcs * d - fxs * t2]];
  const k = onRoad && mode !== 'menu' && mode !== 'garage' ? veh.skid : 0;
  wheelsAt(-veh.b).forEach(([x, s], i) => { fx.skid('r' + i, x, s, k); if (k > 0.45 && Math.random() < k * 0.5) fx.puff(x, 0.25, s, veh.vx, veh.vs, 1, false, 1.2); });
  const kf = input.brake > 0.5 && veh.mu < 0.5 ? k : veh.sliding ? k * 0.8 : 0;
  wheelsAt(veh.a).forEach(([x, s], i) => fx.skid('f' + i, x, s, kf));
  // loud cars spit flames and crackle when you lift off at high revs
  const snd = veh.spec.sound;
  if (mode === 'play' && !veh.wrecked && snd.pops >= 0.9 && input.throttle < 0.05 && veh.rpm > veh.spec.redline * 0.5 && Math.random() < dt * 9 * snd.pops) {
    const n = veh.spec.body.exhaust === 'quad' ? [-0.55, 0.55] : [-0.12, 0.12], side = n[(Math.random() * n.length) | 0];
    carMesh.localToWorld(_v.set(side, veh.spec.body.c + 0.1, veh.L / 2 + 0.08)); fx.flame(_v.x, _v.y - carH, -_v.z + world.s, veh.vx, veh.vs); audio.pop(snd.gain);
  }
  if (mode === 'play' && veh.flats && veh.speed > 4) {
    veh.scrape = Math.max(veh.scrape || 0, Math.min(0.7, veh.flats * 0.06 * veh.speed / 10));
    if (Math.random() < dt * veh.flats * Math.min(10, veh.speed * 0.4)) { carMesh.localToWorld(_v.set((Math.random() < 0.5 ? -1 : 1) * veh.W * 0.42, 0.1, (Math.random() < 0.5 ? -1 : 1) * veh.wb * 0.5)); fx.spark(_v.x, 0.08, -_v.z + world.s, veh.vx, veh.vs, 2); }
  }
  // gravel: a dust trail behind the car on a Feldweg
  if (mode === 'play' && !course && veh.x > 8 && veh.speed > 4) { const pt = world.land.patchAt(veh.x, veh.s);
    if (pt && Math.random() < dt * Math.min(30, veh.speed * 1.2)) { carMesh.localToWorld(_v.set((Math.random() - 0.5) * veh.W * 1.2, 0.4, -veh.L * 0.2)); fx.puff(_v.x, 0.5, -_v.z + world.s, veh.vx * 0.5 + (Math.random() - 0.5) * 6, veh.vs * 0.5, 2, pt.kind === 'mud', pt.kind === 'water' ? 1.1 : 0.8); } }
  if (mode === 'play' && (run.roadKind === 'dirt' || run.roadKind === 'area') && veh.speed > 7 && Math.random() < dt * Math.min(14, veh.speed * 0.5)) { carMesh.localToWorld(_v.set((Math.random() - 0.5) * veh.W, 0.3, veh.L / 2)); fx.puff(_v.x, 0.35, -_v.z + world.s, veh.vx * 0.3, veh.vs * 0.4, 1, false, 1.6 + veh.speed * 0.03); }
  if (veh.wrecked && Math.random() < dt * 6) { carMesh.localToWorld(_v.set(0, 0.9, -veh.L / 2 + 0.6)); fx.puff(_v.x, _v.y - carH, -_v.z + world.s, 0, 0, 1, true, 1.6); }
}

// a landscape field of view, converted so a tall portrait screen still shows a sensible width of road
const D2R = Math.PI / 180;
function viewFov(v) { const a = camera.aspect; if (a >= 1) return v; const h = 2 * Math.atan(Math.tan(v * D2R / 2) * 1.78) * 0.62; return Math.min(96, 2 * Math.atan(Math.tan(h / 2) / a) / D2R); }
function updateCamera(dt, t) {
  const portrait = camera.aspect < 1;
  // speed feel: every speed cue (field of view, camera pull-back, shake, streaks, blur) acts as if the car were ~1.5x faster
  const vf = veh.speed * SPEED_FEEL, vn = clamp(vf / 110, 0, 1.3), sh = settings.shake === '1' ? 1 : 0, pz = rig.position.z;
  const rush = mode === 'play' ? clamp((vf - 45) / 75, 0, 1) : 0;    // 0 below ~110 km/h, 1 from ~290 km/h
  view.rush += (rush - view.rush) * Math.min(1, dt * 2);
  streaks.update(veh, veh.speed, view.rush * 0.9);
  if (blurPass) { blurPass.uniforms.strength.value = Math.max(view.rush * view.rush * 1.6, mode === 'play' && atmosPass ? clamp((vf - 22) / 60, 0, 1) * 0.3 : 0); blurPass.enabled = blurPass.uniforms.strength.value > 0.03; }   // High: a light blur from ~80 km/h
  speedVig.style.opacity = (view.rush * 0.85).toFixed(3);
  shake = Math.max(0, shake - dt * 1.4);
  const inCar = camMode === 2 && (mode === 'play' || mode === 'paused') && !veh.rolling && !veh.spec.noCockpit;
  cockpit.setVisible(inCar); $('hud').classList.toggle('incar', inCar);
  const near = inCar ? 0.05 : 0.3; if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  if (mode === 'play' || mode === 'paused' || mode === 'over') {
    // off the Autobahn roads bend, so the camera sits squarely behind the car and turns fully with it
    // (on the Autobahn it lags a little sideways, which keeps lane changes smooth); blended over ~1 s
    const offA = course || veh.x > 8 && !world.land.onAutobahn(veh.x, veh.s) ? 1 : 0; view.off += (offA - view.off) * Math.min(1, dt * (course ? 20 : 1.5));
    camX = veh.x;   // the car is always exactly in the middle
    // the chase camera swings round the car a little slower than the car turns: it starts at once, trails by a few degrees
    // in the bend and is straight behind again a moment after the car is. It looks along its own direction through the
    // car, so the car never leaves the middle. In a real spin it trails more, so the view does not whip round
    // on a course the road can point anywhere: follow the car all the way round (unwrapped angle)
    const target = veh.rolling ? view.camYaw : view.camYaw + wrapA(veh.psi - view.camYaw);
    view.camYaw += (target - view.camYaw) * (1 - Math.exp(-dt * (Math.abs(veh.r) > 1.6 ? 4 : 7 + 5 * clamp((veh.speed - 20) / 40, 0, 1))));
    const cy = Math.cos(view.camYaw), syw = Math.sin(view.camYaw);
    if (inCar) {
      // eye in the driver's seat: the head moves with g-forces, looks a little into turns
      view.head.x += (clamp(veh.ay * -0.004, -0.05, 0.05) - view.head.x) * Math.min(1, dt * 6);
      view.head.z += (clamp(veh.ax * 0.003, -0.04, 0.03) - view.head.z) * Math.min(1, dt * 6);
      view.headRoll += (clamp(veh.ay * 0.0035, -0.05, 0.05) - view.headRoll) * Math.min(1, dt * 5);
      _v.copy(cockpit.eye).add(view.head); _v.y += Math.sin(t * 31) * 0.002 * vn + (Math.random() - 0.5) * 0.007 * vn * vn * vn * sh;
      carMesh.localToWorld(camera.position.copy(_v));
      carMesh.getWorldQuaternion(_q); camera.quaternion.copy(_q).multiply(new THREE.Quaternion().setFromEuler(_e.set(-0.045, -input.steer * 0.06, view.headRoll, 'YXZ')));
      const fov = viewFov(68 + 16 * vn * vn + (veh.nos ? 8 : 0)); camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
      if (shake > 0 && sh) camera.position.addScaledVector(_t.set(Math.random() - 0.5, Math.random() - 0.5, 0), shake * 0.15);
      camera.updateProjectionMatrix(); if (window.__debugCam) window.__debugCam(camera, rig); return;
    }
    // at speed the camera drops back and a little lower behind the car while the view widens: the road rushes at you
    const pull = Math.min(1.2, vn) ** 2 * (camMode === 0 ? 1.9 : 2.4);
    view.pull += (pull - view.pull) * Math.min(1, dt * (pull > view.pull ? 1.1 : 2.5));      // eases back under acceleration, snaps in when braking
    const big = Math.max(0, veh.L - 5.2);   // a lorry: further back and higher
    const back = (camMode === 0 ? 5.9 : 10.2) + view.pull + (portrait ? 1.6 : 0) + big * 0.85, up = (camMode === 0 ? 2.0 - vn * 0.3 : 3.6 - vn * 0.4) + (portrait ? 0.7 : 0) + big * 0.22;
    const cx = veh.rolling ? veh.x : camX;
    // on hills the camera rides with the car, and never dips under the road behind it
    const camGround = course ? Math.max(carH, course.heightAt(cx - syw * back, -(pz + cy * back)) + 0.6) : 0;
    camera.position.set(cx - syw * back, up + camGround, pz + cy * back);
    { const ah = camMode === 0 ? 16 : 20; _t.set(cx + syw * ah, (camMode === 0 ? 1.05 : 0.8) + carH, pz - cy * ah); }
    if (veh.rolling) _t.set(veh.x, veh.yc + carH, pz);
    const fov = viewFov(56 + 30 * vn * vn / (0.35 + vn));
    const k = (shake + vn * vn * vn * 0.045 + (run.roadKind === 'dirt' ? Math.min(0.05, veh.speed * 0.0025) : 0)) * sh;   // gravel rumbles
    camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k * 0.7;
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
  } else {
    orbit += orbitV * dt; orbitV *= Math.pow(0.02, dt);
    const garage = mode === 'garage', a = garage ? orbit : 0.75 + Math.sin(t * 0.07) * 0.55, long = Math.max(0, (veh.spec.body.L || 4.5) - 4.2), r = garage ? 6.6 + long * 0.6 : 7.4 + long * 1.3;
    camera.position.set(veh.x + Math.sin(a) * r, garage ? 1.45 : 1.6 + Math.sin(t * 0.05) * 0.3, pz - Math.cos(a) * r);
    _t.set(veh.x, 0.75, pz);
    if (innerWidth > 720 && !portrait) { _v.subVectors(_t, camera.position).normalize(); _v.set(_v.z, 0, -_v.x); _t.addScaledVector(_v, garage ? 1.9 : 1.75); }
    if (portrait) _t.y -= 1.0;                     // car in the top half, menus below
    camera.fov += (viewFov(38) - camera.fov) * Math.min(1, dt * 4);
  }
  camera.lookAt(_t); camera.updateProjectionMatrix();
  if (run.intro && mode === 'play') introCam(dt);
  if (window.__debugCam) window.__debugCam(camera, rig);
}

/* ------------------------------ HUD ------------------------------ */
const hud = { last: {} };
function setText(id, v) { if (hud.last[id] !== v) { hud.last[id] = v; $(id).textContent = v; } }
function updateHUD() {
  const vk = veh.vs * KMH, limit = run.limit;
  setText('h-speed', fmtSpeed(veh.speed)); setText('h-unit', settings.units === 'mph' ? 'mph' : 'km/h'); setText('h-gear', veh.gearText); if (veh.manual) setText('h-gear2', veh.gearText);
  $('h-rpm').style.width = (veh.rpm / veh.spec.redline * 100).toFixed(1) + '%';
  { const nh = nosHave(), el = $('h-nos'); el.classList.toggle('hidden', !nh); document.querySelector('#touch .nosbtn')?.classList.toggle('hidden', !nh);
    if (nh) { $('h-nos-bar').style.width = ((run.nos ?? 1) * 100).toFixed(0) + '%'; el.classList.toggle('on', !!veh.nos); } }
  { const ev = run.event, tr = $('h-tree'), on = ev && ev.tree !== undefined && variant === 'drag'; tr.classList.toggle('hidden', !on && !(variant === 'drag' && drag.phase === 'red'));
    if (on) [...tr.children].forEach((c, k) => c.classList.toggle('on', k < 3 ? ev.tree > k && ev.tree < 4 : ev.tree >= 4)); tr.classList.toggle('red', drag.phase === 'red'); }
  setText('h-score', Math.round(run.score).toLocaleString('en')); setText('h-dist', ((course ? run.dist : veh.s / PACE) / 1000).toFixed(1) + ' km');
  // race tracks: position, lap and timer; start lights
  const tr = gameMode === 'track' && course === track;
  $('h-race').classList.toggle('hidden', !tr); { const ct = course === hamburg && !!hamburg; $('h-map').classList.toggle('hidden', !tr && !ct); if (ct) minimap.drawCity(veh, jobs.nav?.route, jobs.nav?.i || 0, jobs.target, t); } $('h-lights').classList.toggle('hidden', !(tr && !track.lightsOut));
  $('h-sign').classList.toggle('hidden', tr);
  if (tr) {
    let cls = '';
    if (track.race_) {
      setText('h-race-a', `P${track.position()}/${track.npcs.length + 1}`); setText('h-race-b', `${t('LAP')} ${Math.min(track.laps, track.lap + 1)}/${track.laps} · ${lapFmt(track.lapTime())}`);
      // gaps to the cars just ahead and behind, in seconds at the current pace
      let gaps = '';
      if (track.lightsOut && !track.finished) { const st = track.standings(), i = st.findIndex((q) => q.player), v = Math.max(veh.speed, 15);
        if (st[i - 1]) gaps += `▲ ${((st[i - 1].prog - st[i].prog) / v).toFixed(1)}s`; if (st[i + 1]) gaps += `${gaps ? '  ' : ''}▼ ${((st[i].prog - st[i + 1].prog) / v).toFixed(1)}s`; }
      if (track.dangerZone()) gaps = '⚠ ' + t('DANGER') + (gaps ? '  ' + gaps : '');
      setText('h-race-c', gaps);
    } else {
      setText('h-race-a', lapFmt(track.lapTime())); const pb = settings.laps[track.def.id];
      // live gap to the best lap (the ghost): green when ahead of it
      const dl = ghost.delta(veh);
      if (dl !== null) { setText('h-race-b', (dl < 0 ? '−' : '+') + Math.abs(dl).toFixed(2)); cls = dl < 0 ? 'ahead' : 'behind'; }
      else setText('h-race-b', pb ? `${t('BEST')} ${lapFmt(pb)}` : '');
      setText('h-race-c', track.lapTimes.length ? `${t('LAST')} ${lapFmt(track.lapTimes[track.lapTimes.length - 1])}` : '');
    }
    const rb = $('h-race-b'); if (rb.dataset.cls !== cls) { rb.dataset.cls = cls; rb.className = cls; }
    minimap.draw(veh, track.race_ ? track.npcs : [], !track.race_ ? ghost.pos : null);
    if (!track.lightsOut) { const on = Math.min(5, Math.floor(5.6 - track.countdown)); $('h-lights').querySelectorAll('i').forEach((el, k) => el.classList.toggle('on', k < on)); }
  }
  setText('h-combo', run.combo > 1 ? `COMBO ×${run.combo}` : '');
  { const wr = veh.spec.loaner ? 0 : settings.wear?.[veh.spec.id] || 0, el = $('h-wear'), tp = Math.round(run.temp || 90); setText('h-wear', `${t('TYRES')} ${Math.round((1 - wr) * 100)}% · ${tp}°C`); el.classList.toggle('bad', wr > 0.8 || tp > 112); }
  const d = $('h-damage'); d.style.width = (100 - veh.damage) + '%'; d.style.background = veh.damage > 66 ? '#ff5a4f' : veh.damage > 33 ? '#ffd60a' : '#4ade80';
  const sign = $('h-sign'), over = limit && vk > limit + 5, cls = 'sign' + (limit ? '' : ' free') + (over ? ' over' : '') + (tr ? ' hidden' : '');
  if (sign.className !== cls) sign.className = cls; setText('h-sign', limit ? String(settings.units === 'mph' ? Math.round(limit / 1.609 / 5) * 5 : limit) : '');
  document.querySelector('.speed').classList.toggle('over', !!over);
  setText('h-clock', (gameMode === 'city' ? dayName(sky.day) + ' ' : '') + sky.clockString()); const w = WEATHERS[sky.weather]; setText('h-weather', `${w.icon} ${t(w.label)}`);
  $('touch').querySelector('.recover').classList.toggle('hidden', !(run.recoverT > 1.2));
  const slip = $('h-slip'); slip.classList.toggle('hidden', !(veh.sliding || veh.onSlick) || veh.rolling || (variant === 'drift' && gameMode === 'land'));
  setText('h-slip', t(veh.onSlick ? (world.spills.find((s) => s.kind === 'oil') ? 'ÖL!' : 'GLATT!') : 'SLIDE'));
  // drift guide: the slip angle on a dial (green between 25° and 60°) and a hint underneath
  const dm = $('h-dmeter'), dOn = variant === 'drift' && course && mode === 'play'; dm.classList.toggle('hidden', !dOn);
  if (dOn) { const a = clamp(drift.signed, -90, 90); $('h-dneedle').setAttribute('transform', `rotate(${a.toFixed(1)} 60 60)`); setText('h-dangle', `${Math.round(Math.abs(a))}°`);
    dm.classList.toggle('good', Math.abs(a) >= 25 && Math.abs(a) <= 60); setText('h-dhint', drift.hint ? t(drift.hint) : ''); }
  // police pill
  const pc = course === hamburg && hamburg ? hamburg.cops : police, pol = $('h-police'); pol.classList.toggle('hidden', !pc.active);
  // Autobahn event and slipstream pills
  const ev = (!course || gameMode === 'land' || gameMode === 'city') && mode === 'play' ? run.event : null, eb = $('h-event'); eb.classList.toggle('hidden', !ev);
  if (ev) { const cls = 'event ' + ev.kind + (pc.active ? ' low' : ''); if (eb.className !== cls) eb.className = cls; setText('h-event-a', t(ev.title)); setText('h-event-b', ev.sub); $('h-event-bar').style.width = clamp(ev.bar, 0, 1) * 100 + '%'; }
  $('h-draft').classList.toggle('hidden', !(!course && mode === 'play' && run.draft > 0.15));
  if (pc.active) { const live = pc.chasing, near = live.reduce((m, c) => Math.min(m, course ? Math.hypot(c.x - veh.x, c.s - veh.s) : Math.abs(c.s - veh.s)), Infinity);
    const stop = pc.phase === 'stop';
    setText('h-police-t', stop ? `${t('BITTE FOLGEN')} · ${isFinite(near) ? Math.round(near) + ' m' : '—'}` : `${pc.phase === 'hunt' ? 'MANHUNT · ' : ''}${pc.heliOn ? 'HELI · ' : ''}${veh.flats ? 'FLAT TYRES · ' : ''}${live.length} · ${isFinite(near) ? Math.round(near) + ' m' : '—'} · ${Math.max(0, Math.ceil(pc.heat))} s`);
    $('h-police-bar').style.width = (stop ? clamp(pc.stopT / 2.5, 0, 1) : clamp(pc.bustT / 2.4, 0, 1)) * 100 + '%'; }
}
let popT = 0;
function showRadioPop() { const info = audio.radio?.info; if (!info) return; setText('rp-station', t(info.station)); setText('rp-track', info.title ? `${info.title} — ${info.artist}` : '');
  const el = $('radio-pop'); el.classList.add('show'); clearTimeout(popT); popT = setTimeout(() => el.classList.remove('show'), 3600); }

/* ------------------------------ menus ------------------------------ */
function updateMainUI() {
  updateRepUI();
  $('m-car').textContent = veh.spec ? veh.spec.name : ''; $('m-best').textContent = settings.best ? t(`BEST ${settings.best.toLocaleString('en')} PTS`) : '';
  $('m-money').textContent = euro(settings.money); renderMissions(); renderStoryCard();
  document.body.classList.toggle('xmas', xmasOn()); if (xmasOn()) { const A = settings.advent, d = new Date(), today = d.getMonth() === 11 ? Math.min(24, d.getDate()) : 0, left = today ? today - (A?.year === d.getFullYear() ? A.open.filter((q) => q <= today).length : 0) : 0; $('m-advent').parentElement.style.display = left > 0 || (d.getMonth() === 11 && d.getDate() <= 24) ? '' : 'none'; $('m-advent').textContent = left > 0 ? `${left} ${t(left === 1 ? 'door to open' : 'doors to open')}` : t('A door a day until the 24th'); }
  $('m-radio').textContent = audio.radio && audio.radio.station >= 0 ? STATIONS[audio.radio.station].name : 'Radio';
}
/* ------------------------------ story ------------------------------ */
// the player's driver: name, age and look (made on the profile screen at the first start)
const me = () => ({ name: settings.profile?.name || 'Driver', role: 'You', col: '#33c4ff', look: settings.profile?.look || {}, opts: {}, voice: { g: '', pitch: [0.8, 1, 1.2][settings.profile?.look?.voice ?? 1], rate: 1, k: 5, vid: 'you' + (settings.profile?.look?.voice ?? 1) } });
const cut = new Cutscene({ audio, cast: CAST, you: me, voiceOn: () => settings.storyVoice !== '0',
  duck: (on) => { if (!audio.ready) return; if (on) audio.musicGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.25); else applyAudioSettings(); } });
const chapNo = (ci) => (CHAPTERS[ci].prologue ? t('PROLOGUE') : `${t('CHAPTER')} ${ci}`);   // the prologue is chapter 0
const chapLabel = (ci) => `${chapNo(ci)} · ${t(CHAPTERS[ci].title)}`;
// one step's objective in a few words
function stepGoal(st) {
  const ev = story.event(st);
  if (ev) return camp.text({ ...ev, text: t(ev.text) });
  const who = st.rival?.name ? `${st.rival.name} (${st.rival.crew})` : st.rival?.crew || '';
  return { sprint: `${t('Win the street sprint against')} ${who}`, battle: `${t('Pull 400 m clear of')} ${who}`, drag: `${t('Win the drag against')} ${who}` }[st.street];
}
function stepName(st) { const ev = story.event(st); return ev ? t(ev.name) : t({ sprint: 'Street sprint', battle: 'Highway battle', drag: 'Drag' }[st.street]); }
function stepWhere(st) { const ev = story.event(st); return ev ? `${ev.city} · ${evMode(ev)}` : `${t('STREET')} · ${t({ sprint: 'Landstraße', battle: 'Autobahn', drag: 'Autobahn' }[st.street])}`; }
function stepPay(st) { return st.pay || 0; }
// the character who sets the step up, and their first line
function stepHost(st) { for (const sh of [...(st.intro || []), ...(st.outro || [])]) for (const [who, text] of sh.lines || []) if (who !== 'you') return { c: CAST[who], text: text.replace(/\{name\}/g, me().name) }; return { c: CAST.jo, text: '' }; }
function renderStoryCard() {
  const cur = story.current(), n = story.progress();
  $('m-st-bar').style.width = (n / STEPS.length * 100).toFixed(1) + '%';
  if (!cur) { $('m-st-kick').textContent = `${t('STORY')} · ${t('COMPLETE')}`; $('m-st-title').textContent = t('You are the legend'); $('m-st-obj').textContent = t('Replay any step from the story'); $('m-st-go').textContent = t('STORY'); return; }
  const c = CHAPTERS[cur.chapter];
  $('m-st-kick').textContent = `${t('STORY')} · ${chapNo(cur.chapter)} · ${cur.n + 1}/${c.steps.length}`;
  $('m-st-title').textContent = t(c.title); $('m-st-obj').textContent = `${stepName(cur)} · ${stepGoal(cur)}`; $('m-st-go').textContent = t(n ? 'CONTINUE' : 'START STORY');
}
function renderStory() {
  const cur = story.current();
  if (spChap < 0 || !spSel) { spSel = cur || STEPS[STEPS.length - 1]; spChap = spSel.chapter; }
  if (spSel.chapter !== spChap) spSel = STEPS.find((q) => q.chapter === spChap && q === cur) || STEPS.find((q) => q.chapter === spChap);
  const c = CHAPTERS[spChap], locked = (st) => !story.open(st);
  $('sp-kick').textContent = `${t('STORY')} · ${chapNo(spChap)} / ${CHAPTERS.length - 1}${story.chapterDone(spChap) ? ' · ✓' : ''}`;
  $('sp-title').textContent = t(c.title); $('sp-sub').textContent = t(c.sub);
  $('sp-prev').disabled = spChap === 0; $('sp-next').disabled = spChap === CHAPTERS.length - 1;
  $('sp-prev').onclick = () => { if (spChap > 0) { spChap--; spSel = null; audio.click(); spSel = STEPS.find((q) => q.chapter === spChap); renderStory(); } };
  $('sp-next').onclick = () => { if (spChap < CHAPTERS.length - 1) { spChap++; audio.click(); spSel = STEPS.find((q) => q.chapter === spChap && q === cur) || STEPS.find((q) => q.chapter === spChap); renderStory(); } };
  const road = $('sp-road'); road.innerHTML = '';
  for (const st of STEPS.filter((q) => q.chapter === spChap)) {
    const li = document.createElement('li'), done = story.done(st);
    li.className = (done ? 'done' : st === cur ? 'cur' : 'locked') + (st === spSel ? ' sel' : '') + (st.rival?.boss ? ' boss' : '');
    li.innerHTML = `<i>${done ? '✓' : st === cur ? st.n + 1 : '🔒'}</i><b>${esc(stepName(st))}</b><small>${esc(story.event(st)?.city || t('Street'))}</small>`;
    li.onclick = () => { spSel = st; audio.click(); renderStory(); }; road.appendChild(li);
  }
  const st = spSel, done = story.done(st), lock = locked(st), host = stepHost(st);
  $('sp-face').innerHTML = avatarSVG(host.c.look, { ...host.c.opts, mood: 'neutral' }); $('sp-who').textContent = host.c.name; $('sp-role').textContent = host.c.role;
  $('sp-say').textContent = lock ? t('Finish the steps before this one first.') : `“${host.text}”`;
  $('sp-obj').textContent = `${stepName(st)} · ${stepGoal(st)}`;
  $('sp-reward').textContent = `${stepWhere(st)} · ${t('reward')} ${euro(stepPay(st))}${st.n === c.steps.length - 1 ? ` · ${t('chapter bonus')} ${euro(CHAPTER_PAY)}` : ''}`;
  const go = $('sp-go'); go.disabled = lock; go.textContent = lock ? '🔒' : t(done ? 'DRIVE AGAIN' : 'PLAY');
  go.onclick = async () => { if (!story.open(st)) return; await boot(); await storyPlay(st); };
}
// jobs in the night city: each one is there once the story has got you to the person who gives it
function renderNights() {
  const g = $('nj-grid'); g.innerHTML = ''; for (const [id, who, v, title, what, after] of NIGHT_JOBS) {
    const st = STEPS.find((q) => q.id === after), open = !st || story.done(st), c = personOf(who), b = document.createElement('button'); b.dataset.variant = v; b.className = 'nj' + (open ? '' : ' locked'); b.disabled = !open; if (open) { b.dataset.go = 'play'; b.dataset.mode = 'city'; }
    b.innerHTML = `<span class="nj-h"><i class="face">${open ? avatarSVG(c.look, { ...c.opts, mood: 'neutral' }) : '🔒'}</i><b>${esc(t(title))}</b></span><small>${esc(open ? t(what) : `${t('Finish first')}: ${stepName(st)}`)}</small>`; b.id = 'nj-' + id; g.appendChild(b); }
}
$('m-side').addEventListener('click', () => { $('m-side').classList.toggle('open'); audio.click(); });
$('m-story').addEventListener('click', () => { boot(); spChap = -1; spSel = null; go('story'); });
// the scene before a step (with the chapter's title card for its first step), then the race
async function storyPlay(st) {
  const shots = (st.n === 0 ? [chapterCard(st.chapter)] : []).concat(st.intro || []);
  await cut.play(shots, chapLabel(st.chapter)); storyLaunch(st);
}
// after a win: the scene after it, then straight into the next step's scene and race
async function storyNext(done) {
  const next = story.current(), shots = [...(done?.outro || [])];
  if (next) { if (next.chapter !== done?.chapter || next.n === 0) shots.push(chapterCard(next.chapter)); shots.push(...(next.intro || [])); }
  restoreAutobahn(); resetToCruise(); mode = 'menu'; show(null);
  await cut.play(shots, chapLabel(next ? next.chapter : done.chapter));
  if (next) storyLaunch(next); else { spChap = -1; spSel = null; go('story'); }
}
function storyLaunch(st) {
  const ev = story.event(st);
  if (ev) { gameMode = ev.mode; variant = ev.variant || ''; driftKind = ev.sub || '';
    if (ev.mode === 'track') { settings.trackId = ev.track; settings.trackRace = '1'; settings.trackElim = '0'; settings.trackWeather = '0'; save(); } }
  else { gameMode = st.street === 'sprint' ? 'land' : 'autobahn'; variant = st.street; driftKind = ''; }
  careerEv = ev; storyStep = st; go('play');
  setTimeout(() => toast(`${t('STORY')} · ${t(CHAPTERS[st.chapter].title)}`, stepGoal(st), 'good'), 2200);
}
// the run is over: did it win the story step?
function storyResult() {
  const el = $('o-story'), st = run.story, again = $('o-again'); el.classList.add('hidden'); again.dataset.story = '';
  if (!st || run.storyDone) return; run.storyDone = true;
  const ev = story.event(st), won = ev ? camp.met(ev, evValue(ev), run.pos || 0) : run.pos === 1;
  if (!won) { el.innerHTML = `<b class="no">✗ ${esc(stepName(st))}</b><small>${esc(stepGoal(st))} · ${t('try again')}</small>`; el.classList.remove('hidden'); return; }
  const r = story.win(st); let pay = 0;
  if (r.first && st.pay) pay += st.pay;
  if (r.chapterUp) pay += CHAPTER_PAY;
  if (pay) career.earn(pay);
  const next = story.current(), host = stepHost(st);
  el.innerHTML = `<b class="ok">✓ ${t('STORY')} · ${esc(stepName(st))}</b>` + (pay ? `<small>+${euro(pay)}${r.chapterUp ? ` · ${chapNo(st.chapter)} ✓` : ''}</small>` : '') + `<small class="jo">${esc(host.c.name)} ${t('is waiting for you')}…</small>`;
  el.classList.remove('hidden'); if (r.first) audio.bonus();
  again.textContent = t(next ? 'NEXT STEP' : 'FINALE') + ' ›'; again.dataset.story = '1'; if (next) { spSel = next; spChap = next.chapter; }
}

/* ------------------------------ profile ------------------------------ */
// name, age (for the ads: children get child-safe ads only) and the driver's look
let pfTab = 'you', pfDraft = null;
const PF_ROWS = {
  you: [['voice', 'VOICE', VOICES.length], ['shape', 'FACE SHAPE', SHAPES.length], ['lines', 'FACE LINES', LINES.length]],
  look: [['skin', 'SKIN', SKINS.length, SKINS], ['hair', 'HAIR', HAIRS.length], ['hairCol', 'HAIR COLOUR', HAIR_COLS.length, HAIR_COLS], ['eyes', 'EYES', EYE_COLS.length, EYE_COLS]],
  style: [['facial', 'FACIAL HAIR', FACIALS.length], ['glasses', 'GLASSES', GLASSES.length], ['hat', 'HEADWEAR', HATS.length], ['top', 'JACKET', TOPS.length], ['topCol', 'COLOUR', TOP_COLS.length, TOP_COLS]],
};
function renderProfile() {
  if (!pfDraft) pfDraft = settings.profile ? { name: settings.profile.name, age: settings.profile.age, look: { ...settings.profile.look } } : { name: '', age: '', look: randomAvatar() };
  const first = !settings.profile;
  $('pf-kick').textContent = t(first ? 'CREATE YOUR DRIVER' : 'YOUR DRIVER'); $('pf-back').classList.toggle('hidden', first);
  $('pf-name').value = pfDraft.name; ageShow();
  for (const b of $('pf-tabs').children) b.classList.toggle('on', b.dataset.t === pfTab);
  document.querySelectorAll('.pf-tab').forEach((e) => e.classList.toggle('hidden', e.dataset.t !== pfTab));
  for (const [tab, rows] of Object.entries(PF_ROWS)) {
    const box = $('pf-rows-' + tab); box.innerHTML = '';
    for (const [k, label, n, cols] of rows) {
      const row = document.createElement('div'), v = pfDraft.look[k] ?? 0; row.className = 'pf-row';
      const val = cols ? `<i class="sw" style="background:${cols[v]}"></i>${v + 1}/${n}` : esc(t((OPTION_NAMES[k] || [])[v] || String(v + 1)));
      row.innerHTML = `<span>${t(label)}</span><button class="sq" aria-label="Previous">‹</button><b>${val}</b><button class="sq" aria-label="Next">›</button>`;
      const [prev, next] = row.querySelectorAll('button');
      prev.onclick = () => { pfDraft.look[k] = (v + n - 1) % n; audio.click(); renderProfile(); };
      next.onclick = () => { pfDraft.look[k] = (v + 1) % n; audio.click(); renderProfile(); };
      box.appendChild(row);
    }
  }
  $('pf-face').innerHTML = avatarSVG(pfDraft.look, { mood: 'smile' });
}
const cleanName = (v) => v.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
$('pf-name').addEventListener('input', (e) => { pfDraft.name = cleanName(e.target.value); });
// the age: a − / + selector (hold to run, swipe across the number for big steps); unset until you pick, starting from 16
function ageShow() { const a = pfDraft?.age; $('pf-age').textContent = a ? String(a) : t('SELECT'); $('pf-age').classList.toggle('unset', !a); }
function ageStep(d) { pfDraft.age = pfDraft.age ? clamp(+pfDraft.age + d, 4, 99) : 16; ageShow(); audio.click?.(); }
{
  let hold = null; const stop = () => { clearTimeout(hold); clearInterval(hold); hold = null; };
  for (const b of $('pf-agepick').querySelectorAll('button')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); const d = +b.dataset.d; ageStep(d); stop(); hold = setTimeout(() => { hold = setInterval(() => ageStep(d), 70); }, 380); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
  }
  let sx = null; const num = $('pf-age');
  num.addEventListener('pointerdown', (e) => { sx = e.clientX; num.setPointerCapture(e.pointerId); if (!pfDraft.age) ageStep(0); });
  num.addEventListener('pointermove', (e) => { if (sx === null) return; const k = Math.trunc((e.clientX - sx) / 14); if (k) { sx += k * 14; ageStep(k); } });
  num.addEventListener('pointerup', () => { sx = null; });
}
$('pf-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; pfTab = b.dataset.t; audio.click(); renderProfile(); });
$('pf-rand').addEventListener('click', () => { const v = pfDraft.look.voice; pfDraft.look = { ...randomAvatar(), voice: v ?? 1 }; audio.click(); renderProfile(); });
$('pf-back').addEventListener('click', () => { pfDraft = null; go('main'); });
$('pf-done').addEventListener('click', () => {
  const name = cleanName($('pf-name').value), age = Math.round(+pfDraft.age || 0);
  if (!name) { pfTab = 'you'; renderProfile(); toast(t('Your name'), t('Type the name your rivals will know you by'), 'bad'); $('pf-name').focus(); return; }
  if (!(age >= 4 && age <= 99)) { pfTab = 'you'; renderProfile(); toast(t('Your age'), t('Choose your age with − and +'), 'bad'); return; }
  const first = !settings.profile; settings.profile = { name, age, look: pfDraft.look }; save(); pfDraft = null;
  ads.init(age); updateMe(); audio.click();
  if (first) { settings.guide = 'tour'; save(); toast(`${t('Welcome')}, ${name}`, t('Here is a quick look around'), 'good'); }
  go('main');
});
$('m-me').addEventListener('click', () => { boot(); pfTab = 'you'; go('profile'); });
$('set-profile').addEventListener('click', () => { pfTab = 'you'; go('profile'); });
function updateMe() { const p = settings.profile; $('m-me').classList.toggle('hidden', !p); if (!p) return; $('m-me-face').innerHTML = avatarSVG(p.look, { mood: 'smile' }); $('m-me-name').textContent = p.name; }
updateMe();

/* ------------------------------ radio, intros and race drama ------------------------------ */
// (var: toast() can run before this point while the game starts up)
var comms = new Comms({ voice: cut.voice, voiceOn: () => settings.storyVoice !== '0', you: me, audio });
var fxEl = (() => {
  const d = document.createElement('div'); d.id = 'racefx'; d.setAttribute('data-noi18n', '');
  d.innerHTML = `<div id="bigcount"></div><div id="bigpop"></div><div id="titlecard"><small></small><b></b><span></span></div><div id="nosfx"></div>
    <div id="vs"><i class="bar t"></i><i class="bar b"></i><div class="vs-side vs-me"><i class="face"></i><b></b><small></small></div><div class="vs-mid"><em>VS</em><span></span></div><div class="vs-side vs-them"><i class="face"></i><b></b><small></small></div><button class="vs-skip">SKIP ›</button></div>`;
  document.body.appendChild(d); return d;
})();
const STREET_TITLES = /^(STREET SPRINT|PINK SLIP|HIGHWAY BATTLE|DRAG · ¼ MILE|DUEL ·)/;
const INTRO_TITLES = new Set(['POLIZEI · STREIFE', 'CANNONBALL', 'SPEDITION', 'DAILY RUN', 'CONVOY', 'BOUNTY HUNTER', 'FREIE FAHRT', 'LANDSTRASSE', 'DRIFT', 'TANDEM', 'TOUGE · NIGHT', 'GHOST-DUELL']);
// every toast passes here first: countdowns and mode titles become big screen graphics, and the radio hears about events
function showHook(title, sub, cls) {
  if (mode !== 'play') return false;
  if (/^[1-5]$/.test(title) || title === 'GO!' || title === 'GREEN!') { bigCount(title); return true; }
  if (run.time < 0.5 && STREET_TITLES.test(title) && STREET.has(variant)) return true;   // the VS card shows it
  if (title === 'HIGHWAY BATTLE' && variant === 'battle') return true;
  if (title === 'DRAG · ¼ MILE' && variant === 'drag') return true;
  if (run.time < 0.5 && (INTRO_TITLES.has(title) || (gameMode === 'track' && cls === 'good') || /^(HILL CLIMB|DRIFT BATTLE|DRIFT STAGE|CUP |WEEKLY)/.test(title))) { titleCard(title, sub); return true; }
  commsHear(title, cls);
  return false;
}
function commsHear(title, cls) {
  const n = /^NEAR MISS ×(\d)/.exec(title);
  if (n) { if (+n[1] >= 5) comms.react('combo'); else if (+n[1] === 2) comms.react('near'); return; }
  if (/ÜBERSCHLAG|TOTALSCHADEN/.test(title)) comms.react('wreck');
  else if (/UNFALLFLUCHT|HIT AND RUN/.test(title)) comms.react('crash');
  else if (/GEBLITZT/.test(title)) comms.react('flash');
  else if (/^(VERFOLGUNG|GROSSFAHNDUNG|BITTE FOLGEN|POLICE!)/.test(title)) comms.react('police');
  else if (/ENTKOMMEN|POLIZEI GIBT AUF/.test(title)) comms.react('escaped');
  else if (/FESTGENOMMEN/.test(title)) comms.react('busted');
  else if (/TARGET REACHED|MISSION COMPLETE/.test(title)) comms.react('target');
  else if (/NEUER REKORD|NEW BEST|GHOST BEATEN/.test(title)) comms.react('record');
  else if (/^DELIVERED/.test(title)) comms.react('deliver');
  else if (/^(CAREFUL!|COLLATERAL|DRIFT VERLOREN|HEY!)/.test(title)) comms.react('crash');
  else if (/^(EINSATZ!)/.test(title)) comms.react('police');
  else if (/^(ER GIBT AUF)/.test(title)) comms.react('busted');
  else if (/^(GOT AWAY)/.test(title)) comms.react('escaped');
  else if (/^(SHIFT COMPLETE!|MADE IT TO THE MEET|STAGE COMPLETE)/.test(title)) comms.react('win');
  else if (/^(CONVOY LOST|SUSPENDIERT|TANK LEER|TIME UP|AUSFAHRT VERPASST)/.test(title)) comms.react('lose');
  else if (/JUMP|FRÜHSTART|RED LIGHT/.test(title)) comms.react('red', { who: 'rival' });
  else if (/DRIFT|SLIDE/.test(title) && cls === 'good' && run.time > 3) comms.react('drift');
}
function bigCount(txt) {
  const el = $('bigcount'); el.textContent = txt === 'GREEN!' ? 'GO!' : txt; el.className = txt.length > 1 ? 'go' : 'n'; void el.offsetWidth; el.classList.add('show');
  if (txt.length > 1) haptic(40);
}
function bigPop(txt, kind = '') { const el = $('bigpop'); el.textContent = t(txt); el.className = kind; void el.offsetWidth; el.classList.add('show'); }
function titleCard(title, sub) {
  const el = $('titlecard'), m = /^(.*?) · (.*)$/.exec(t(title));
  el.querySelector('small').textContent = m ? m[1] : ''; el.querySelector('b').textContent = m ? m[2] : t(title); el.querySelector('span').textContent = sub ? t(sub) : '';
  el.className = ''; void el.offsetWidth; el.classList.add('show');
}
// who is on the radio in this run
function hostFor() {
  if (gameMode === 'track') return 'ole';
  if (variant === 'police' || variant === 'bounty') return 'adler';
  if (variant === 'convoy') return 'viper';
  if (variant === 'truck') return 'heike';
  if ((gameMode === 'land' && variant === 'drift') || variant === 'hill' || variant === 'attack') return 'mika';
  return 'jo';
}
var phone = new CityPhone({ t, euro, toast, hush: () => { comms.q.length = 0; comms.stop(); }, cast: (id) => ({ ...personOf(id) }), say: (p, text, mood) => comms.say(p, text, mood, 2), ring: (on) => audio.phoneRing?.(on), alarm: () => audio.alarmBell?.(), door: () => audio.thud?.(), pay: (n) => { career.earn(n); run.score += n; audio.bonus(); haptic([20, 30, 60]); } });
// a container opened in the harbour: what is in it brings a finder's fee, every new kind counts for the collection
function cargo(g) { audio.thud?.(); if (phone.busy && phone.kind === 'ship') return; const l = settings.cargo || (settings.cargo = []), neu = !l.includes(g.id); if (neu) { l.push(g.id); save?.(); } career.earn(g.pay); run.score += g.pay; audio.bonus(); haptic([20, 30, 60]); toast(t(g.name).toUpperCase(), `+${euro(g.pay)}${neu ? ` · ${t('new product')} ${l.length}/${GOODS.length}` : ''}`, 'good'); }
var cityMap = new CityMap({ t }); const openMap = () => { if (mode !== 'play' || course !== hamburg || !hamburg || cityMap.open || phone.ringing) return; for (const k in keys) keys[k] = false; cityMap.show(true, hamburg, jobs, veh, variant ? { busy: true, state: '', drop() {} } : phone); };
$('h-map').addEventListener('click', openMap);
var missionRun = new CityMission({ t, toast, say: (who, text, mood) => comms.say(personOf(who), text, mood, 2), door: () => audio.thud?.(), cash: () => audio.bonus() });
// where a drive in the city begins: at the mission's own place, or where the job starts
function cityStart() { const m = variant === 'story' && MISSIONS[driftKind]; return m ? m.start : startAt(variant, driftKind); }
const personOf = (id) => CAST[id] || RADIO_CAST[id];
function commsStart() {
  const h = hostFor(), street = STREET.has(variant) && run.rivals?.length, duelR = variant === 'duel' && duel.boss ? { name: duel.boss.name, crew: 'BOSS' } : null;
  const rival = street ? rivalPerson(run.rivals[0], CAST) : duelR ? rivalPerson(duelR, CAST) : null;
  comms.setup(h, personOf(h), rival); comms.quiet = variant === 'hill' || variant === 'attack';
  run.lastPos = 0; run.finalSaid = false; run.launched = false; run.goAt = null; run.slip = 0; run.slipSaid = false; run.leadSide = 0; run.slow = 0; run.intro = null;
  if (street && ['sprint', 'battle', 'drag'].includes(variant)) raceIntro(rival); else setTimeout(() => { if (mode === 'play' && run.time < 6) comms.react('start'); }, 1700);
}
// the start line: the camera sweeps round the cars, the VS card, the rival's trash talk, then the countdown
const INTRO_T = 5.2;
function raceIntro(rival) {
  const r = run.rivals[0], vs = $('vs'), you = me();
  vs.querySelector('.vs-me .face').innerHTML = avatarSVG(you.look, { mood: 'smirk' }); vs.querySelector('.vs-me b').textContent = you.name; vs.querySelector('.vs-me small').textContent = veh.spec.name;
  vs.querySelector('.vs-them .face').innerHTML = avatarSVG(rival.look, { ...rival.opts, mood: 'smirk' }); vs.querySelector('.vs-them b').textContent = r.name;
  vs.querySelector('.vs-them small').textContent = `${r.crew} · ${CARS.find((c) => c.id === r.car)?.name || ''}`;
  const kind = variant === 'drag' ? t('DRAG · ¼ MILE') : variant === 'battle' ? t('HIGHWAY BATTLE') : run.street?.pink ? `${t('PINK SLIP')} · ${t('winner keeps the car')}` : `${t('STREET SPRINT')} · ${run.rivals.length + 1} ${t('cars')} · ${(sprint.len || 4000) / 1000} km`;
  vs.querySelector('.vs-mid span').textContent = kind + (run.stake ? ` · ${euro(run.stake)}` : '');
  run.intro = { t: 0 }; document.body.classList.add('intro'); vs.className = 'show';
  if (variant === 'sprint') sprint.count += INTRO_T;
  setTimeout(() => { if (run.intro) comms.react('intro', { who: 'rival' }); }, 900);
}
fxEl.querySelector('.vs-skip').addEventListener('click', (e) => { e.stopPropagation(); if (run.intro) { const left = INTRO_T - run.intro.t; run.intro.t = INTRO_T; if (variant === 'sprint') sprint.count = Math.max(4.2, sprint.count - left); } });
function introEnd() { run.intro = null; document.body.classList.remove('intro'); $('vs').className = ''; }
const _iq = new THREE.Quaternion(), _iw = new THREE.Vector3(), _if = new THREE.Vector3();
function introCam() {
  const k = clamp(run.intro.t / INTRO_T, 0, 1), e = k * k * (3 - 2 * k);
  carMesh.getWorldPosition(_iw); carMesh.getWorldQuaternion(_iq); _if.set(0, 0, -1).applyQuaternion(_iq); _if.y = 0; _if.normalize();
  const a = 2.6 - e * 2.25, r = 7.2 - e * 2.2, sx = -_if.z, sz = _if.x;   // from the front quarter round to just behind
  camera.position.set(_iw.x - _if.x * Math.cos(a) * r + sx * Math.sin(a) * r, _iw.y + 0.9 + e * 0.9, _iw.z - _if.z * Math.cos(a) * r + sz * Math.sin(a) * r);
  camera.lookAt(_iw.x + _if.x * 1.2, _iw.y + 0.7, _iw.z + _if.z * 1.2); camera.fov = 40 + e * 10; camera.updateProjectionMatrix();
}
// positions, the last stretch, nitrous glow; the intro clock
function raceDrama(dt) {
  if (run.intro) { run.intro.t += dt; if (variant === 'battle') veh.vs = Math.max(veh.vs, 118 / KMH); if (run.intro.t >= INTRO_T) introEnd(); }
  $('nosfx').style.opacity = run.nosOn ? '1' : '0';
  run.farCd = Math.max(0, (run.farCd || 0) - dt);
  if (variant === 'convoy' && convoy.farT > 1.2 && !run.doneT && !run.farCd) { run.farCd = 6; comms.react('far', { prio: 2 }); }
  if (!STREET.has(variant) || run.doneT || run.wreckT > 0) return;
  launchCheck(); slipstream(dt);
  let pos = 0, final = false;
  if (variant === 'sprint' && sprint.count <= 0 && !sprint.done) { pos = sprint.pos; final = (sprint.C.loc.along - sprint.d0) / sprint.len > 0.85; }
  if (variant === 'battle' && battle.started && battle.count <= 0) { const side = battle.gap > 8 ? 1 : battle.gap < -8 ? -1 : run.leadSide; pos = side > 0 ? 1 : side < 0 ? 2 : 0; run.leadSide = side; final = Math.abs(battle.gap) > 300 || battle.time > 150; }
  if (variant === 'drag' && drag.phase === 'run') { const R = drag.rv, d = (veh.s - drag.s0) / PACE; pos = d > R.d + 1 ? 1 : d < R.d - 1 ? 2 : 0; final = d > 402.3 * 0.8; }
  if (run.goAt == null || run.time - run.goAt < 1.5) { if (pos) run.lastPos = pos; pos = 0; }   // the launch shuffle is not news
  if (pos && run.lastPos && pos !== run.lastPos) {
    if (pos < run.lastPos) { bigPop(pos === 1 ? 'P1' : `P${pos}`, 'good'); audio._burst?.({ dur: 0.35, type: 'bandpass', f0: 600, f1: 2600, q: 0.8, gain: 0.25 }); if (pos === 1) { if (!comms.react('lost', { who: 'rival' })) comms.react('lead'); } }
    else { bigPop(`P${pos}`, 'bad'); if (run.lastPos === 1) { if (!comms.react('lead', { who: 'rival' })) comms.react('lost'); } }
  }
  if (pos) run.lastPos = pos;
  if (final && !run.finalSaid) { run.finalSaid = true; bigPop(variant === 'battle' ? (battle.gap > 0 ? 'ALMOST GONE' : 'HE IS GETTING AWAY') : 'FINAL STRETCH', 'neon'); comms.react('final', { who: run.lastPos === 1 ? 'host' : 'rival' }); }
}
// a perfect start: on the throttle within a third of a second of GO pays a shove and some nitrous; too late is a bog-down
function launchCheck() {
  const going = variant === 'sprint' ? sprint.count <= 0 : variant === 'drag' ? drag.phase === 'run' : false;
  if (!going) { if (variant !== 'battle') { run.goAt = null; run.launched = false; } else if (battle.count <= 0 && battle.started) run.goAt ??= run.time; return; }
  if (run.launched) return; run.goAt ??= run.time;
  if (input.throttle > 0.5) {
    run.launched = true; const late = run.time - run.goAt;
    if (late < 0.35) { bigPop('PERFECT START', 'good'); veh.vs += 2.5; if (nosHave()) run.nos = Math.min(1, (run.nos ?? 1) + 0.25); haptic([20, 30, 40]); audio.bonus(); }
    else if (late < 0.7) bigPop('GOOD START', '');
  }
}
// slipstream: tucked in behind a rival at speed, the air gets thin; the nitrous fills and the car pulls
function slipstream(dt) {
  if (veh.speed * KMH < 90) { run.slip = 0; return; }
  let tow = false;
  const others = variant === 'sprint' ? sprint.cars : variant === 'battle' && battle.c && !battle.c.gone ? [battle.c] : [];
  const L = course?.loc;
  for (const b of others) { const ds = variant === 'sprint' ? b.d - L.along : (b.s - veh.s) / PACE, dx = variant === 'sprint' ? Math.abs(b.lat - L.lat) : Math.abs(b.x - veh.x); if (ds > 4 && ds < 28 && dx < 1.6) { tow = true; break; } }
  if (!tow) { run.slip = Math.max(0, (run.slip || 0) - dt * 2); return; }
  run.slip = (run.slip || 0) + dt;
  if (run.slip > 0.6) { veh.vs += dt * 1.6; if (nosHave()) run.nos = Math.min(1, (run.nos ?? 1) + dt * 0.08); if (!run.slipSaid) { run.slipSaid = true; bigPop('SLIPSTREAM', 'neon'); } }
  if (run.slip > 4) run.slipSaid = false;
}
// the finish: a photo finish slows time; the rival has something to say
function raceFinish(m) {
  let close = false;
  if (variant === 'sprint') close = sprint.cars.some((b) => Math.abs(b.d - sprint.C.loc.along) < 15);
  if (variant === 'drag' && drag.et && drag.rET) close = Math.abs(drag.et - drag.rET) < 0.15;
  if (close) { run.slow = 1.2; bigPop('PHOTO FINISH', 'neon'); }
  else bigPop(m.win ? 'WINNER' : run.street?.pink ? 'CAR LOST' : 'BEATEN', m.win ? 'good' : 'bad');
  comms.react(m.win ? 'lose' : 'win', { who: 'rival', prio: 3 });
  const said = comms.cur; run.rivalLine = said && said.person === comms.people.rival ? { person: said.person, text: said.text, mood: said.mood } : null;
}
function rivalQuote() {
  const el = $('o-rival'), q = run.rivalLine; el.classList.toggle('hidden', !q || !STREET.has(variant)); if (!q) return;
  el.innerHTML = `<i class="face">${avatarSVG(q.person.look, { ...q.person.opts, mood: q.mood })}</i><div><b>${esc(q.person.name)}</b><small>“${esc(q.text)}”</small></div>`;
  run.rivalLine = null;
}
const TUNE_LABEL = { intake: 'INTAKE + EXHAUST', ecu: 'ECU REMAP', turbo: 'TURBO KIT', gearbox: 'SHORT GEARBOX', weight: 'LIGHTER', tyres: 'TYRES', brakes: 'BRAKES' };
function updateGarageUI() {
  const s = veh.spec; if (!s || !carMesh) return; const ci = settings.colors[s.id] || 0;
  $('g-index').textContent = `${GARAGE_ORDER.indexOf(settings.car) + 1} / ${CARS.length}`; $('g-name').textContent = s.name; $('g-sub').textContent = s.sub; $('g-engine').textContent = s.engine;
  $('g-ps').textContent = s.ps; $('g-vmax').textContent = s.vmax; $('g-acc').textContent = s.zeroTo100.toFixed(1);
  $('g-b1').style.width = (s.vmax / 440 * 100) + '%'; $('g-b2').style.width = clamp((16 - s.zeroTo100) / 13.6 * 100, 6, 100) + '%'; $('g-b3').style.width = clamp((s.grip - 0.72) / 0.48 * 100, 10, 100) + '%';
  const box = $('g-colors'); box.innerHTML = '';
  s.colors.forEach((c, i) => { const b = document.createElement('button'); b.style.background = '#' + c.toString(16).padStart(6, '0'); if (i === ci) b.className = 'on';
    const have = career.paintOwned(s.id, i); if (!have) { b.classList.add('locked'); b.title = euro(PAINT_PRICE); }
    b.onclick = () => { if (!have) { if (!career.owns(s.id) || !career.buyPaint(s.id, i)) { toast(career.owns(s.id) ? 'Not enough money' : 'LOCKED · ' + euro(priceOf(s.id)), euro(PAINT_PRICE), 'bad'); return; } toast('New paint', '−' + euro(PAINT_PRICE), 'good'); }
      settings.colors[s.id] = i; save(); if (settings.clubLook?.paint) { settings.clubLook.paint = false; save(); setCar(settings.car); } else { setCarColor(carMesh, s, i); updateGarageUI(); } audio.click(); }; box.appendChild(b); });
  // upgrades
  const tb = $('g-tune'); tb.innerHTML = ''; const tn = career.tuneOf(s.id);
  for (const part of TUNE_PARTS) {
    const lvl = tn[part], top = tuneMax(part), b = document.createElement('button'), max = lvl >= top, price = max ? 0 : tunePrice(s.id, part, lvl), lab = TUNE_LABEL[part];
    b.innerHTML = `<b>${t(lab)}</b><i>${'●'.repeat(lvl)}${'○'.repeat(top - lvl)}</i><small>${max ? t('MAX') : euro(price)}</small>`;
    b.disabled = max || !career.owns(s.id); b.className = 'tune';
    b.onclick = () => { boot(); const before = veh.spec; if (!career.buyTune(s.id, part)) { toast('Not enough money', euro(price), 'bad'); return; }
      setCar(settings.car); const a = veh.spec;
      toast(t(lab) + ' ' + '●'.repeat(lvl + 1), `${a.ps} PS · 0–100 ${a.zeroTo100.toFixed(1)} s · ${a.vmax} km/h · −${euro(price)}`, 'good'); audio.bonus(); };
    tb.appendChild(b);
  }
  // styling: rims, wing, livery (bought once per car, then free to switch)
  const sb = $('g-style'); sb.innerHTML = ''; const sty = career.styleOf(s.id);
  for (const [key, names, lab] of [['rim', RIM_STYLES, 'RIMS'], ['wing', WING_STYLES, 'WING'], ['liv', LIVERIES, 'LIVERY'], ['roof', ROOF_STYLES, 'ROOF'], ['neon', NEON_STYLES, 'NEON'], ['nos', NOS_STYLES, 'NITROUS']]) {
    const row = document.createElement('div'); row.className = 'srow'; const l = document.createElement('span'); l.textContent = t(lab); row.appendChild(l);
    names.forEach((n, i) => {
      const b = document.createElement('button'), have = career.ownsStyle(s.id, key, i); b.className = 'chip' + (sty[key] === i ? ' on' : '');
      b.innerHTML = `${t(n)}${have ? '' : `<small data-noi18n>${euro(STYLE_PRICE[key])}</small>`}`; b.disabled = !career.owns(s.id);
      b.onclick = () => { boot(); if (sty[key] === i) return;
        if (!career.setStyle(s.id, key, i)) { toast('Not enough money', euro(STYLE_PRICE[key]), 'bad'); return; }
        if (!have) toast(t(n), '−' + euro(STYLE_PRICE[key]), 'good'); audio.click(); setCar(settings.car); };
      row.appendChild(b);
    });
    sb.appendChild(row);
  }
  // the club's look (free once the club rank opens it): paint, livery, rims
  if (camp.club) {
    const c = camp.club, rk = camp.rank, row = document.createElement('div'); row.className = 'srow club-row'; row.style.setProperty('--club', c.hex);
    const l = document.createElement('span'); l.textContent = t('CLUB'); row.appendChild(l);
    for (const [key, lab, need] of [['paint', 'PAINT', 1], ['liv', 'LIVERY', 2], ['rims', 'RIMS', 3]]) {
      const b = document.createElement('button'), open = rk >= need, on = open && !!settings.clubLook?.[key]; b.className = 'chip' + (on ? ' on' : '') + (open ? '' : ' locked');
      b.innerHTML = `${t(lab)}${open ? '' : `<small>🔒 ${t(CLUB_RANKS[need].name)}</small>`}`; b.disabled = !open || !career.owns(s.id);
      b.onclick = () => { boot(); settings.clubLook = { ...(settings.clubLook || {}), [key]: !on }; save(); audio.click(); setCar(settings.car); };
      row.appendChild(b);
    }
    sb.appendChild(row);
  }
  // drift setup (free, for every car): steering lock, handbrake bite, how loose the rear is
  for (const [key, lab, names] of [['lock', 'LOCK', ['Less', 'Std', 'More']], ['hb', 'HANDBRAKE', ['Soft', 'Std', 'Hard']], ['rear', 'REAR', ['Grippy', 'Std', 'Loose']]]) {
    const row = document.createElement('div'); row.className = 'srow drift-setup'; const l = document.createElement('span'); l.textContent = t(lab); row.appendChild(l);
    const cur = settings.driftTune?.[key] || 0;
    names.forEach((n, i) => { const b = document.createElement('button'); b.className = 'chip' + (cur === i - 1 ? ' on' : ''); b.textContent = t(n);
      b.onclick = () => { boot(); settings.driftTune = { ...(settings.driftTune || {}), [key]: i - 1 }; save(); audio.click(); updateGarageUI(); }; row.appendChild(b); });
    if (key === 'lock') { const h = document.createElement('div'); h.className = 'tiny'; h.textContent = t('DRIFT SETUP'); sb.appendChild(h); }
    sb.appendChild(row);
  }
  const own = career.owns(s.id), price = priceOf(s.id), drive = $('g-drive');
  drive.textContent = own ? t('DRIVE') : t((settings.money >= price ? 'BUY · ' : 'LOCKED · ') + euro(price));
  drive.classList.toggle('primary', own || settings.money >= price); $('g-test').classList.toggle('hidden', own); $('g-money').textContent = euro(settings.money);
  if (own) { settings.lastCar = settings.car; save(); }
  updateMainUI();
  // service: new tyres (wear is kept per car)
  { const wr = settings.wear?.[s.id] || 0, price = Math.max(50, Math.round(wr * 600 / 10) * 10), b = document.createElement('button'); b.className = 'tune';
    b.innerHTML = `<b>${t('SERVICE')}</b><i data-noi18n>${t('TYRES')} ${Math.round((1 - wr) * 100)}%</i><small data-noi18n>${wr < 0.02 ? t('as new') : euro(price)}</small>`;
    b.onclick = () => { if (wr < 0.02) return; if (!career.spend(price)) { toast('Not enough money', euro(price), 'bad'); return; } settings.wear[s.id] = 0; save(); toast('NEW TYRES', s.name, 'good'); audio.click(); updateGarageUI(); };
    tb.appendChild(b); }
}
// visible damage; a holed radiator steams from under the bonnet
function showDamage() { const u = carMesh?.userData?.dmg; if (!u) return;
  if (mode === 'play' && veh.damage > 55 && !veh.spec.special && Math.random() < 0.12 + (veh.damage - 55) / 200) { const f = veh.L * 0.32; fx.puff(veh.x + Math.sin(veh.psi) * f, 0.95, veh.s + Math.cos(veh.psi) * f, veh.vx * 0.9, veh.vs * 0.9, 1, veh.damage > 80, 0.8); }
  u.value = mode === 'play' || mode === 'over' || mode === 'paused' || mode === 'replay' ? Math.min(1, veh.damage / 100) : 0; }
$('g-drive').onclick = () => { boot(); const s = veh.spec;
  if (career.owns(s.id)) { go('play'); return; }
  if (career.buyCar(s.id)) { toast('Unlocked!', s.name, 'good'); audio.bonus(); updateGarageUI(); if (career.st.owned.length >= 8) games.unlock('collector'); }
  else toast('Not enough money', euro(priceOf(s.id)), 'bad'); };
// showroom: a minute on the Autobahn in a car you don't own yet, as it comes from the factory
$('g-test').onclick = () => { boot(); const s = veh.spec; if (career.owns(s.id)) return;
  testFrom = settings.car; meetCar = { i: settings.car, tune: {}, ci: settings.colors[s.id] || 0, style: {}, test: true };
  gameMode = 'autobahn'; variant = ''; careerEv = null; go('play'); };
$('g-prev').onclick = () => { stepCar(-1); audio.click(); }; $('g-next').onclick = () => { stepCar(1); audio.click(); };
const rev = $('g-rev'); rev.addEventListener('pointerdown', () => { boot(); revHeld = true; }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) rev.addEventListener(ev, () => { revHeld = false; });
let dragging = false, dragX = 0;
addEventListener('pointerdown', (e) => { if (mode === 'garage' && !e.target.closest('.panel')) { dragging = true; dragX = e.clientX; } });
addEventListener('pointerup', () => { dragging = false; }); addEventListener('pointercancel', () => { dragging = false; });
addEventListener('pointermove', (e) => { if (dragging) { const dx = e.clientX - dragX; dragX = e.clientX; orbit -= dx * 0.008; orbitV = -dx * 0.3; } });

// photo mode (from the pause menu): the world stays frozen, the camera orbits the car; drag to turn, pinch or wheel to zoom
const photo = { on: false, yaw: 0, pitch: 0.25, dist: 7, pts: new Map(), pinch: 0 };
function startPhoto() {
  photo.on = true; photo.yaw = (course ? veh.psi : view.camYaw) + 0.6; photo.pitch = 0.22; photo.dist = Math.max(5.5, veh.L * 1.25);
  show(null); $('photo').classList.remove('hidden'); document.body.classList.add('photomode'); phApply();
}
function endPhoto() { if (!photo.on) return; photo.on = false; photo.pts.clear(); $('photo').classList.add('hidden'); document.body.classList.remove('photomode'); phApply(); }
function photoCam() {
  carMesh.getWorldPosition(_v); _v.y += Math.min(1.6, veh.spec.body.H * 0.4);
  const cp = Math.cos(photo.pitch);
  camera.position.set(_v.x + Math.sin(photo.yaw) * cp * photo.dist, _v.y + Math.sin(photo.pitch) * photo.dist, _v.z + Math.cos(photo.yaw) * cp * photo.dist);
  if (camera.position.y < 0.3) camera.position.y = 0.3;
  camera.lookAt(_v); cockpit.setVisible(false);
  if (camera.near !== 0.3 || camera.fov !== viewFov(55)) { camera.near = 0.3; camera.fov = viewFov(55); camera.updateProjectionMatrix(); }
}
// filters and frames: the live view gets a CSS filter and an overlay, the saved picture is drawn the same way
const PH_FILTERS = [['NONE', ''], ['B&W', 'grayscale(1) contrast(1.1)'], ['VINTAGE', 'sepia(0.55) contrast(1.05) saturate(0.85)'], ['VIVID', 'saturate(1.5) contrast(1.12)'], ['NOIR', 'grayscale(1) contrast(1.55) brightness(0.9)'], ['FROST', 'hue-rotate(-12deg) saturate(0.7) brightness(1.08)']];
const PH_FRAMES = ['NONE', 'CINEMA', 'CLASSIC', 'POLAROID', 'XMAS'];
const phSet = { f: 0, fr: 0 };
function phApply() { canvas.style.filter = photo.on ? PH_FILTERS[phSet.f][1] : ''; const fr = PH_FRAMES[phSet.fr]; $('ph-letter').className = photo.on && fr !== 'NONE' ? fr.toLowerCase() : '';
  $('ph-filter').querySelector('small').textContent = PH_FILTERS[phSet.f][0]; $('ph-frame').querySelector('small').textContent = fr; }
function photoImage() {
  render(); const W = canvas.width, H = canvas.height, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.filter = PH_FILTERS[phSet.f][1] || 'none'; g.drawImage(canvas, 0, 0); g.filter = 'none';
  const fr = PH_FRAMES[phSet.fr], k = H / 720, cap = `AUTOBAHN RUSH · ${veh.spec.name} · ${new Date().toLocaleDateString('en-GB')}`;
  if (fr === 'CINEMA') { g.fillStyle = '#000'; g.fillRect(0, 0, W, H * 0.09); g.fillRect(0, H * 0.91, W, H * 0.09); g.fillStyle = '#ddd'; g.font = `600 ${14 * k}px system-ui`; g.textAlign = 'right'; g.fillText(cap, W - 20 * k, H - H * 0.035); }
  else if (fr === 'CLASSIC') { g.strokeStyle = '#f4f2ea'; g.lineWidth = 28 * k; g.strokeRect(0, 0, W, H); g.strokeStyle = '#2a2a2a'; g.lineWidth = 3 * k; g.strokeRect(14 * k, 14 * k, W - 28 * k, H - 28 * k); }
  else if (fr === 'POLAROID') { g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, 12 * k); g.fillRect(0, 0, 12 * k, H); g.fillRect(W - 12 * k, 0, 12 * k, H); g.fillRect(0, H - 64 * k, W, 64 * k); g.fillStyle = '#333'; g.font = `italic 600 ${22 * k}px Georgia, serif`; g.textAlign = 'center'; g.fillText(cap, W / 2, H - 24 * k); }
  else if (fr === 'XMAS') { g.strokeStyle = '#b3122c'; g.lineWidth = 28 * k; g.strokeRect(0, 0, W, H); g.strokeStyle = '#1d6a3a'; g.lineWidth = 10 * k; g.strokeRect(14 * k, 14 * k, W - 28 * k, H - 28 * k); g.fillStyle = '#fff'; g.font = `${20 * k}px system-ui`;
    for (let x = 30 * k; x < W; x += 90 * k) { g.fillText('❄', x, 10 * k + 10 * k); g.fillText('❄', x + 45 * k, H - 2 * k); } g.fillStyle = '#ffd34a'; g.font = `800 ${22 * k}px system-ui`; g.textAlign = 'center'; g.fillText('FROHE WEIHNACHTEN', W / 2, H - 34 * k); }
  return c;
}
// the gallery: small copies of the last 12 photos, kept on this device
const GAL_KEY = 'autobahn-rush-gallery';
function galLoad() { try { return JSON.parse(localStorage.getItem(GAL_KEY)) || []; } catch { return []; } }
function galAdd(c) { const t = document.createElement('canvas'); t.width = 640; t.height = Math.round(640 * c.height / c.width); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
  let list = galLoad(); list.unshift({ d: t.toDataURL('image/jpeg', 0.8), at: Date.now(), car: veh.spec.name }); list = list.slice(0, 12);
  for (;;) { try { localStorage.setItem(GAL_KEY, JSON.stringify(list)); break; } catch { if (list.length <= 1) break; list.pop(); } } }
let galSel = -1;
function galShow() { const list = galLoad(), g = $('gal-grid'); g.innerHTML = ''; $('gal-empty').classList.toggle('hidden', list.length > 0); $('gal-view').classList.add('hidden'); g.classList.remove('hidden');
  list.forEach((p, i) => { const im = document.createElement('img'); im.src = p.d; im.alt = p.car; im.onclick = () => { galSel = i; $('gal-img').src = p.d; $('gal-view').classList.remove('hidden'); g.classList.add('hidden'); }; g.appendChild(im); });
  $('gallery').classList.remove('hidden'); }
$('gal-close').onclick = () => { audio.click(); $('gallery').classList.add('hidden'); };
$('gal-back').onclick = () => { audio.click(); galShow(); };
$('gal-save').onclick = () => { const p = galLoad()[galSel]; if (p) saveImage(p.d, 'gallery'); };
$('gal-del').onclick = () => { const list = galLoad(); list.splice(galSel, 1); try { localStorage.setItem(GAL_KEY, JSON.stringify(list)); } catch { /* full */ } audio.click(); galShow(); };
$('ph-filter').onclick = (e) => { e.stopPropagation(); phSet.f = (phSet.f + 1) % PH_FILTERS.length; audio.click(); phApply(); };
$('ph-frame').onclick = (e) => { e.stopPropagation(); phSet.fr = (phSet.fr + 1) % PH_FRAMES.length; if (PH_FRAMES[phSet.fr] === 'XMAS' && !xmasOn()) phSet.fr = 0; audio.click(); phApply(); };
$('ph-gallery').onclick = (e) => { e.stopPropagation(); audio.click(); galShow(); };
function savePhoto() { const c = photoImage(); galAdd(c); saveImage(c.toDataURL('image/jpeg', 0.92)); }
// the best drift of the run as a picture: frames are grabbed (small) while a big slide is on, and the
// one from the drift that became the run's best is kept; the results screen saves it with the score on it
const dshot = { pend: null, best: null, want: false, t: 0, pmeta: null, meta: null };
function grabFrame(c) { c = c || document.createElement('canvas'); c.width = 960; c.height = Math.round(960 * canvas.height / Math.max(1, canvas.width)); c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height); return c; }
function driftPhoto() {
  const src = dshot.best, m = dshot.meta; if (!src || !m) return;
  const c = document.createElement('canvas'); c.width = 1280; c.height = Math.round(1280 * src.height / src.width); const g = c.getContext('2d'), W = c.width, H = c.height;
  g.drawImage(src, 0, 0, W, H); const gr = g.createLinearGradient(0, H * 0.62, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.78)'); g.fillStyle = gr; g.fillRect(0, H * 0.62, W, H * 0.38);
  const F = '"DIN Alternate","Bahnschrift","Roboto Condensed","Arial Narrow",Arial,sans-serif'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#ffd60a'; g.font = `700 26px ${F}`; g.fillText(t('BEST DRIFT'), 48, H - 132);
  g.fillStyle = '#fff'; g.font = `800 88px ${F}`; g.fillText('+' + Math.round(m.pts).toLocaleString('en'), 44, H - 52);
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = `600 28px ${F}`; g.fillText(`${Math.round(m.deg)}° · ${Math.round(m.kmh)} km/h · ${veh.spec.name}`, 48, H - 18);
  g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = `800 34px ${F}`; g.fillText('AUTOBAHN', W - 40, H - 52); g.fillStyle = '#ffd60a'; g.font = `700 20px ${F}`; g.fillText('R U S H', W - 40, H - 24);
  saveImage(c.toDataURL('image/jpeg', 0.92), 'Drift');
}
function saveImage(data, tag = '') {
  const name = 'AutobahnRush-' + (tag ? tag + '-' : '') + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.jpg';
  const shot = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.PhotoSave : null;
  if (shot) shot.save({ data, name }).then((r) => toast(t('PHOTO SAVED'), r?.where || 'Pictures', 'good')).catch(() => toast(t('PHOTO FAILED'), '', 'bad'));
  else { const a = document.createElement('a'); a.href = data; a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast(t('PHOTO SAVED'), name, 'good'); }
  audio.bonus(); flashPhoto();
}
function flashPhoto() { const f = $('photo-flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
$('photo-save').onclick = (e) => { e.stopPropagation(); savePhoto(); };
// replay of the last seconds, from the results screen
function replayMeshes() {
  const out = [], near = (s) => Math.abs(s - veh.s) < 320;
  if (!course) { for (const c of traffic.cars) if (near(c.s)) out.push(c.mesh); }
  else if (course === country || course === hamburg) { for (const c of course.cars) if (c.mesh && Math.hypot(c.mesh.position.x - veh.x, -c.mesh.position.z - veh.s) < 320) out.push(c.mesh); }
  else for (const c of track.npcs || []) if (c.mesh?.parent) out.push(c.mesh);
  return out;
}
function startReplay() {
  if (mode !== 'over' || !replay.start(rig, world.s)) { toast(t('NO REPLAY'), '', ''); return; }
  mode = 'replay'; show(null); cockpit.setVisible(false); $('replay').classList.remove('hidden'); document.body.classList.add('photomode');
  photo.yaw = veh.psi + Math.PI + 0.6; photo.pitch = 0.25; photo.dist = Math.max(6, veh.L * 1.4); replayCam(0);
}
function endReplay() { replay.stop(); photo.on = false; photo.pts.clear(); $('replay').classList.add('hidden'); document.body.classList.remove('photomode'); mode = 'over'; show('over'); }
function replayCam(d) { replay.cam = (replay.cam + d + CAMS.length) % CAMS.length; replay.camPos = null; replay.tv = null; photo.on = CAMS[replay.cam] === 'FREE'; setText('rp-cam', '🎥 ' + t(CAMS[replay.cam])); $('replay').classList.toggle('free', photo.on); }
function replayPause() { if (replay.paused && replay.t >= replay.length - 0.05) replay.t = 0; replay.paused = !replay.paused; }
function updateReplayUI() {
  setText('rp-play', replay.paused ? '▶' : '❚❚'); setText('rp-speed', replay.speed === 1 ? '1×' : replay.speed === 0.5 ? '½×' : '¼×');
  $('rp-bar').style.width = (replay.t / Math.max(0.1, replay.length - 1 / 30)) * 100 + '%';
}
$('o-replay').onclick = (e) => { e.stopPropagation(); startReplay(); };
$('o-dphoto').onclick = (e) => { e.stopPropagation(); driftPhoto(); };
$('rp-close').onclick = (e) => { e.stopPropagation(); endReplay(); };
$('rp-cam').onclick = (e) => { e.stopPropagation(); replayCam(1); };
$('rp-play').onclick = (e) => { e.stopPropagation(); replayPause(); };
$('rp-restart').onclick = (e) => { e.stopPropagation(); replay.t = 0; replay.paused = false; };
$('rp-speed').onclick = (e) => { e.stopPropagation(); replay.speed = replay.speed === 1 ? 0.5 : replay.speed === 0.5 ? 0.25 : 1; };
$('h-pause').onclick = (e) => { e.stopPropagation(); if (mode === 'play') go('pause'); };
$('photo-close').onclick = (e) => { e.stopPropagation(); go('pause'); };
addEventListener('pointerdown', (e) => { if (photo.on && !e.target.closest('button')) photo.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { photo.pts.delete(e.pointerId); photo.pinch = 0; });
addEventListener('pointermove', (e) => {
  const p = photo.on && photo.pts.get(e.pointerId); if (!p) return;
  if (photo.pts.size >= 2) {
    p.x = e.clientX; p.y = e.clientY; const [a, b] = [...photo.pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (photo.pinch) photo.dist = clamp(photo.dist * photo.pinch / d, 3, 30); photo.pinch = d; return;
  }
  photo.yaw -= (e.clientX - p.x) * 0.008; photo.pitch = clamp(photo.pitch + (e.clientY - p.y) * 0.006, 0.02, 1.35); p.x = e.clientX; p.y = e.clientY;
});
addEventListener('wheel', (e) => { if (photo.on) photo.dist = clamp(photo.dist * (1 + Math.sign(e.deltaY) * 0.1), 3, 30); }, { passive: true });

let musicSel = 0, confirmDel = null;   // { i, until }: a delete waiting for its second click
function updateRadioUI(info) {
  info = info || audio.radio?.info; if (!info) return;
  $('mu-station').textContent = t(info.station) + (info.freq ? ' · ' + info.freq : ''); $('mu-track').textContent = info.title || '—'; $('mu-artist').textContent = info.artist;
  for (const b of document.querySelectorAll('#mu-stations button')) b.classList.toggle('on', +b.dataset.i === audio.radio.station);
  if (mode !== 'play' && !$('s-music').classList.contains('hidden')) renderTracks();
  updateMainUI();
}
function updateMusicUI() {
  const box = $('mu-stations'); box.innerHTML = '';
  STATIONS.forEach((s, i) => { const b = document.createElement('button'); b.dataset.i = i; b.classList.toggle('sel', i === musicSel);
    b.innerHTML = `<em>${s.freq}</em><span>${s.name}</span><small>${s.genre}</small>`;
    b.onclick = async () => { await boot(); musicSel = i; audio.radio.setStation(i); audio.tuning(); updateMusicUI(); }; box.appendChild(b); });
  renderTracks(); updateRadioUI();
}
// the track list of the selected station: play, remove (built-in tracks can be restored; your own files are deleted)
function renderTracks() {
  const st = STATIONS[musicSel], list = $('mu-tracks'), hidden = settings.hidden[st.id] || [], r = audio.radio;
  $('mu-tracks-title').textContent = st.user ? 'MEINE MUSIK · YOUR FILES' : `${st.name} · TRACKS`;
  $('mu-user-tools').classList.toggle('hidden', !st.user);
  list.innerHTML = '';
  const rows = st.user ? (r ? r.user.list.map((t, i) => ({ i, title: t.name, artist: 'Your file' })) : []) : st.tracks.map((t, i) => ({ i, title: t[0], artist: t[1], off: hidden.includes(i) }));
  if (!rows.length) { const e = document.createElement('div'); e.className = 'muted small'; e.textContent = st.user ? 'No files yet. Add your own music below.' : ''; list.appendChild(e); }
  for (const row of rows) {
    const d = document.createElement('div'); d.className = 'trk' + (row.off ? ' off' : '') + (r && r.station === musicSel && r.track === row.i ? ' on' : '');
    const play = document.createElement('button'); play.className = 'ic'; play.textContent = '▶'; play.title = 'Play'; play.disabled = !!row.off;
    play.onclick = async () => { await boot(); audio.radio.setStation(musicSel, row.i); };
    const name = document.createElement('span'); name.innerHTML = `<b></b><small></small>`; name.querySelector('b').textContent = row.title; name.querySelector('small').textContent = row.artist;
    const x = document.createElement('button'), sure = st.user && confirmDel && confirmDel.i === row.i && confirmDel.until > performance.now();
    x.className = 'ic del' + (sure ? ' sure' : ''); x.textContent = sure ? 'DELETE?' : row.off ? '↺' : '✕'; x.title = st.user ? 'Delete this file' : row.off ? 'Put back' : 'Remove from rotation';
    x.onclick = async () => {
      await boot();
      if (st.user) { if (!(confirmDel && confirmDel.i === row.i && confirmDel.until > performance.now())) { confirmDel = { i: row.i, until: performance.now() + 3000 }; renderTracks(); setTimeout(() => { if (confirmDel && confirmDel.until <= performance.now()) { confirmDel = null; renderTracks(); } }, 3100); return; }
        confirmDel = null; const playing = audio.radio.station === musicSel && audio.radio.track === row.i; await audio.radio.user.remove(row.i);
        if (playing) audio.radio.setStation(musicSel); else if (audio.radio.station === musicSel && audio.radio.track > row.i) audio.radio.track--; }
      else { const h = settings.hidden[st.id] || (settings.hidden[st.id] = []); if (row.off) h.splice(h.indexOf(row.i), 1); else h.push(row.i); save(); audio.radio.hidden = settings.hidden; audio.radio.refresh(); }
      renderTracks();
    };
    d.append(play, name, x); list.appendChild(d);
  }
  const removed = hidden.length;
  $('mu-restore').classList.toggle('hidden', st.user || !removed); $('mu-restore').textContent = `RESTORE ${removed} REMOVED`;
}
$('mu-restore').onclick = () => { delete settings.hidden[STATIONS[musicSel].id]; save(); if (audio.radio) { audio.radio.hidden = settings.hidden; audio.radio.refresh(); } renderTracks(); };
$('mu-prev').onclick = () => audio.radio?.next(-1); $('mu-next').onclick = () => audio.radio?.next(1); $('mu-off').onclick = () => audio.radio?.stop();
$('mu-files').addEventListener('change', async (e) => { await boot(); await audio.radio.user.add([...e.target.files]); e.target.value = ''; musicSel = STATIONS.findIndex((s) => s.user); audio.radio.setStation(musicSel, Math.max(0, audio.radio.user.list.length - 1)); updateMusicUI(); });

function applyAudioSettings() { audio.vol = { master: settings.master / 100, music: settings.music / 100, engine: settings.engine / 100, sfx: settings.sfx / 100 }; audio.applyVolumes(); }
// the season by the real date: snow on the fields in winter, golden leaves in autumn (the roads stay clear)
function season() { if (settings.seasons === '0') return 'summer'; const m = new Date().getMonth(); return m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn'; }
function applySeason() { const se = season(); world.decorSnow = se === 'winter' && !VIEW.city ? 0.72 : 0; if (VIEW.city) world.uSnow.value = 0; world.leafMat?.color.setHex(se === 'autumn' ? 0xffa860 : se === 'spring' ? 0xd8ffd0 : 0xffffff); document.body.classList.toggle('xmas', xmasOn()); }
function applyWorldSettings() { sky.setTimeMode(settings.time); sky.setWeatherMode(settings.weather); traffic.density = +settings.traffic; applySeason(); if (VIEW.city) cityCycle(true); }
$('set-bench').onclick = () => { boot(); benchStart(); };
for (const el of document.querySelectorAll('[data-set]')) {
  const k = el.dataset.set; el.value = settings[k];
  el.addEventListener('input', () => { settings[k] = el.type === 'range' ? +el.value : el.value; save(); applyAudioSettings(); applyWorldSettings(); applyControls(); if (k === 'quality') setupQuality(); if (k === 'lang') { applyLang(resolveLang(settings.lang)); updateMainUI(); updateGarageUI(); updateMusicUI(); } });
}

/* ------------------------------ weather events ------------------------------ */
// on the open road (dynamic weather only): a warning, then a storm or a fog bank for 40-70 s, then it clears.
// Getting through pays, more if the car came out clean.
const wev = { phase: 'idle', t: 60, kind: '', prev: 'clear', dmg: 0, d0: 0 };
const runDist = () => (course ? run.dist || 0 : veh.s / PACE);
function wevStop() { if (wev.phase === 'on') { sky.setWeatherMode(settings.weather); sky.setWeather(wev.prev); } wev.phase = 'idle'; wev.t = 60 + Math.random() * 60; }
function weatherEvents(dt) {
  if (settings.wevents === '0' || settings.weather !== 'dynamic' || skyForced || run.daily || gameMode === 'track' || variant === 'attack' || variant === 'hill' || (variant === 'drift' && driftKind) || veh.wrecked) return;
  wev.t -= dt;
  if (wev.phase === 'idle' && wev.t <= 0) {
    if (['rain', 'storm', 'mist', 'snow'].includes(sky.weather)) { wev.t = 40; return; }   // already wild out there
    wev.kind = sky.snowCover > 0.3 ? 'snow' : Math.random() < 0.55 ? 'storm' : 'mist'; wev.phase = 'warn'; wev.t = 6;
    toast(wev.kind === 'mist' ? 'FOG WARNING' : wev.kind === 'snow' ? 'SNOW WARNING' : 'STORM WARNING', wev.kind === 'mist' ? 'Thick fog ahead · ease off, keep your distance' : 'Heavy weather ahead · less grip, longer braking', 'bad');
    audio.click(); haptic([30, 60, 30]);
  } else if (wev.phase === 'warn' && wev.t <= 0) {
    wev.phase = 'on'; wev.t = 40 + Math.random() * 30; wev.prev = sky.weather; wev.dmg = veh.damage; wev.d0 = runDist();
    sky.weatherMode = 'event'; sky.setWeather(wev.kind);
  } else if (wev.phase === 'on' && wev.t <= 0) {
    const km = Math.max(0, runDist() - wev.d0) / 1000, clean = veh.damage - wev.dmg < 3, pts = Math.round((300 + km * 450) * (clean ? 1.5 : 1) / 10) * 10;
    sky.setWeatherMode(settings.weather); sky.setWeather(wev.prev); wev.phase = 'idle'; wev.t = 110 + Math.random() * 90;
    run.score += pts; toast(wev.kind === 'mist' ? 'FOG LIFTED' : 'WEATHER CLEARING', `${clean ? t('Clean') + ' · ' : ''}+${pts}`, 'good'); audio.bonus(); haptic(15);
  }
}

/* ------------------------------ feel: vibration for slides, kerbs and rough ground ------------------------------ */
const hap = { t: 0 };
function feel(dt) {
  hap.t -= dt; if (hap.t > 0 || veh.wrecked || veh.rolling) return;
  const slip = veh.speed > 6 ? Math.abs(Math.asin(clamp(veh.w / Math.max(veh.speed, 1), -1, 1))) * 57.3 : 0;
  const g = course?.grip ? course.grip(veh.x, veh.s) : 1;
  if (slip > 14) { haptic(Math.round(8 + Math.min(24, slip * 0.3)), true); hap.t = clamp(0.32 - slip * 0.004, 0.1, 0.28); return; }   // the slide: faster, longer pulses the wider it gets
  if (veh.speed > 5 && g > 0.9 && g < 0.99) { haptic(7, true); hap.t = clamp(1.6 / veh.speed, 0.05, 0.14); return; }   // kerbs: a buzz with the speed
  if (veh.speed > 4 && (g < 0.7 || run.roadKind === 'dirt')) { haptic(5, true); hap.t = 0.18; return; }   // grass and gravel
  hap.t = 0.06;
}

/* ------------------------------ guide: the menu tour, then free ride, the story and a first street race ------------------------------ */
// settings.guide: 'tour' (new driver) → 'free' (go and drive) → 'story' (point at the story) → 'street' (at 500 € a first
// street race for 500 €, refunded if you lose) → 'done'. 'retour' replays the tour from Settings and then goes back to 'done'.
const FIRST_STAKE = 500;
let firstStreet = false, guideBusy = false;
const MENU_TOUR = [
  { el: '#m-me', title: 'THIS IS YOU', text: 'Your driver. Tap here to change your look, your name or your age.' },
  { el: '#m-story', title: 'THE STORY', text: 'Your career, chapter by chapter: rivals, cutscenes and the big money.' },
  { el: '#s-main .t-free', title: 'FREE RIDE', text: 'The open Autobahn with no goal: learn the car, the traffic and the Polizei.' },
  { el: '#s-main .t-street', title: 'STREET', text: 'Night races for money and street rep: sprints, highway battles, drags and pink slips.' },
  { el: '#s-main .t-race', title: 'RACE', text: 'Lap races on real circuits, against the clock and your own ghost.' },
  { el: '#s-main .t-garage', title: 'GARAGE', text: 'Buy cars, paint them, add neon and nitro, and repair the damage.' },
  { el: '#s-main [data-go="modes"]', title: 'MORE MODES', text: 'Police patrol, cannonball run, truck and taxi jobs, drifting, convoys, bounty hunts and daily challenges.' },
  { el: '#s-main [data-go="career"]', title: 'MAP', text: 'Every event on the map, with the stars you have won.' },
  { el: '#s-main [data-go="music"]', title: 'MUSIC', text: 'Pick a radio station for the drive, or play your own music.' },
  { el: '#s-main [data-go="settings"]', title: 'SETTINGS', text: 'Controls, graphics, sound and language. You can watch this tour again from here.' },
  { el: '#m-side .money', title: 'MONEY & MISSIONS', text: 'What you have earned, and daily missions that pay extra.' },
  { el: '#s-main .t-free', title: 'TEST YOUR SKILLS', text: 'Start with a Free Ride: learn to drive fast and dodge the traffic before the story begins.', buttons: [{ id: 'later', label: 'LATER' }, { id: 'free', label: 'FREE RIDE', primary: true }] },
];
const tourOpts = { t, click: () => audio.click() };
async function guideCheck() {
  // first of all: the free starter car (new players before the tour; existing players once, as a gift)
  if ((settings.starter === 'pick' || settings.starter === 'gift') && !starterOn() && !guideBusy && !tourOn() && mode === 'menu' && !$('s-main').classList.contains('hidden') && !cut.on && settings.profile) {
    guideBusy = true;
    try {
      const gift = settings.starter === 'gift';
      const id = await pickStarter({ gift, click: () => audio.click(), preview: (k) => setCar(CARS.findIndex((c) => c.id === k), true) });
      career.pickStarter(id); setCar(CARS.findIndex((c) => c.id === id));
      toast(CARS.find((c) => c.id === id).name, t('is yours · tune it in the garage'), 'good'); audio.bonus(); updateMainUI();
    } finally { guideBusy = false; }
  }
  const g = settings.guide;
  if (!g || g === 'done' || g === 'free' || guideBusy || tourOn() || mode !== 'menu' || $('s-main').classList.contains('hidden') || cut.on || !settings.profile) return;
  guideBusy = true;
  try {
    // the ad consent form (where the law needs one) comes first
    await Promise.race([ads._init || Promise.resolve(), new Promise((r) => setTimeout(r, 20000))]);
    if (mode !== 'menu' || $('s-main').classList.contains('hidden')) return;
    if (g === 'tour' || g === 'retour') {
      const how = await tour(MENU_TOUR, tourOpts);
      settings.guide = g === 'retour' ? 'done' : 'free'; save();
      if (how === 'free') { gameMode = 'autobahn'; variant = ''; driftKind = ''; careerEv = null; storyStep = null; go('play'); }
    } else if (g === 'story') {
      const how = await tour([{ el: '#m-story', title: 'NOW THE STORY', text: 'Nice driving. Now start the story: meet the crews, beat the rivals and earn your first money.', buttons: [{ id: 'later', label: 'LATER' }, { id: 'go', label: 'PLAY THE STORY', primary: true }] }], tourOpts);
      settings.guide = 'street'; save();
      if (how === 'go') go('story');
    } else if (g === 'street' && career.st.money >= FIRST_STAKE) {
      await tour([{ el: '#s-main .t-street', title: 'YOUR FIRST STREET RACE', text: 'You have made 500 €. The street crews want to see you race: a sprint for 500 €, and the winner takes 2,000 €. Lose this first one and you get your 500 € back.', noSkip: true, buttons: [{ id: 'go', label: 'RACE FOR 500 €', primary: true }] }], tourOpts);
      firstStreet = true; gameMode = 'land'; variant = 'sprint'; driftKind = ''; careerEv = null; storyStep = null; go('play');
    }
  } finally { guideBusy = false; }
}
// drivers from before the tour existed have found their way around already
if (settings.profile && !settings.guide) { settings.guide = 'done'; save(); }
// the first race was cut short (the app was closed): its stake comes back
if (settings.firstOwed > 0) { career.earn(settings.firstOwed); settings.firstOwed = 0; save(); }
/* ------------------------------ coach: a short guided first drive in each mode ------------------------------ */
// each step: what to do, and (optionally) a test that it was done; a step moves on when done or after a while
const kmh = () => veh.speed * KMH;
const COACH = {
  city: [['Tap the map for all of Hamburg: pick a place and follow the green line · blue is Autobahn', null, () => kmh() > 45], ['Your phone rings now and then: accept the job or decline it', null], ['Find the famous sights: each one pays', null]],
  taxi: [['Follow the blue line to the caller', null], ['Stop right beside them · brake gently, they tip for comfort', null], ['Red lights and other cars are real: a crash costs the tip', null]],
  courier: [['Follow the blue line to the first address', null], ['Every knock damages the parcel', null]],
  story: [['Hamburg by night: follow the green line on the road', null, () => kmh() > 45], ['Stop right at the door and wait: hold the brake to reverse if you roll too far', null], ['Police behind you? Get out of their sight for a while', null]],
  autobahn: [['Hold GAS to accelerate · ◀ ▶ to steer', 'Hold W to accelerate · A and D to steer', () => kmh() > 110],
    ['Round signs are limits: past a speed camera too fast and you pay', null], ['Pass close to cars for NEAR MISS points · chain them for a combo', null, () => run.near > 0],
    ['✦ flashes your lights: slow cars move over', 'F flashes your lights: slow cars move over', null]],
  land: [['Country roads: brake before the bend, not in it', null], ['Yellow arrows show how sharp the bend is', null, () => kmh() > 70], ['Hairpins pay a bonus · villages have a 50 limit', null]],
  police: [['You are the patrol: speeders show up ahead', null], ['Stay on the speeder\'s tail until it pulls over', null, () => !!patrol.ev], ['Hitting other cars costs a strike · three and you are out', null]],
  cannon: [['Hamburg to München against the clock', null], ['Watch the fuel gauge · pull into the Raststätten to refuel', null], ['Each city on the way is a checkpoint', null]],
  truck: [['A 40-tonne truck: brake early, turn gently', null], ['Follow the exit number to your drop-off', null], ['Keep right: the left lane costs you a fine', null]],
  drift: [['Build some speed first', null, () => kmh() > 45], ['Into a bend: tap HANDBRAKE and steer in', 'Into a bend: tap S (handbrake) and steer in', () => drift.angle > 18],
    ['Catch the slide with opposite steering · keep GAS on', 'Catch the slide with opposite steering · keep W on', () => drift.cur > 400], ['Straighten up to bank the points · chain drifts for more', null]],
  tandem: [['Catch the lead car first', null, () => drift.lead && drift.lead.d - (course?.loc?.along || 0) < 30], ['Slide right behind him at his angle', null], ['Closer and the same angle pay most', null]],
  touge: [['Night pass: the flares mark each drift zone', null], ['The crowd pays ×1.5 in the zones', null]],
  week: [['A fixed 3 km stage, no traffic', null], ['Your best score is your ghost · share it as a code', null]],
  attack: [['A fixed 4 km stage, no traffic', null], ['Beat your ghost · share it as a code', null]],
  convoy: [['Stay right behind the green car', null], ['He will take an exit: get over to the right when he indicates', null], ['Bumping him three times loses the convoy', null]],
  bounty: [['Wanted cars show on the pill above', null], ['Catch one and ram it until it stops', null], ['Leave the innocent drivers alone', null]],
  daily: [['Today\'s car and weather, the same for everyone', null], ['Three minutes, one try: make it count', null]],
  track: [['Lights out: GAS when they go off', 'Lights out: W when they go off', null], ['Brake in a straight line, then turn in', null], ['Kerbs are fine · grass and gravel are slow', null]],
};
const coach = { steps: null, i: 0, t: 0, key: '' };
function coachKey() { return gameMode === 'track' ? 'track' : variant === 'drift' && driftKind ? driftKind : variant || gameMode; }
function coachStart() {
  const k = coachKey(), seen = settings.tutSeen || {}; coach.steps = null; $('coach').classList.add('hidden');
  if (seen[k] || !COACH[k]) return;
  coach.steps = COACH[k]; coach.i = 0; coach.t = -3; coach.key = k;   // starts after the mode's own message
}
function coachDraw() {
  const st = coach.steps[coach.i], txt = touchMode || !st[1] || typeof st[1] === 'function' ? st[0] : st[1];
  $('coach-k').textContent = `${t('GUIDE')} · ${coach.i + 1} / ${coach.steps.length}`; $('coach-t').textContent = t(txt); $('coach').classList.remove('hidden');
}
function coachEnd() { if (!coach.steps) return; (settings.tutSeen ||= {})[coach.key] = true; save(); coach.steps = null; $('coach').classList.add('hidden'); }
function coachUpdate(dt) {
  if (!coach.steps) return; const was = coach.t; coach.t += dt; if (coach.t < 0) return;
  if (was < 0) { coachDraw(); return; }
  const st = coach.steps[coach.i], test = typeof st[1] === 'function' ? st[1] : st[2];
  let done = false; try { done = test ? test() : false; } catch {}
  if ((done && coach.t > 2.5) || coach.t > (test ? 12 : 5.5)) {
    if (done) audio.click();
    if (++coach.i >= coach.steps.length) coachEnd(); else { coach.t = 0; coachDraw(); }
  }
}
$('coach-skip').addEventListener('click', (e) => { e.stopPropagation(); coachEnd(); });

/* ------------------------------ career map and clubs ------------------------------ */
function cevToast() { const ev = run.cev; if (!ev) return; setTimeout(() => toast(`${t('CAREER')} · ${ev.city}`, `${t(ev.name)} · ${camp.text(ev)}`, 'good'), 2600); }
// a goal counted in arrests or catches (ev.count) instead of points
const EV_COUNT = { mission: () => run.mission || 0, escapes: () => run.escapes || 0, arrests: () => patrol.arrests, caught: () => bounty.caught, fares: () => (gameMode === 'city' ? jobs.fares : hitch.fares), drops: () => (gameMode === 'city' ? jobs.drops : haul.drops), km: () => (course ? run.dist : veh.s / PACE) / 1000 };
const evValue = (ev) => (EV_COUNT[ev?.count] || (() => run.score))();
function cevUpdate() {
  const ev = run.cev; if (!ev || run.cevHit || ev.mode === 'track' || ev.variant === 'duel') return;
  if (evValue(ev) >= ev.goal && !run.doneT && run.wreckT <= 0) { run.cevHit = true; run.end = 'TARGET REACHED'; run.doneT = 0.001; toast('TARGET REACHED', t(ev.name), 'good'); audio.bonus(); haptic([30, 30, 60]); }
}
function careerResult(r) {
  const el = $('o-career'); let html = '';
  const fresh = r?.fresh || 0, win = gameMode === 'track' && track.race_ && run.pos === 1 ? 1 : 0;
  const rep = camp.rep(fresh + win);
  const ev = run.cev;
  if (ev && !run.cevDone && !ev.story) {
    run.cevDone = true; const res = camp.finish(ev, evValue(ev), run.pos || 0);
    if (!(settings.cevWeek?.week === weekNo())) settings.cevWeek = { week: weekNo(), best: {} }; settings.cevWeek.best[ev.id] = Math.max(settings.cevWeek.best[ev.id] || 0, Math.round(run.score)); save();
    html += res.won ? `<b class="ok">✓ ${esc(t(ev.name))}</b><small>${res.first ? t('EVENT WON') : t('won again')} · +${euro(res.pay)}${res.rep ? ` · +${res.rep} ${t('rep')}` : ''}</small>`
      : `<b class="no">✗ ${esc(t(ev.name))}</b><small>${esc(camp.text(ev))}</small>`;
    if (res.won && res.first) audio.bonus();
    if (res.rankUp) html += `<b class="up">${esc(camp.club.name)} · ${t(res.rankUp.name).toUpperCase()}</b><small>${t(res.rankUp.unlock)} ${t('unlocked')}</small>`;
  }
  const sp = sponsorOf(settings.sponsor?.id);
  if (sp && !run.spDone && run.time > 20) { run.spDone = true; const lv = settings.sponsor.lv || 0, st = { near: run.near, driftBest: variant === 'drift' ? drift.best : 0, km: runDist() / 1000, score: run.score, damage: veh.damage };
    if (sponsorMet(sp, lv, st)) { const pay = sp.pay(lv); career.earn(pay); settings.sponsor.lv = lv + 1; save(); html += `<b class="ok" style="color:${sp.hex}">${esc(sp.name)} · ${t('BONUS')}</b><small>${esc(sp.goal(lv).text)} · +${euro(pay)}</small>`; }
    else html += `<small class="rep" style="color:${sp.hex}">${esc(sp.name)}: ${esc(sp.goal(lv).text)}</small>`; }
  if (rep.rep && camp.club) html += `<small class="rep" style="color:${camp.club.hex}">${esc(camp.club.name)} · +${rep.rep} ${t('rep')}</small>`;
  if (rep.rankUp) html += `<b class="up">${esc(camp.club.name)} · ${t(rep.rankUp.name).toUpperCase()}</b><small>${t(rep.rankUp.unlock)} ${t('unlocked')}</small>`;
  el.innerHTML = html; el.classList.toggle('hidden', !html);
}
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MODE_NAMES = { story: 'Hamburg by night', taxi: 'Taxi', courier: 'Courier', getaway: 'Getaway', sprint: 'Street sprint', battle: 'Highway battle', drag: 'Drag', duel: 'Boss duel', hill: 'Hill climb', '': 'Free run', truck: 'Truck', police: 'Police', convoy: 'Convoy', bounty: 'Bounty', drift: 'Drift', attack: 'Time attack', cannon: 'Cannonball' };
function evMode(ev) { return ev.mode === 'track' ? t('Race') : ev.variant === 'story' ? t('Mission') : ev.sub ? { tandem: t('Tandem'), touge: t('Touge night') }[ev.sub] : ev.mode === 'land' && !ev.variant ? t('Country') : t(MODE_NAMES[ev.variant] || 'Autobahn'); }
function boardHtml(e) {
  const W = settings.cevWeek?.week === weekNo() ? settings.cevWeek.best : {}, rows = weeklyBoard(e, W[e.id] || 0); if (!rows) return '';
  return `<div class="crboard"><div class="tiny">${t('THIS WEEK')} · ${t('local, AI rivals')}</div>${rows.map((r, k) => `<div class="${r.me ? 'me' : ''}"><span>${k + 1}. ${esc(r.name)}</span><b data-noi18n>${r.v.toLocaleString('en')}</b></div>`).join('')}</div>`;
}
function renderCareer() {
  const stars = camp.stars(), won = EVENTS.filter((e) => camp.done(e)).length;
  $('cr-stars').textContent = `★ ${stars} · ${won} / ${EVENTS.length}`;
  $('cr-tmap').classList.toggle('on', crTab === 'map'); $('cr-tclub').classList.toggle('on', crTab === 'club');
  $('cr-mapbox').classList.toggle('hidden', crTab !== 'map'); $('cr-club').classList.toggle('hidden', crTab !== 'club');
  if (crTab === 'club') return renderClub();
  if (!crSel) crSel = EVENTS.find((e) => camp.open(e) && !camp.done(e)) || EVENTS[0];
  const P = (e) => project(e.lon, e.lat), home = camp.club?.home || [];
  let svg = `<path class="de" d="M${GERMANY.map(([lo, la]) => project(lo, la).map((v) => v.toFixed(1)).join(' ')).join(' L')} Z"/>`;
  for (const e of EVENTS) {
    const [x, y] = P(e), cls = camp.done(e) ? 'done' : camp.open(e) ? 'open' : 'locked', sel = e === crSel ? ' sel' : '';
    svg += `<g class="node ${cls}${sel}${home.includes(e.id) ? ' home' : ''}${e.variant === 'duel' ? ' boss' : ''}" data-ev="${e.id}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle class="hit" r="4.2"/><circle class="dot" r="1.9"/>${cls === 'done' ? '<text class="ic" y="0.75">✓</text>' : cls === 'locked' ? '<text class="ic" y="0.7">·</text>' : ''}<text class="lb" y="-2.9">${esc(e.city)}</text></g>`;
  }
  $('cr-svg').innerHTML = svg; $('cr-svg').style.setProperty('--club', camp.club?.hex || '#fff');
  for (const g of $('cr-svg').querySelectorAll('[data-ev]')) g.onclick = () => { crSel = EVENTS.find((e) => e.id === g.dataset.ev); audio.click(); renderCareer(); };
  const e = crSel, open = camp.open(e), done = camp.done(e), info = $('cr-info');
  info.innerHTML = `<div class="tiny">${esc(e.city)} · ${esc(evMode(e))}${home.includes(e.id) ? ` · <span style="color:${camp.club.hex}">${t('CLUB HOME')}</span>` : ''}</div><h3>${esc(t(e.name))}</h3><p class="muted">${esc(camp.text(e))}</p>
    <div class="crrow"><span>${t('Reward')}</span><b data-noi18n>${euro(e.pay)}</b></div><div class="crrow"><span>${t('Needs')}</span><b>★ ${e.need}</b></div>
    <div class="crrow"><span>${t('Status')}</span><b class="${done ? 'ok' : ''}">${done ? '✓ ' + t('WON') : open ? t('Open') : '🔒 ' + t('Locked')}</b></div>
    ${boardHtml(e)}
    <button id="cr-go" class="primary"${open ? '' : ' disabled'}>${open ? (done ? t('DRIVE AGAIN') : t('START EVENT')) : `🔒 ★ ${e.need}`}</button>`;
  $('cr-go').onclick = () => { if (!camp.open(e)) return; boot();
    gameMode = e.mode; variant = e.variant || ''; driftKind = e.sub || '';
    if (e.mode === 'track') { settings.trackId = e.track; settings.trackRace = '1'; settings.trackElim = '0'; settings.trackWeather = '0'; save(); }
    careerEv = e; go('play'); };
}
function renderClub() {
  const box = $('cr-club'), c = camp.club; let html = '';
  if (c) {
    const rk = camp.rank, nx = CLUB_RANKS[rk + 1], cur = CLUB_RANKS[rk], pct = nx ? (settings.clubRep - cur.at) / (nx.at - cur.at) * 100 : 100;
    html += `<div class="clubhead" style="--club:${c.hex}"><b>${esc(c.name)}</b><span>${t(cur.name)} · ${settings.clubRep} ${t('rep')}${nx ? ` · ${t(nx.name)} ${nx.at}` : ''}</span><i><u style="width:${pct.toFixed(0)}%"></u></i></div>
      <ul class="unlocks">${CLUB_RANKS.slice(1).map((r, k) => `<li class="${rk >= k + 1 ? 'on' : ''}"><b>${rk >= k + 1 ? '✓' : '🔒'} ${t(r.name)}</b><small>${t(r.unlock)} · ${r.at} ${t('rep')}</small></li>`).join('')}</ul>
      <p class="muted small">${t('Rep: new stars, race wins, career events (double in your club\'s cities) · the club look is in the garage')}</p><div class="tiny">${t('SWITCH CLUB · keeps half your rep')}</div>`;
  } else html += `<p class="muted">${t('Join a club: wins earn rep, and rank unlocks club paint, a club livery and club rims for every car.')}</p>`;
  html += `<div class="clubs">${CLUBS.map((k) => `<button data-club="${k.id}" class="${k.id === settings.club ? 'on' : ''}" style="--club:${k.hex}"><b>${esc(k.name)}</b><small>${esc(t(k.motto))}</small><small class="home">${k.home.map((id) => esc(EVENTS.find((e) => e.id === id).city)).join(' · ')}</small></button>`).join('')}</div>`;
  { const cur = sponsorOf(settings.sponsor?.id), lv = settings.sponsor?.lv || 0;
    html += `<div class="tiny" style="margin-top:12px">${t('SPONSOR')}</div>` + (cur ? `<div class="clubhead" style="--club:${cur.hex}"><b>${esc(cur.name)}</b><span>${t('Level')} ${lv + 1} · ${t('next goal')}: ${esc(cur.goal(lv).text)} · +${euro(cur.pay(lv))}</span></div>` : `<p class="muted small">${t('Sign with a sponsor: every run that meets their goal pays a bonus, and the next goal is a little harder.')}</p>`);
    html += `<div class="clubs sponsors">${SPONSORS.map((q) => `<button data-sp="${q.id}" class="${q.id === cur?.id ? 'on' : ''}" style="--club:${q.hex}"><b>${esc(q.name)}</b><small>${t('Pays for')} ${t(q.what)}</small></button>`).join('')}</div>`; }
  box.innerHTML = html;
  for (const b of box.querySelectorAll('[data-sp]')) b.onclick = () => { if (b.dataset.sp === settings.sponsor?.id) return; settings.sponsor = { id: b.dataset.sp, lv: 0 }; save(); audio.bonus(); toast(t('SIGNED'), sponsorOf(b.dataset.sp).name, 'good'); renderCareer(); };
  for (const b of box.querySelectorAll('[data-club]')) b.onclick = () => { if (b.dataset.club === settings.club) return; camp.join(b.dataset.club); audio.bonus(); toast(t('JOINED'), camp.club.name, 'good'); setCar(settings.car); renderCareer(); };
}
$('cr-tmap').onclick = () => { crTab = 'map'; audio.click(); renderCareer(); }; $('cr-tclub').onclick = () => { crTab = 'club'; audio.click(); renderCareer(); };

/* ------------------------------ main loop ------------------------------ */
const clock = new THREE.Clock();
let elapsed = 0;
const perf = { t: 0, n: 0 };
// frame cap: battery saver draws about 30 fps; phones and tablets with 90/120 Hz screens are held at
// 60 (twice the frames would only heat the device until it slows down), unless the player picks "max"
let budget = 0, lastT = performance.now();
const fpsEl = document.createElement('div'); fpsEl.id = 'fps'; document.body.appendChild(fpsEl);
const fpsC = { t: 0, n: 0 };
function frame() {
  requestAnimationFrame(frame); snowMenu(); showDamage();
  const cap = settings.quality === 'saver' ? 1 / 30 : settings.fps === '60' || (settings.fps !== 'max' && isTouch) ? 1 / 60 : 0;
  budget += clock.getDelta(); if (cap && budget < cap - 0.002) return;
  budget = cap ? Math.min(cap, Math.max(0, budget - cap)) : 0;
  const now = performance.now(), real = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  simulate(Math.min(0.05, real));
  render(); dynRes(real); benchUpdate(real);
  if (settings.showfps === '1') { fpsC.t += real; fpsC.n++; if (fpsC.t > 0.5) { fpsEl.textContent = Math.round(fpsC.n / fpsC.t) + ' FPS' + (dyn.s < 0.99 ? ' · ' + Math.round(dyn.s * 100) + '%' : ''); fpsC.t = fpsC.n = 0; } fpsEl.style.display = 'block'; }
  else fpsEl.style.display = 'none';
  // Auto graphics: if driving runs below ~28 fps for a few seconds, step the quality down
  if (settings.quality === 'auto' && mode === 'play' && autoQ !== 'low' && !bench.on) {
    perf.t += real; perf.n++;
    if (perf.t > 4) { if (perf.t / perf.n > (dyn.s <= 0.75 || VIEW.scale <= 0.7 ? 1 / 45 : 1 / 32)) { autoQ = autoQ === 'high' ? (isTouch ? 'mobile' : 'medium') : 'low'; setupQuality(); toast('GRAPHICS: ' + autoQ.toUpperCase(), 'for smoother driving', ''); } perf.t = 0; perf.n = 0; }
  } else { perf.t = 0; perf.n = 0; }
}
function sirenState() {
  const cty = course === hamburg && !!hamburg, pc = cty ? hamburg.cops : police, zs = course ? 0 : world.s;
  if (variant === 'police' && (!course || cty) && carMesh.userData.blue) {   // Polizei mode: the player's own lights and siren while on a call
    const on = mode === 'play' && (cty ? jobs.siren : !!patrol.ev), k = ((performance.now() / 60) | 0) % 8, u = carMesh.userData;
    u.blue[0].emissiveIntensity = on && (k === 0 || k === 2) ? 10 : 0.2; u.blue[1].emissiveIntensity = on && (k === 4 || k === 6) ? 10 : 0.2;
    if (!on) { blueLight.intensity = 0; return null; }
    blueLight.position.set(veh.x, 2.4 + (cty ? carH : 0), -(veh.s - zs)); blueLight.intensity = (k === 0 || k === 2 || k === 4 || k === 6 ? 22 : 0) * (0.3 + sky.night * 0.7);
    return { level: !cty && patrol.car?.pull ? 0 : 0.3, pan: 0, cents: 0 };
  }
  let best = null, bd = Infinity;
  for (const c of pc.chasing) { const d = Math.hypot(c.x - veh.x, c.s - veh.s); if (d < bd) { bd = d; best = c; } }
  if (!best || bd > 600) { blueLight.intensity = 0; return null; }
  const polite = pc.phase === 'stop';   // pulling someone over: blue lights, no siren
  const k = ((performance.now() / 60) | 0) % 8;
  blueLight.position.set(best.x, 2.2 + (cty ? best.h : 0), -(best.s - zs)); blueLight.intensity = (k === 0 || k === 2 || k === 4 || k === 6 ? 30 : 0) * (0.3 + sky.night * 0.7 + sky.fogLevel * 0.5);
  const approach = (best.vs - veh.vs) * Math.sign(veh.s - best.s);
  return { level: polite ? 0 : Math.pow(clamp(1 - bd / 550, 0, 1), 1.4), pan: clamp((best.x - veh.x) / 14, -1, 1), cents: 1200 * Math.log2(343 / (343 - clamp(approach, -60, 60))) };
}
function simulate(dt) {
  if (mode === 'replay') { const f = replay.step(dt, carMesh); replay.camera(camera, dt, f, carMesh, veh.L, photoCam); sky.update(dt, camera, 0, veh.s); if (course === hamburg && hamburg) hamburg.mood(dt, sky, camera); updateReplayUI(); audio.update({ rpm: veh.spec.idle, throttle: 0, engineOn: false, bedsOn: false, speed: 0, wet: 0, rain: sky.cur.rain, scrape: 0 }); return; }
  if (cityMap.open) { if (mode !== 'play') cityMap.show(false); else { audio.update({ rpm: veh.spec.idle, throttle: 0, engineOn: false, bedsOn: false, speed: 0, wet: 0, rain: sky.cur.rain, scrape: 0 }); return; } }
  if (mode === 'paused') { if (photo.on) photoCam(); audio.update({ rpm: veh.spec.idle, throttle: 0, engineOn: false, bedsOn: false, speed: 0, wet: 0, rain: sky.cur.rain, scrape: 0 }); return; }
  if (mode === 'play' && veh.rolling) dt *= 0.6;            // a little slow motion while the car tumbles
  if (mode === 'play' && run.slow > 0) { run.slow -= dt; dt *= 0.3; }   // and over a photo finish
  elapsed += dt; readInput(dt);
  let engineOn = true, thr = 0; veh.scrape = 0;
  if (mode === 'loading') { audio.update({ rpm: veh.spec.idle, throttle: 0, engineOn: false, bedsOn: false, speed: 0, wet: 0, rain: sky.cur.rain, scrape: 0 }); return; }
  nosUpdate(dt);
  comms.update(mode === 'play' ? dt : 0.1); if (mode !== 'play' && mode !== 'paused' && comms.cur) comms.stop();
  if (mode === 'play') { physics(dt, true); rules(dt); if (fuelOn()) freeFuel(dt); if (gameMode === 'city' && course === hamburg) cityService(dt); thr = veh.thrAudio; engineOn = !veh.wrecked; weatherEvents(dt); feel(dt); coachUpdate(dt); cevUpdate(); raceDrama(dt); }
  else if (mode === 'over') { physics(dt, false); engineOn = false; }
  else { // menu / garage: the car idles or cruises for the camera
    const tv = mode === 'garage' ? 0 : 118 / KMH; veh.vs += (tv - veh.vs) * Math.min(1, dt * 0.9); veh.s += veh.vs * dt * PACE; veh.vx = 0;
    veh.x += (LANES[1] - veh.x) * Math.min(1, dt * 2); veh.psi = 0; veh.r = 0; veh.ax = 0; veh.ay = 0; veh.damage = 0; veh.phi = 0; veh.rolling = false; veh.wrecked = false; veh.skid = 0; input.steer = 0; steerState = { v: 0 }; run.wreckT = 0;
    const spec = veh.spec;
    if (mode === 'garage') { const target = revHeld ? spec.redline * 0.97 : spec.idle; veh.rpm += (target - veh.rpm) * Math.min(1, dt * (revHeld ? 2.6 : 2.0)); thr = revHeld ? 1 : 0; }
    else { veh.rpm += (spec.redline * 0.3 - veh.rpm) * dt * 2; thr = 0.2; engineOn = false; }
  }
  viewTick();
  if (!course) { world.update(dt, veh.s, sky); traffic.update(dt, veh, sky, mode === 'play' || mode === 'over'); }
  else if (mode === 'over') course.update(dt, veh, input);
  fx.update(dt);
  updateCar(dt); updateCamera(dt, elapsed);
  if (mode === 'play') replay.record(dt, rig, world.s, { psi: veh.psi, u: veh.u, steer: input.steer }, replayMeshes());
  sky.update(dt, camera, veh.speed, veh.s); skyEnv.update(sky, lowQ); { const g = npcGrip(sky); if (country) country.npcG = g; if (track) track.npcG = g; if (hamburg) { hamburg.npcG = g; if (course === hamburg) hamburg.mood(dt, sky, camera); } }   // the weather is the same for everyone
  neonLight(carMesh, mode === 'garage' ? 0.75 : sky.night);
  { const nye = window.__nye ?? (settings.xmas !== '0' && newYearNow()); fireworks.update(dt, camera, sky.night, nye && mode !== 'garage' && mode !== 'paused');
    if (audio.ready && mode !== 'paused') fireworks.sounds(dt, audio); if (nye && mode === 'play' && sky.night > 0.5 && !nyeToast) { nyeToast = true; toast('FROHES NEUES JAHR', 'Happy New Year · look up', 'good'); } }
  setNight(sky.night);   // lit windows and street lamps in the villages
  const info = audio.radio?.info || {};
  cockpit.update(dt, { speed: veh.speed, speedText: fmtSpeed(veh.speed), unit: settings.units === 'mph' ? 'MPH' : 'KM/H', rpm: veh.rpm, redline: veh.spec.redline, gear: veh.gearText, steer: input.steer,
    rain: Math.max(sky.cur.rain, sky.cur.snow * 0.6), limit: run.limit, station: info.station === 'RADIO OFF' ? '' : info.station, freq: info.freq, title: info.title, artist: info.artist,
    clock: sky.clockString(), temp: Math.round(sky.snowCover > 0.2 || sky.cur.snow > 0.3 ? -2 : 12 + 9 * sky.daylight - 6 * sky.cur.rain), weather: WEATHERS[sky.weather].label.toUpperCase(),
    police: police.active, slide: veh.sliding, onSlick: veh.onSlick, flash: flashT > 0, fog: sky.fogLevel > 0.3, damage: veh.damage, trip: (veh.s / 1000).toFixed(1), wrecked: veh.wrecked });
  if (mode === 'play') updateHUD();
  audio.update({ rpm: veh.rpm, throttle: thr, engineOn, bedsOn: mode === 'play', interior: camMode === 2, speed: veh.speed, wet: sky.wet, rain: sky.cur.rain, scrape: veh.scrape,
    skid: mode === 'play' && !veh.rolling ? veh.skid : 0, slip: mode === 'play' && !veh.rolling ? Math.abs(Math.asin(clamp(veh.w / Math.max(veh.speed, 1), -1, 1))) * 57.3 : 0, night: sky.night,
    city: mode === 'play' && gameMode === 'city' && hamburg?.loc.e ? (hamburg.loc.e.urban ? 0.45 : 0.05) : mode === 'play' && course === country && country && gameMode === 'land' ? (country.VIL[country.loc.i] === 2 ? 0.45 : 0) : 0, siren: mode === 'play' || mode === 'over' ? sirenState() : null, tunnel: mode === 'play' ? run.tunnel || 0 : 0, bridge: mode === 'play' ? run.bridge || 0 : 0, heli: mode === 'play' ? police.heliLevel || 0 : 0 });
  if (bloom) bloom.strength = course === hamburg && hamburg ? 0.24 - sky.night * 0.06 + sky.cur.fog * 14 : 0.35 + sky.night * 0.45 + sky.cur.fog * 20;   // the town has hundreds of lamps: a halo, no glare
  const tun = !course && mode !== 'replay' ? world.tunnelAt(veh.s) : 0; run.tunnel = tun; run.bridge = !course ? world.bridgeAt(veh.s) : 0;
  renderer.toneMappingExposure = (course === hamburg && hamburg ? 1.12 + 0.24 * clamp(1 - Math.abs(sky.u.sunDir.value.y - 0.04) / 0.2, 0, 1) : 1) * (1.0 - sky.night * 0.1) * (1 - 0.42 * tun * (1 - sky.night));
}
function render() {
  if (dyn.want) { dyn.want = false; applyRes(); }
  if (cockpit.group?.visible) cockpit.renderMirror(renderer, scene, carMesh);
  if (!course) { pullIn(world.hills, 2600, camera.position); pullIn(world.farLand, 4500, camera.position); }
  if (atmosPass) updateAtmos(atmosPass, camera, sky, mode === 'play' || mode === 'paused' || mode === 'replay');
  setWet(sky.wet || 0, sky.night || 0, !lowQ);
  followShadow(sky.sun, carMesh ? carMesh.getWorldPosition(_shTmp) : camera.position);
  if (composer) composer.render();
  else if (up) { renderer.setRenderTarget(up.rt); renderer.render(scene, camera); up.pass.render(renderer, null, up.rt); }
  else renderer.render(scene, camera);
  if (dshot.want) { dshot.want = false; dshot.pend = grabFrame(dshot.pend && dshot.pend !== dshot.best ? dshot.pend : null); dshot.pendMeta = dshot.pmeta; }
}

await bootStep(0.7, 'Your car');
// High: sun shadows from the cars, the asphalt normal map; Medium keeps the normal map
const _shTmp = new THREE.Vector3(); let gfxShadows = null;
function applyGfx(q) {
  const sh = q === 'high';
  if (sh !== gfxShadows) { gfxShadows = sh; setShadows(renderer, sky.sun, sh, isTouch ? 1024 : 2048); scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); }
  world.setDetailMaps(q !== 'low');
}
gfxReady = true;
setupQuality(); applyWorldSettings(); applyControls(); checkOrientation(); setCar(settings.car); updateMainUI(); updateMusicUI();
initFit();   // every menu panel scales itself to fit the screen
await bootStep(0.8, 'Preparing the graphics');
police._build(world.frame);   // its search light exists from the start, so the light count never changes in play
await warmShaders();
// offline play and installing as an app (needs http(s), not file://)
const nativeApp = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.App : null;
if (!nativeApp && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
// Android app: the system back button pauses, closes the open panel, or leaves the app from the main menu
if (nativeApp) {
  nativeApp.addListener('backButton', () => {
    if (cut.on) { cut._end(); return; }
    if (tourOn() || starterOn()) return;
    if (!settings.profile) { nativeApp.minimizeApp(); return; }
    if (mode === 'play') go('pause');
    else if (mode === 'paused') go(document.querySelector('#s-pause.hidden') ? 'back' : 'resume');
    else if (mode === 'replay') endReplay();
    else if (mode === 'menu' && !document.querySelector('#s-main.hidden')) nativeApp.minimizeApp();
    else go('main');
  });
  nativeApp.addListener('appStateChange', ({ isActive }) => { if (!isActive && mode === 'play') go('pause'); audio.setHidden(!isActive); });
}
sky.setWeather(settings.weather === 'dynamic' ? 'clear' : settings.weather, true);
window.__game = { hop, get phone() { return phone; }, get cityMap() { return cityMap; }, CARS, career, endRun, renderer, scene, camera, simulate, input, keys, player: veh, veh, run, sky, world, traffic, police, events, audio, settings, cockpit, fx, go, setCar,
  story, storyLaunch, hitch, haul, jobs, get hamburg() { return hamburg; }, get missionRun() { return missionRun; }, get storyStep() { return storyStep; },
  get mode() { return mode; }, duel, sprint, battle, drag, dragGhost, startEvent: (id) => { careerEv = EVENTS.find((e) => e.id === id); gameMode = careerEv.mode; variant = careerEv.variant || ''; driftKind = careerEv.sub || ''; go('play'); }, track, get course() { return course; }, get country() { return country; }, get gameMode() { return gameMode; }, get carMesh() { return carMesh; }, set cam(v) { camMode = v; }, get cam() { return camMode; }, set orbit(v) { orbit = v; }, get variant() { return variant; }, patrol, cannon, haul, drift, bounty, hitch, convoy, replay, photo, savePhoto, wev, camp, coach };
frame();
bootStep(1, 'Ready').then(() => { empirePay(); const el = document.getElementById('bootscr'); if (el) { el.classList.add('done'); setTimeout(() => el.remove(), 450); } if (!settings.profile) go('profile'); else setTimeout(guideCheck, 1200); });   // a returning player: anything the guide still has for them (the starter gift)
// traffic models not needed on the menu are built in the gaps between frames
traffic.warmLater();
