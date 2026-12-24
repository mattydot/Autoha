// What the radio presenters say between songs. Every line is pre-recorded (tools/voices), so reports are
// built from whole sentences: an opener, one or two items, a sign-off. Weather follows the game's sky.
// {song} lines are recorded once per song (see songLine), so a presenter can name what just played.

export const DJS = {
  dj_kaz: { name: 'Kaz', station: 'puls' },       // PULS: pop and electro, up-tempo, London
  dj_bea: { name: 'Bea', station: 'rock' },       // VOLLGAS ROCK: dry, warm, unhurried
  dj_sol: { name: 'Sol', station: 'nacht' },      // NACHT FM: low, slow, late-night
  dj_dee: { name: 'Dee', station: 'drift' },      // DRIFT FM: beats, laid-back, London
};

// between two songs: a link, sometimes naming the song that just finished
export const LINKS = {
  dj_kaz: ["PULS, ninety-eight point six. Keep it locked, yeah.", "That's a proper tune, that. Turn it up.", "If you're on the Autobahn right now, left lane, foot down. Safely, innit.",
    "Big love to everyone driving through the night. Next one's for you.", "Shout out to the lorry drivers, the real ones. Here we go.", "No adverts, no talking, just music. Well, a bit of talking.", "Sing along if you know the words. Nobody can hear you in there."],
  dj_bea: ["Vollgas Rock. Ninety-five point five. Guitars, no nonsense.", "Right. That's how you open a set. Here's another.", "If your windows aren't down for this one, what are you doing?",
    "Bit of a slow one coming up. Only joking. It's not.", "That one's been stuck in my head all week. Now it's in yours.", "Keep your eyes on the road and your volume on eleven.", "Josh Woodward on Vollgas Rock. That voice, honestly."],
  dj_sol: ["Nacht FM. Eighty-eight point four. It's late, and the road is yours.", "Easy now. No rush tonight.", "Lights on, music up, mind somewhere else. Perfect.",
    "If you're out there on your own, you're not. We're here.", "Somewhere between two cities, nowhere to be. Here's the next one.", "Breathe. Drive. Listen."],
  dj_dee: ["Drift FM, one-oh-seven point one. Low end, no limits.", "Man's back with more. Don't touch that dial.", "That bass, though. Your speakers alright?",
    "Sideways is a lifestyle, still. Next tune.", "Big up the late night crews. This one's heavy.", "Real talk, this next one slaps."],
};
export const SONG_INTRO = { dj_kaz: 'That was {song}.', dj_bea: 'That was {song}.', dj_sol: 'That was {song}.', dj_dee: 'That was {song}.' };

// reports: opener, items, sign-off
export const TRAFFIC = {
  open: { dj_kaz: ["Quick one on the traffic.", "Traffic now. Listen up."], dj_bea: ["Traffic, then.", "Here's how the roads are looking."],
    dj_sol: ["The roads, for those still out there.", "A word on the traffic."], dj_dee: ["Traffic check, yeah.", "Roads update, quick time."] },
  items: ["On the A7 near Kassel, a lorry has broken down on the hard shoulder. Watch out.", "The A9 towards Munich is slow around Ingolstadt. Roadworks, one lane only.",
    "Speed checks reported on the A3 near Frankfurt. You've been warned.", "On the A1 near Bremen, everything's moving nicely. All clear.",
    "An accident on the A8 at Stuttgart has been cleared. Traffic's picking up again.", "There's debris on the A2 near Hanover, left lane. Take it easy.",
    "Long queues at the Kassel junction on the A7. Give it twenty minutes extra.", "The A5 past Karlsruhe is clear both ways. Lovely.",
    "Police are on the A9 near Nuremberg. Mind your speed.", "A slow convoy of lorries on the A7, heading north. Patience."],
  close: { dj_kaz: ["That's your traffic. Drive safe, yeah.", "Stay sharp out there."], dj_bea: ["That's the roads. Back to the music.", "Mind how you go."],
    dj_sol: ["Go gently.", "That's all. Back to the night."], dj_dee: ["That's it. Stay safe, still.", "Easy on them roads."] },
};
export const WEATHER = {
  open: { dj_kaz: ["Weather now."], dj_bea: ["Quick look at the weather."], dj_sol: ["The weather, tonight."], dj_dee: ["Weather, real quick."] },
  // keyed by what the game's sky is doing
  items: {
    clear_day: ["Clear skies out there. Sunglasses on, visor down.", "Blue sky and dry roads. Couldn't ask for more."],
    clear_night: ["Clear and cold tonight, with stars all the way. Watch for frost.", "A clear night. Dry roads, good visibility."],
    cloudy: ["Grey and cloudy, but it's staying dry for now.", "Cloud cover all day. No rain expected yet."],
    overcast: ["Heavy cloud coming in. It could turn wet later.", "Dull and grey out there. Lights on, maybe."],
    rain: ["Rain across most of the country. Spray on the Autobahn, so keep your distance.", "It's wet out there. Braking distances double, remember."],
    storm: ["Thunderstorms moving through. Heavy rain, strong winds. Slow down.", "Storm warning. If you can, take a break at the next services."],
    mist: ["Thick fog in places. Fog lights on, and don't follow too close.", "Visibility's down to a hundred metres in the fog. Take it slow."],
    snow: ["Snow falling, and it's settling. Winter tyres, please.", "Snow on the roads tonight. Gentle on the throttle."],
  },
  close: { dj_kaz: ["That's the weather. Back to the tunes."], dj_bea: ["Right. Music."], dj_sol: ["Back to the music."], dj_dee: ["Back to the beats."] },
};

/** the recorded line naming a song */
export const songLine = (dj, song) => SONG_INTRO[dj].replace('{song}', `${song.t}, by ${song.a}`);
