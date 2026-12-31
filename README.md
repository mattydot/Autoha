# Autobahn Rush

An arcade driving game on the German Autobahn: fast cars, loud radio, traffic to dodge, and no speed limit. Mostly.

Runs in the browser with no build step (three.js is vendored in `vendor/`), and as an Android app.

## Download for Android

Get `AutobahnRush.apk` from the [latest release](https://github.com/mattydot/Autoha/releases/latest), open it on your phone and allow installing. Details, building it yourself and publishing on Google Play: [docs/ANDROID.md](docs/ANDROID.md).

## Run it

Any static file server works, for example:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. (Opening `index.html` straight from disk does not work, because browsers block ES modules and audio worklets on `file://`.)

## Controls

| Key | Action |
| --- | --- |
| `W` / `↑` | Throttle |
| `S` / `↓` / `Space` | Brake |
| `A` `D` / `←` `→` | Steer |
| `C` | Camera: chase, far chase, cockpit |
| `F` | Lichthupe: flash the car ahead so it moves over |
| `H` | Horn |
| `R` | Recover after a spin (costs points) |
| `Q` `E` | Previous / next radio station |
| `N` | Next track, `M` radio off |
| `Shift` / `B` | Nitrous (if fitted) |
| `Esc` / `P` | Pause |

Gamepads (stick + triggers) work too.

### On a phone

Play in landscape or upright; the camera and the menus adapt to how you hold the phone:

- **Steering**: ◀ ▶ buttons bottom left (slide your thumb between them), or switch to **tilt steering** in Settings. The buttons (and the keyboard) wind the wheel in like a real one (`src/steering.js`): a tap is a small correction you can place within a lane, holding it builds up to full lock, more gently the faster you go, and letting go centres it quickly. Tilt and gamepad sticks stay direct.
- **GAS** and **BRAKE** pedals are bottom right. Settings > Gas > *Automatic* drives the gas for you, so you only brake.
- Small buttons on the right edge: pause, camera, Lichthupe, next radio station, and ↻ to recover after a spin.
- Vibration on crashes (can be turned off), fullscreen, screen kept awake while driving.
- Graphics are on **Auto**: if the phone cannot keep up, the picture is first drawn at a slightly lower resolution (never below 60 %), and only then does the quality step down. Phones and tablets with 90/120 Hz screens are held at 60 fps (Settings → Frame rate). Settings → FPS counter shows the frame rate.
- It works offline and can be installed from the browser as an app, or use the Android APK.

## Game modes

- **Autobahn** (PLAY): the endless Autobahn with no speed limit. On Normal traffic the lanes fill with dense packs of cars at different speeds that change lanes into gaps: weave through them at speed. Passing between two cars at once scores a SQUEEZE bonus. Tuck in right behind a car above 100 km/h for a **slipstream** (WINDSCHATTEN): up to half the drag (more behind a lorry) and points for every second. Every few kilometres an **event** comes up (`src/events.js`): a **Fluchtwagen** fleeing the police (catch it and stay on its bumper, or make it crash), a **VIP-Eskorte** (stay close to a limousine for 3 km without touching it), and at night a **Raser-Duell** (a street racer pulls up alongside for a rolling start; first to the finish 5 km ahead wins).
- **Added to the real map** (game inventions, not real places): the 44 km Hamburg Ring, a circular Autobahn with ten exits; two tram lines (Hamburg's own trams stopped in 1978); 26 extra country roundabouts; the haulier's yard in Wilhelmsburg.
- **Hamburg jobs**: taxi, courier, truck (three loads from the yard) and city patrol all use this one map. Patrol cars in traffic fine you for speeding, red lights and hit and run, or chase you if you drive off.
- **Phone jobs and the big map**: the phone rings with jobs (bank robbery, a man on the run, a bag, following a car, blood for the clinic, a bet) that you accept or decline. Tap the mini map or press G for the whole map and set a route anywhere.
- **Hamburg** (story only, always night, changing weather): the real city on open map data, with buildings on their real footprints, the Elbe, the Alster and the canals, the harbour, clubs, bars and alleys. The story sends you there on missions (`src/missions.js`), and the **night jobs** on the story screen (night drive, taxi, lorry, courier, patrol) open up as it goes on.
- **Race track**: eight real circuits, built from measured centre lines, track widths and racing lines: Spa-Francorchamps, Monza, Silverstone, Suzuka (with the crossover bridge), Nürburgring GP, Hockenheim, Zandvoort (with its banked turns) and Spielberg. Kerbs on the corners, gravel traps where there is room, armco and concrete walls, a pit lane, grid boxes and a start gantry with five red lights. **Race** seven rivals over three laps from the back of the grid (or turn on **ELIMINATION**: four laps, and from lap 2 on the last two cars drop out each lap) (each rival drives a line of their own, is quicker in some parts of the lap than others, slipstreams, and pulls out to overtake), or run a **solo** time trial; your best lap per track is saved. Choose **dry or rain** for a race or time trial (in the wet the grip drops and the rivals drive to it). The **CUP** is a season over all eight circuits against the same seven drivers, two laps a round, some rounds wet: points 25-18-15-12-10-8-6-4, only a finished race counts (crash out and you run the round again), and the top three win a trophy and prize money. The **WEEKLY** challenge sets one circuit and one loaner car (factory spec) each week, the same for every player, with bronze, silver and gold lap times worked out from the racing line that pay once each per week. **Ghost codes** (`src/circuits.js`): share your best lap on a circuit as a short text code; a friend pastes it under GHOST CODE and races your ghost in time trial (beating it pays a bonus; their own saved lap is kept). A track map shows where everyone is; in a race the HUD shows the gap to the cars just ahead and behind, every place you gain pays points, and the results table lists the finishing order and gaps. In time trial a see-through ghost car drives your best lap (kept on the device per circuit), with a live green/red gap to it. Each circuit sits in landscape modelled on the real place: the Ardennes spruce forest and steep valley at Spa, the royal park and the old concrete banking at Monza, open ex-airfield farmland and the Wing at Silverstone, the Ferris wheel, coaster, mountains and bay at Suzuka, the Eifel and Nürburg castle, Hockenheim's pine forest and Motodrom stands, Zandvoort's dunes, beach and North Sea, and the Styrian mountains round Spielberg. Debris fences, tyre walls, braking boards, marshal posts and a rubbered-in racing line line the track. Layouts: TUMFTM racetrack-database (LGPL-3.0); the elevation is approximate.
- **More modes** (MORE MODES on the main menu, `src/modes.js`):
  - **Polizei**: drive the patrol car yourself (blue lights and siren). A speeder turns up ahead; stay on its tail until it gives up and pulls onto the hard shoulder, or force it to crash, and the arrest pays by its speed. Letting it get away or crashing into other traffic is a strike (a light scrape is forgiven); three strikes and you are suspended.
  - **Cannonball**: Hamburg to München (45 km, through Hannover, Kassel, Würzburg and Nürnberg) against the clock. The tank only lasts so long at full speed: refuel at a Raststätte by driving in the right lane below 80 km/h. Speed cameras and the Polizei still apply.
  - **LKW**: a 40-tonne articulated lorry (slow to speed up, slow to stop, top speed about 90 km/h). Deliver the load to the Ausfahrt on the job sheet on time; lorries get a fine for staying in the left lane, and damage cuts the pay.
  - **Drift**: two minutes on a wider (13 m) Landstraße with light, mostly same-way traffic and its own slide physics (counter-steer assist; flick the wheel on the throttle to kick the tail out, the throttle sets the angle more than the speed, and the wheel aims the nose); the brake is a handbrake. Only sliding scores (angle times speed); chain drifts for a multiplier and more time, and a hit loses the drift you are building. A dial on the right shows the slip angle (green between 25° and 60°) with hints for learning (tap the handbrake into a bend, hold the gas to swing wider, countersteer). Tight bends are **drift zones** under a red gate: three judges score angle, line and style when you leave the zone.
  - **Convoy**: you are in the convoy. Follow your crew's leader (the green marker) down the Autobahn to the meet: after about 9 km he names the exit, then indicates, moves over and takes the Ausfahrt. Follow him off; stay on the Autobahn and he is gone. He changes his pace every few seconds (up to nearly your car's top speed), weaves hard through traffic and swaps lanes when he feels like it, and barely waits for you. More than 250 m behind (or ahead of him) for 5 seconds, or 500 m behind at once, and he is gone; hit him three times or once hard and he is done with you. Points per km for staying right on him, and a bonus at the meet for how much of the drive you spent close behind.
  - **Bounty**: five wanted cars, one after the other, each worth more. Catch up and ram it until it gives up; it gets away if it pulls 1.2 km ahead or the clock runs out. Three getaways end the contract, and hitting innocent drivers costs money.
  - **Time attack**: this week's 4 km country stage, the same for every player, with no traffic. Your best run is saved as a see-through ghost with a live gap to it; share it as a ghost code (SHARE GHOST CODE on the results, or GHOST CODE under the circuits) for a friend to race.
  - **Stars**: each mode has bronze, silver and gold scores; every new star pays once. The daily missions now include the modes (drift points, drift zones, deliveries, the convoy meet, bounties, arrests, beating a ghost).
  - **Daily run**: today's car, weather, time of day and traffic, the same for every player (seeded from the date), three minutes, one try a day; a streak counts the days in a row.
  - **Police career**: arrests count across shifts and earn ranks (Cadet, Officer, Sergeant, Inspector, Chief), each with a faster patrol car; from Sergeant up a helicopter helps on calls (escapes take longer).
  - **Truck shifts**: three deliveries in a row, each to its own exit; a shift bonus at the end (more with no missed exits). Faster lorry (about 112 km/h), a detailed cab and trailer, and a cockpit view.
  - **Tandem** (drift): follow a lead car that drifts every bend and slide right behind it at its angle; closer and better matched pays more.
  - **Touge night** (drift): a mountain pass after dark, crowds with red flares at every drift zone, zones pay ×1.5.
  - **Drift stage**: this week's fixed 3 km drift stage without traffic; your best score is a ghost, with share codes.
  - **Drift battle**: two runs against a rival, first leading with them chasing you, then chasing them; the judges add both. A ladder of five rivals, each harder than the last.
  - **Hill climb**: this week's mountain stage against the clock with no traffic, and a co-driver who calls the pace notes (shown on screen, and read out by the device's voice if it has one). Ghost codes as in time attack.
- **Street** (STREET on the main menu, `src/street.js`): street racing after dark. Each race takes a stake (none, 500, 2.000 or 5.000 €; the winner takes four times it, second in a sprint gets it back) and wins earn **street rep** (Nobody, Rookie, Local, Known, Respected, Feared, Legend); higher rep brings quicker rivals.
  - **Sprint**: 4 km of Landstraße at night against three crew rivals, through traffic.
  - **Battle**: rolling start at 120 km/h on the Autobahn; first to pull 400 m clear wins, or whoever leads after three minutes.
  - **Drag**: a quarter mile on a closed stretch of Autobahn with a start tree; leaving before green is a red light. Reaction time, ET and trap speed on the results.
  - **Pink slip** (from Known): 3 km against a crew boss; the winner keeps the loser's car. Only bought cars can be put up.
  - **Nitrous** and **underglow neon** are garage options (NITROUS and NEON rows).
- **Career** (CAREER on the main menu, `src/campaign.js`): a map of Germany with 21 events in real cities (Hamburg, Berlin, Köln, Nürburg, Dresden, Stuttgart, München, Garmisch and more). Each event runs one of the modes with a target score (or a finishing position on a circuit) and pays a prize. Stars from the modes plus events won open the rest of the map.
- **Rival drivers** (`src/racer.js`): each rival has a brain of its own. It finds the smoothest line through the bends ahead, works out its braking points from the grip there is, and several times a second plays about seventy ways of going on four seconds ahead against the traffic, the other racers and you, then drives the best one. Four tempers (attacker, smooth, patient, blocker) brake, wait and overtake differently, so a pack spreads out.
- **Weather for everyone**: rain and snow take the same share of grip from traffic, rivals, police and circuit opponents as from you: they brake earlier, corner slower and keep a longer gap.
- **Boss duels** (`src/rivals.js`): four rivals on the career map (Der Kapitän in Kiel, Fräulein Turbo in Düsseldorf, Der Baron in Magdeburg, Die Gämse in Berchtesgaden) race you head to head over 3 km of country road. Beat one and their car is yours.
- **Sponsors**: sign with one of four fictional sponsors in the CLUB tab; each pays a bonus when a run meets its goal (near misses, drifting, distance or clean driving), with goals that grow as you level up.
- **Weekly boards**: each career event shows this week's top five. These are local, against AI rival scores generated from the week number; there is no online leaderboard.
- **Car clubs**: join one of four fictional clubs (Nordlicht Crew, Rhein Runners, Elbe Kings, Alpen Sliders). New stars, race wins and career events earn rep (double in the club's home cities); ranks open club paint, a club livery and club rims for every car (in the garage), and Legend pays 10% more money.
- **Weather events**: with dynamic weather, a storm or a fog bank can roll in mid-run after a warning, for 40 to 70 seconds; getting through pays, more with no damage. Can be turned off in Settings.
- **Guided tour** (`src/tour.js`): after a new driver is made, a pointing finger moves from button to button on the main menu with the rest of the screen dimmed, explaining each one, then sends you on a Free Ride. After that first drive the menu points to the story, and once you have 500 € the street crews call you to a first sprint for 500 € (refunded if you lose). SHOW TUTORIAL in Settings replays the tour.
- **Guide**: the first time you play each mode, short steps at the top of the screen walk you through it (SKIP to close; SHOW TUTORIAL in Settings brings them back).
- **Vibration**: phones pulse with the slide (faster as the angle grows), buzz over kerbs and rough ground, and thump on hits; a gamepad rumbles too. Settings: All, Hits only or Off.
- **Drift setup** in the garage (lock, handbrake, rear) and a **drift photo** of your best slide on the results screen.
- **Landstraße**: an endless two-lane country road over hills, through forests and fields, through villages (houses with front gardens, hedges and fences) and small towns (a terraced high street with shops and awnings, pavements, street lamps and a market square with a fountain, a maypole and the church), with an Ortstafel at each, and up into the mountains with chains of hairpins (Kehren) and guard rails on the drop side. Oncoming traffic, tractors and lorries; points for speed, hairpins, overtakes and near misses. Now and then a hitchhiker stands at the roadside with a thumb out: stop and give them a lift for a bonus.

## What is in it

- **Start at the bottom**: a new driver picks one of three cheap starters (Heide Kolibri hatchback, Isar Typ 20 rear-drive saloon, Kronberg 300 Diesel taxi that takes half the damage), then climbs through five more affordable cars before the fast ones (38,000 € up to 1,500,000 €). Prices and the starter list are in `src/career.js`; the starter picker is `src/starter.js`.
- **Tuning parts** (`src/career.js` `TUNE`): intake and exhaust, ECU remap (bigger gain on turbo cars), a two-stage turbo kit, short gearbox, weight reduction, tyres and brakes, each changing the car's real power, weight, gearing or grip.
- **Real performance**: every car is calibrated (`cal` in `src/specs.js`) so the game car matches the real car's 0–100 km/h, 0–200 km/h and top speed.
- **Garage** with twenty-two cars, each with its own body, paint options, gearing, handling and engine: a twin-turbo inline-6 sport sedan, a biturbo V8 super wagon, a V12 luxury limousine, V10 and V12 mid-engine supercars, a quad-turbo sixteen-cylinder hypercar, a Stage 3 modded VR6 hot hatch, a blacked-out V8 saloon with straight pipes, a boxy portal-axle V8 off-roader (spare wheel, roof rack, all-terrain tyres), two performance SUVs, a raised rally coupé, a rear-drive track car with a big wing, and a rear-drive front-mid V8 Black Series coupé. Original low-poly designs in the spirit of the real things, with fictional names. **Style**: per car, rims (black, gold, bronze, white), a ducktail or a GT wing, and liveries (stripes, a wide stripe, side stripes), bought in the garage. Rear-wheel-drive cars hold power slides and swing round on trail-braking; all-wheel-drive cars stay planted.
- **Car models** (`assets/cars/*.car`, loader `src/carmodel.js`): built with Blender by `tools/cars/build.py` from freely licensed generic models (credits in `assets/cars/CREDITS.md`), with the game's own grilles, spoilers, wheels, lamps and plates added. Each file holds a close-up version and three to four lighter ones for the distance. Cars, makes and names are fictional.
- **Driving physics** (`src/vehicle.js`): tyres that grip up to a limit and then slide (sideways they hold about 1.8x the car's rated grip, rising to about 2.15x at high speed, so bends are taken at game pace rather than road-car pace; braking and traction stay real), weight transfer under braking, ABS and stability control that can only do so much. Steering has real authority at every speed (quick and grippy in town, still sharp at 250+). Normal lane changes are safe; yanking the wheel at speed can break traction, and in rain, storms and snow it happens much more easily. Keep braking while you steer and the tail starts to come round: a short drift after a second, a spin if you hold it. Rollovers only happen when a car is really sliding sideways fast and the tyres dig in (or after a hard side hit): at moderate speed the wheels on one side lift slowly, the car leans, and it either drops back onto its wheels or goes over; much faster and it tumbles several times.
- **Speed feel** (`src/speedfx.js`, `PACE` in `src/world.js`): the road goes by 1.5 times faster than the speedometer says (traffic, police and debris too; steering and the numbers stay the same), and every speed cue on top acts as if you were going half as fast again. The view widens, the chase camera drops back and lower as you build speed (and snaps in when you brake), wind streaks rush past, the edges of the screen blur and darken, the camera shakes and the wind roars.
- **Crashes** (`src/physics.js`): cars are rigid bodies. Below 150 km/h, or when both cars are doing about the same speed, a crash with another car dents and smokes your car but never writes it off; a big speed difference at high speed still can. A square rear-end just shoves the car in front; an offset hit spins both cars. Hit cars lose control, slide to a stop and sit there with hazard lights on.
- **Cockpit view**, more detailed than the outside of the cars: stitched leather or Alcantara per car, wood or carbon trim, air vents, climate panel, gear selector, door cards with speakers, a bucket passenger seat, roof lining, tinted windscreen with a sun strip. The displays sit low so the road stays clear: the instrument cluster (speed, revs, gear, warning lights; the M3 always has its engine and oil lights on), head-up display, centre screen, working rear-view and door mirrors, wipers and rain on the windscreen.
- **Polizei** in upgraded super estates (330 km/h) in the German blue-and-silver livery: blue lower body with neon-yellow stripes, POLIZEI on the sides, bonnet and tailgate, a slim LED light bar and a roof number. Touch another car and drive on, or go far too fast past a speed camera, and it escalates: first one patrol car comes up behind with blue lights (no siren), overtakes and leads you with BITTE FOLGEN on its rear display, slows down and pulls onto the hard shoulder. Follow it and stop behind it: a ticket, and you drive on. Ignore it (pass it, run, ram it or drive off) and it becomes a chase: siren, STOP POLIZEI, backup, and they box you in (one behind, one in front, one on each side); stop inside the box and you are arrested. From the chase on a police helicopter follows overhead (no escaping while it is up; it has to leave to refuel after a while, and it searchlights you at night), patrols lay spike strips (Nagelsperren) across the road ahead, and police hits do real damage. Keep running and it turns into a Großfahndung: more cars, dark SEK vans that ram from behind, hard brake checks and shoving. Drive over a spike strip and the tyres are shredded: little grip, a much lower top speed, sparks from the rims and a tugging wheel. They follow you off the Autobahn too.
- **City rhythm** (`src/citypulse.js`): days of the week, shops with opening hours, rush hour and quiet nights, weekend markets, match nights, people who react to the horn and to crashes, and drivers who remember you (kept on the device).
- **Traffic**: everyday cars (city cars, hatchbacks, saloons, estates, crossovers, SUVs, people carriers, minibuses, coupés, vans and lorries), with the occasional fast saloon, super estate or tuned car in the left lane. No supercars in traffic.
- **Country roads** (`src/land.js`): every 4 to 7 km there is an Anschlussstelle. Signed like the real thing: blue Vorwegweiser at 1000 m and 500 m with the exit number, blue-and-white countdown boards (Zeichen 450) at 300/200/100 m, a full-width deceleration lane with a broken wide line, the blue Ausfahrt sign at the gore, 80 and 60 limits down the ramp, and a yield sign where it meets the Landstraße. The Landstraße (limit 100) curves through fields of rapeseed and wheat, past farms with barns and silos and along tree-lined avenues, with curve warnings, a 70 limit and red-white chevron boards in the tighter bends, deer warnings, and cars and tractors in both directions. More Landstraßen and Kreisstraßen (and now and then a gravel Feldweg with the "Landwirtschaftlicher Verkehr frei" sign) branch off on both sides, and off each other, and rejoin later. Hunting stands, round hay bales and quarry lakes dot the fields. Every few kilometres the Landstraße runs through a Dorf: a yellow Ortstafel and a 50 limit, plastered and half-timbered houses with tiled roofs, dormers and garages, a church with an onion dome and a clock, street lamps, hedges and a side street. An on-ramp with the blue Autobahn sign takes you back. Off the Autobahn the steering is more direct with more lock for tight bends, and nothing pulls the car straight. A wildlife fence runs along every road: you can go anywhere on the network, but not off it. The Polizei follow you down the exit and along the country roads.
- **Autobahn**: three lanes each way, oncoming traffic, bridges, wind turbines. Long unrestricted stretches, and sometimes a Tempolimit zone with a speed camera. **Roadworks** close a lane with beacons, a flashing arrow trailer, yellow markings and machines. **Accidents**: an overturned tanker with oil or milk across the lanes; on oil the tyres have almost no grip, so braking or steering hard spins you.
- **LED gantries** over the road warn about what is ahead (roadworks, accidents, oil, fog, storm, snow, police) and set variable speed limits.
- **Weather and time**: day/night cycle with sunrise and sunset, clear, cloudy, overcast, rain, thunderstorm, fog (with fog banks you drive in and out of) and snow, changing while you drive or fixed in Settings.
- **Radio** with four music stations of real songs (PULS pop and electro and VOLLGAS ROCK, both mostly songs with vocals by Josh Woodward; NACHT FM synthwave and DRIFT FM beats, instrumental: 31 tracks, all CC0 or CC-BY, credits in assets/music/CREDITS.md, fetched by tools/music/fetch.py), a presenter on each who links songs and reads traffic and weather reports that follow the game's weather (src/radio-talk.js), WINTER FM carols in December, and your own files.
- **Career**: every run pays euros (about one per 8 points); the first two cars are free, the rest (and extra paints) are bought in the garage. **Tuning**: three levels each of engine (+7% power per level), tyres (+4.5% grip) and brakes (+10% braking) per car, bought in the garage; the race rivals keep the car's standard performance. Three **daily missions** (near misses, distance, country roads, villages, escapes, a polite traffic stop, exits, a clean run) pay bonuses.
- **Languages**: English, Deutsch, Français, Español, Italiano, Polski, Türkçe, Nederlands, Português; picked from the phone's language, changeable in Settings.
- **Replay**: REPLAY on the results screen plays back the last 10 seconds of the run with chase, trackside TV, helicopter, bumper and free (drag, pinch or scroll) cameras, pause and slow motion (`src/replay.js`).
- **Car meet**: CAR MEET in the garage turns your build (car, paint, rims, wing, livery, tuning) into a short code; paste a friend's code to test-drive their build for a run.
- **Wear and winter**: tyres wear with distance, wheelspin and slides (less grip when worn; SERVICE in the garage), the engine heats up when held near the red line and loses power if it overheats, and in Settings you can fit winter tyres and snow chains (chains: great on snow, 50 km/h limit).
- **Roadside events** on the Autobahn: a traffic jam where you form the emergency corridor (Rettungsgasse) for an ambulance, and a broken-down car on the hard shoulder to help.
- **Pause button** on screen in every mode.
- **Fuel** (Settings > Fuel in free runs, off by default): the tank drains with speed; fill up at the rest stops every 12 km on the Autobahn (right lane, below 80 km/h) or in the villages on the Landstraße. Run dry and a tow truck brings fuel (400 €).
- **Manual gearbox** (Settings > Gearbox): shift with X / Z, RB / LB on a gamepad, or the ▲ ▼ buttons on a phone. A rev limiter, a clutch that slips when you pull away in too high a gear, and a refusal to drop a gear that would over-rev.
- **Visible damage**: dents pushed in where the car was hit (bolt-on parts move with them), scraped paint around each dent, a hanging bumper after a hard end hit, and a spiderweb crack in the windscreen from a hard front or roof hit. A bent front corner makes the car pull. Damage belongs to the run it happened in: every run starts with a sound car.
- **Tunnels and bridges** on the Autobahn: the light drops in a tunnel, the engine echoes and the radio crackles; bridges sound open.
- **Showroom test drive**: TEST DRIVE in the garage gives you 60 seconds on the Autobahn in a car you don't own yet, in factory spec, and then brings you back to it in the garage.
- **Seasons** (Settings > Seasons): with the real date, snow lies on the verges in winter and the leaves turn in autumn; or keep it always summer.
- **Christmas** (December to 6 January, or always/off in Settings): an advent calendar on the main menu (a door a day from the 1st to the 24th, each a prize), snow on the menu, a candy-cane livery and a roof Christmas tree in the garage, and WINTER FM on the radio (traditional carols, public domain, arranged in code). On New Year's Eve after dark (31 December to early 1 January) there are fireworks over the horizon.
- **Photo mode**: PHOTO in the pause menu freezes the scene; drag to turn the camera round the car, pinch or scroll to zoom, and SAVE PHOTO (the app saves to Pictures/AutobahnRush, the browser downloads a JPEG). Filters (B&W, vintage, vivid, noir, frost) and frames; the last 12 photos are kept in the GALLERY (in photo mode).
- **Settings**: Battery saver graphics (about 30 fps, lower resolution), tutorial, privacy policy, error report.
- **Performance**: distant village houses are drawn as one mesh with a texture atlas of their own faces (lit windows included), traffic has three levels of detail (still wheels from 30 m, a stand-in, a coarse shell far away), instanced scenery only draws the slots in use, and static roadside objects are merged per material. The resolution drops a little when the frame rate does, phones are held at 60 fps (Settings > Frame rate), and every shader is compiled behind a loading bar at start. **Settings > Performance test** drives 20 seconds at each quality and picks the best one that stays smooth.
- **Voices** (src/voicebank.js, tools/voices/): every story, radio and race line is recorded ahead of time with Chatterbox Multilingual (Resemble AI, MIT licence), an open-source expressive speech model, running offline. The cast speaks English with a thick Russian accent: lines are generated with the model's Russian setting and an acoustic prompt of its own natural voice speaking Russian (tools/voices/refs/_accent_ru.ogg). Each character's identity (speaker fingerprints only) comes from a reference clip in tools/voices/refs/, made with the Kokoro-82M model (Apache-2.0) from the character's profile in tools/voices/profiles.json, so no real person's voice is copied. German words and numbers are respelled so they come out right ("Politsai", "A seven"). Every take is checked by a speech recogniser (faster-whisper) and its pace; up to three takes are made and the best kept. Mood sets how much the model acts. A faint 6 kHz vocoder line is notched out. Chatterbox adds an inaudible watermark marking the audio as AI-generated. Spoken lines never contain the player's name. Clips are 56 kbps Opus in assets/voice/. To re-record after changing lines: `node tools/voices/dump-lines.mjs > tools/voices/lines.json`, then `python tools/voices/cb_voices.py` (in an environment with `pip install chatterbox-tts faster-whisper`). Lines without a clip fall back to the device's text-to-speech.
- **Radio and race drama** (src/comms.js): a host for every mode talks over the radio with a portrait and a text-to-speech voice and reacts to run events; street races open with a camera sweep, a VS card and the rival's trash talk, and have perfect starts, slipstream, position pop-ups and photo finishes (raceIntro, raceDrama and raceFinish in src/main.js).
- **Story mode ("Nachtschicht")**: a prologue and seven chapters in three parts, twenty-six steps, each with a cutscene before and after (src/story.js). The prologue starts with nothing: night taxi fares and a lorry job for Spedition Bruno, from the depot to the parts warehouse and on to Jo. Part one is the street racing up to Der Schatten. In part two Herr Lenz makes you his driver (mob taxi fares, a hot load through a police check, bank getaways with the police chasing from the start) until Kommissar Adler turns you. In part three you own the haulage yard, a taxi firm and a race team, and the company pays you every day (up to a week at a time). Cutscenes (src/cutscene.js) use drawn backdrops (src/scenes.js), SVG portraits (src/avatar.js), typed subtitles, text-to-speech voices (@capacitor-community/text-to-speech in the app, the Web Speech API in the browser) and a synthesized music bed.
- **Driver profile**: name, age and avatar, made at the first start. The age sets the AdMob child-directed and under-age-of-consent flags and the maximum ad content rating (src/ads.js); see PRIVACY.md.
- **Low graphics**: the scene is drawn at a reduced resolution and scaled to the screen with a sharpening and tone-mapping pass (src/sharp.js).
- **Look**: the "night run" theme in css/style.css uses Barlow Condensed (SIL Open Font License, fonts/OFL.txt).
- **Street extras**: a ghost of your best drag run, a weekly **crew league** (points for street races, prizes for the top three each Monday) and **police heat**: wins raise it, it cools over hours, and a hot racer gets reported mid-battle but earns +1 rep per win.
- **Ads (Android app)**: an interstitial after every 3rd run; optional rewarded ads to keep going after a crash or arrest, double a run's money, or waive a speed-camera fine; a "remove ads" purchase; Google Play Games leaderboards and achievements (Google AdMob, with the consent form where required). See [docs/ANDROID.md](docs/ANDROID.md#ads-google-admob).
- **Scoring**: distance at speed, near misses with a combo multiplier, speed clubs at 300/350/400 km/h, escaping the police.

## Your own music

The built-in stations are generated in code; the game ships no recordings. To drive to specific songs, open **MUSIC → ADD AUDIO FILES** and pick files from your own library. They are stored locally in your browser (IndexedDB) and play on the **MEINE MUSIK** station.

## Graphics levels

Low and Medium draw up to 750 m and 1100 m, with a haze in the horizon's colour over the last stretch (src/view.js); distant cars are merged into one mesh and distant trees use simpler shapes. Low draws straight to the screen at a high pixel density and gives up the glow instead of sharpness. Menus fit themselves to any screen (src/fit.js). Every sound channel passes a guard (engine-worklet.js) that silences broken samples and heals stuck filters. The automatic quality pulls the draw distance in before it lowers the resolution. Battery saver still draws at a lower resolution.

## Layout

```
index.html, css/style.css   menus and HUD
src/main.js                 game loop, scoring, cameras, UI wiring
src/specs.js                car specifications (and the LKW)
src/modes.js                Polizei, Cannonball, LKW, Drift, Convoy, Bounty modes and hitchhikers
src/campaign.js             career map of Germany and car clubs
src/cars.js                 procedural car models, traffic and police cars
src/vehicle.js              player car dynamics (tyres, brakes, rollovers)
src/physics.js              collisions between cars, obstacles and walls
src/cockpit.js              first-person interior and its displays
src/police.js               police chases
src/props.js                roadworks and accident-scene objects
src/fx.js                   skid marks, debris, smoke, sparks
src/mobile.js               touch controls, tilt, fullscreen, vibration
sw.js, manifest.webmanifest offline support and app install (icons/ holds the app icons)
android/                    Android app (Capacitor); built by .github/workflows/android.yml
scripts/                    web build for the app, icon generator
docs/ANDROID.md             APK download, building, Google Play
docs/play/                  Play Store graphics
src/world.js                road, signs, limit zones, roadworks, accidents, gantries
src/land.js                 country roads: exits, Landstraße, Kreisstraßen, Feldwege, farms, fields, signs
src/pace.js                 how much faster than the speedometer the world goes by
src/speedfx.js              wind streaks and radial blur at speed
src/traffic.js              traffic AI
src/course.js               shared pieces for the closed courses (path, road strips, materials, walls)
src/racer.js                driver AI for street and boss rivals: racing line, braking points, planned overtakes, tempers
src/track.js                race track mode: circuits, grid, lights, laps, AI rivals
src/minimap.js              track map in the race HUD
src/ghost.js                time-trial ghost: records and replays the best lap
src/scenery.js              the land around each circuit: relief, woods, fields, towns, sea, landmarks
src/hamburg.js              Hamburg: streams the map round the car, height, walls, traffic on the street network, routes
src/hamburg-build.js        turns packed map tiles into geometry (runs in src/hamburg-worker.js)
src/hamburg-facade.js       house fronts: 13 styles, windows, doors, balconies, cornices, shop fronts, drainpipes
src/hamburg-near.js         recessed windows with frames, glass and rooms near the player; wall materials; shop signs
src/citylight.js            night light in the city: map of all lamps and signs, light on walls, reflections in windows
src/nightlife.js            clubs, bars and alleys: signs, doors, queues, lamps
src/missions.js             the story missions in the city: places, steps, spoken lines
src/citymission.js          runs one mission from step to step
src/hamburg-bridge.js       bridges: arches, girders, piers, parapets, railings
src/boats.js                ferries, barges, tour boats and container ships
src/calls.js                the phone jobs and what the callers say
src/cityphone.js            the phone: call card, jobs, the bank robbery, the warehouse
src/citymap.js              the big map: pan, zoom, set a route
src/citysigns.js            direction boards, Autobahn signs, street names
assets/hamburg/water.bin    distance to the bank, for the depth of the water (same licence as world.bin)
src/citytrees.js            seven kinds of tree, modelled near the player, pictures of the same trees far away
src/skyenv.js               light and reflections taken from the sky (Hamburg)
src/landmarks.js            the famous buildings, bridge pylons and harbour cranes
src/cityjobs.js             taxi, courier, sights and the sat-nav
assets/hamburg/world.bin    the packed map: © OpenStreetMap contributors, via the Overture Maps Foundation (ODbL 1.0)
src/trees.js                the trees of every mode
src/tram.js                 the trams: trains, stops, lights, bell
src/farm.js                 cows, sheep, horses and tractors on the farms
src/citycops.js             the Hamburg police: what they see, the stop, the chase
src/citylife.js             people, road signs, fences, power lines and town signs in Hamburg
tools/hamburg/              downloads the open map data and packs it (Python)
src/country.js              Landstraße mode: endless country road, hills, villages, hairpins
assets/tracks/              circuit data (from the TUMFTM racetrack-database, LGPL-3.0)
src/sky.js                  sky, day/night, weather, precipitation
src/audio.js                audio graph and sound effects
src/engine-worklet.js       engine synthesiser
src/radio.js                composed music stations, user tracks
vendor/                     three.js r170 (MIT, see vendor/THREE-LICENSE)
```

## Hamburg map data: licences

- `assets/hamburg/world.bin` is a database derived from © OpenStreetMap contributors (via the Overture Maps
  Foundation) and is itself available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
  Anyone may use, change and share it under the same licence. If you change it and publish the result, the changed
  database has to be offered under the ODbL as well, with this attribution. The steps that produce it are in
  `tools/hamburg/` (`fetch.py` downloads, `build.py` converts).
- The share-alike rule covers the map database only, not the game's code, cars, sounds or drawings.
- Ground heights: Copernicus DEM GLO-30. © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided
  under COPERNICUS by the European Union and ESA; all rights reserved. Two tiles are needed for `build.py`:
  `Copernicus_DSM_COG_10_N53_00_E009_00_DEM` and `..._E010_00_DEM` from the public `copernicus-dem-30m` bucket on
  AWS, saved as `dem/N53_00_E009.tif` and `dem/N53_00_E010.tif`.
- No Google Maps or Street View material is used.
