// Background music: public-domain Christmas carols played by a small music-box synthesiser.
//
// There are no audio files. Each tune is written out below as notes and generated in the browser with the
// Web Audio API, so there is nothing to download and no recording to license. All six melodies are traditional
// or were published before 1860.
//
// Tune format:
//   bpm     beats per minute
//   bar     beats in a bar
//   pickup  beats before the first full bar (0 if the tune starts on the bar)
//   shift   semitones to move the written notes up, into music-box range
//   bells   sleigh bells on every 'beat', or only at the start of each 'bar' for a gentler tune
//   notes   "pitch:beats" separated by spaces. "-" is a rest. "|" marks a bar line and is only there for
//           checking: every bar must add up.

export const TUNES = [
  {
    name: 'Jingle Bells', bpm: 204, bar: 4, pickup: 0, shift: 19, bells: 'beat', notes: `
      E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:.5 | E4:4 |
      F4:1 F4:1 F4:1.5 F4:.5 | F4:1 E4:1 E4:1 E4:.5 E4:.5 | E4:1 D4:1 D4:1 E4:1 | D4:2 G4:2 |
      E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:.5 | E4:4 |
      F4:1 F4:1 F4:1.5 F4:.5 | F4:1 E4:1 E4:1 E4:.5 E4:.5 | G4:1 G4:1 F4:1 D4:1 | C4:4`,
  },
  {
    name: 'Silent Night', bpm: 118, bar: 3, pickup: 0, shift: 12, bells: 'bar', notes: `
      G4:1.5 A4:.5 G4:1 | E4:3 | G4:1.5 A4:.5 G4:1 | E4:3 |
      D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 |
      A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 |
      A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 |
      D5:2 D5:1 | F5:1.5 D5:.5 B4:1 | C5:3 | E5:3 |
      C5:1 G4:1 E4:1 | G4:1.5 F4:.5 D4:1 | C4:3 | -:3`,
  },
  {
    name: 'Deck the Halls', bpm: 170, bar: 4, pickup: 0, shift: 14, bells: 'beat', notes: `
      G4:1.5 F4:.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 | C4:1 B3:1 C4:2 |
      G4:1.5 F4:.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 | C4:1 B3:1 C4:2 |
      D4:1.5 E4:.5 F4:1 D4:1 | E4:1.5 F4:.5 G4:1 D4:1 | E4:.5 F#4:.5 G4:1 A4:.5 B4:.5 C5:1 | B4:1 A4:1 G4:2 |
      G4:1.5 F4:.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 | E4:1 D4:1 C4:2`,
  },
  {
    name: 'We Wish You a Merry Christmas', bpm: 174, bar: 3, pickup: 1, shift: 7, bells: 'beat', notes: `
      G4:1 | C5:1 C5:.5 D5:.5 C5:.5 B4:.5 | A4:1 A4:1 A4:1 | D5:1 D5:.5 E5:.5 D5:.5 C5:.5 | B4:1 G4:1 G4:1 |
      E5:1 E5:.5 F5:.5 E5:.5 D5:.5 | C5:1 A4:1 G4:.5 G4:.5 | A4:1 D5:1 B4:1 | C5:2 G4:1 |
      C5:1 C5:1 C5:1 | B4:2 B4:1 | C5:1 B4:1 A4:1 | G4:2 D5:1 |
      E5:1 D5:1 C5:1 | G5:1 G4:1 G4:.5 G4:.5 | A4:1 D5:1 B4:1 | C5:2`,
  },
  {
    name: 'O Christmas Tree', bpm: 118, bar: 3, pickup: 1, shift: 14, bells: 'beat', notes: `
      C4:1 | F4:.75 F4:.25 F4:1 G4:1 | A4:.75 A4:.25 A4:1.5 A4:.5 | G4:.5 A4:.5 Bb4:1 E4:1 | G4:1 F4:1 C4:1 |
      F4:.75 F4:.25 F4:1 G4:1 | A4:.75 A4:.25 A4:1.5 A4:.5 | G4:.5 A4:.5 Bb4:1 E4:1 | G4:1 F4:1 -:.5 C5:.5 |
      C5:.5 A4:.5 D5:1.5 C5:.5 | C5:.5 Bb4:.5 Bb4:1.5 Bb4:.5 | Bb4:.5 G4:.5 C5:1.5 Bb4:.5 | Bb4:.5 A4:.5 A4:1 C4:1 |
      F4:.75 F4:.25 F4:1 G4:1 | A4:.75 A4:.25 A4:1.5 A4:.5 | G4:.5 A4:.5 Bb4:1 E4:1 | G4:1 F4:2`,
  },
  {
    name: 'Joy to the World', bpm: 208, bar: 4, pickup: 0, shift: 14, bells: 'beat', notes: `
      C5:2 B4:1.5 A4:.5 | G4:3 F4:1 | E4:2 D4:2 | C4:3 G4:1 |
      A4:3 A4:1 | B4:3 B4:1 | C5:3 C5:1 |
      C5:1 B4:1 A4:1 G4:1 | G4:1.5 F4:.5 E4:1 C5:1 | C5:1 B4:1 A4:1 G4:1 | G4:1.5 F4:.5 E4:1 E4:1 |
      E4:1 E4:1 E4:1 E4:.5 F4:.5 | G4:3 F4:.5 E4:.5 | D4:1 D4:1 D4:1 D4:.5 E4:.5 | F4:3 E4:.5 D4:.5 |
      C4:1 C5:2 A4:1 | G4:1.5 F4:.5 E4:1 F4:1 | E4:2 D4:2 | C4:4`,
  },
];

const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Turns a tune's text into [{ midi | null, beats, at, barStart }], with `at` in beats from the start. */
export function parse(tune) {
  const out = [];
  let at = 0;
  for (const token of tune.notes.split(/\s+/)) {
    if (!token || token === '|') continue;
    const [pitch, length] = token.split(':');
    const beats = Number(length);
    let midi = null;
    if (pitch !== '-') {
      const m = /^([A-G])([#b]?)(\d)$/.exec(pitch);
      if (!m || !(beats > 0)) throw new Error('Bad note "' + token + '" in ' + tune.name);
      midi = (Number(m[3]) + 1) * 12 + STEPS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + tune.shift;
    }
    const sinceFirstBar = at - tune.pickup;
    const barStart = sinceFirstBar > -1e-6 && Math.abs(sinceFirstBar / tune.bar - Math.round(sinceFirstBar / tune.bar)) < 1e-6;
    out.push({ midi, beats, at, barStart });
    at += beats;
  }
  return out;
}

const hertz = midi => 440 * 2 ** ((midi - 69) / 12);

// One struck tine: a pure tone with three quieter overtones (they give it its sparkle), a sharp attack and a ring.
function strike(ctx, bus, midi, when, level, ring) {
  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(0.0001, when);
  envelope.gain.exponentialRampToValueAtTime(level, when + 0.006);
  envelope.gain.exponentialRampToValueAtTime(0.0001, when + ring);
  envelope.connect(bus);
  for (const [multiple, amount] of [[1, 1], [2, 0.34], [3.01, 0.12], [4.02, 0.05]]) {
    const tone = ctx.createOscillator(), part = ctx.createGain();
    tone.frequency.value = hertz(midi) * multiple;
    part.gain.value = amount;
    tone.connect(part).connect(envelope);
    tone.start(when);
    tone.stop(when + ring + 0.05);
  }
}

// Plain noise, shared by every sleigh-bell shake on one audio context.
const noiseFor = new WeakMap();
function noise(ctx) {
  if (!noiseFor.has(ctx)) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseFor.set(ctx, buffer);
  }
  return noiseFor.get(ctx);
}

// One shake of sleigh bells: two quick bursts of bright, narrow-band noise.
function jingle(ctx, bus, when, level) {
  for (const [delay, amount] of [[0, 1], [0.045, 0.55]]) {
    const source = ctx.createBufferSource(), band = ctx.createBiquadFilter(), envelope = ctx.createGain();
    const at = when + delay;
    source.buffer = noise(ctx);
    band.type = 'bandpass';
    band.frequency.value = 7600;
    band.Q.value = 2.5;
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(level * amount, at + 0.004);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.11);
    source.connect(band).connect(envelope).connect(bus);
    source.start(at, Math.random() * 0.5, 0.15);
  }
}

// A short burst of fading noise, used as the room the music box sits in.
function room(ctx, seconds) {
  const length = Math.floor(ctx.sampleRate * seconds), buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  return buffer;
}

/** Builds the shared output chain on any audio context and returns the node tunes should connect to. */
export function buildOutput(ctx, volume = 0.2) {
  const input = ctx.createGain(), wet = ctx.createGain(), master = ctx.createGain();
  const reverb = ctx.createConvolver(), limiter = ctx.createDynamicsCompressor();
  reverb.buffer = room(ctx, 2.4);
  wet.gain.value = 0.3;
  master.gain.value = volume;
  input.connect(master);
  input.connect(reverb).connect(wet).connect(master);
  master.connect(limiter).connect(ctx.destination);
  return input;
}

/**
 * A tune written out as everything that sounds in it, in order of time. Each sound is either a struck note,
 * { at, midi, level, ring }, or a shake of sleigh bells, { at, bells } (bells is how loud). 'at' is in seconds
 * from the tune's start. Returns { sounds, length }, the length in seconds.
 */
export function score(tune, times = 2) {
  const beat = 60 / tune.bpm, notes = parse(tune), sounds = [];
  const once = notes.reduce((sum, note) => sum + note.beats, 0) * beat;
  // Each tune is played through twice; the tunes are short.
  for (let pass = 0; pass < times; pass++) {
    for (const note of notes) {
      if (note.midi === null) continue;
      const at = pass * once + note.at * beat;
      sounds.push({ at, midi: note.midi, level: 0.5, ring: 1.9 });
      // The first note of each bar is doubled an octave lower, softly, to give the tune a floor.
      if (note.barStart) sounds.push({ at, midi: note.midi - 12, level: 0.22, ring: 2.6 });
    }
    // Sleigh bells keep time underneath, a little stronger at the start of each bar.
    const beats = Math.round(once / beat);
    for (let b = 0; b < beats; b++) {
      const inBar = b - tune.pickup, downbeat = inBar >= 0 && inBar % tune.bar === 0;
      if (tune.bells === 'bar' ? !downbeat : tune.bells !== 'beat') continue;
      sounds.push({ at: pass * once + b * beat, bells: downbeat ? (tune.bells === 'bar' ? 0.05 : 0.1) : 0.06 });
    }
  }
  sounds.sort((a, b) => a.at - b.at);
  return { sounds, length: times * once };
}

// How far ahead of the music its notes are made ready, and how often the player looks whether more are due,
// both in seconds. Far enough ahead that a browser slowing a hidden tab's timers down to one a second never
// leaves a gap; near enough that only a handful of notes exist at any moment. (Making a whole tune ready at
// once meant about two thousand sound generators at a time, and weaker devices crackled under them.)
const AHEAD = 2.5, LOOK_EVERY = 0.4;
// The pause between two tunes, and how long a tune's last notes go on ringing after its end.
const PAUSE = 1.3, RING_OUT = 4;
// A gap this long between two looks means the device slept or the page was frozen. Browsers sometimes come
// back from that with their sound garbled, and stay that way, so the player then starts over with new equipment.
const LONG_NAP = 20;

/**
 * The playlist player. Plays the tunes in order, forever, starting from a random one.
 * 'onChange' is called whenever the tune or the playing state changes.
 */
export function createPlayer(onChange = () => { }) {
  let ctx = null, output = null, wanted = false, playing = false, title = '';
  let index = Math.floor(Math.random() * TUNES.length);
  // The tune being played: { name, sounds, next, start, end, bus, announced }, with 'next' the first sound not
  // yet made ready. 'fading' is the tune before it, kept until its last notes have rung out.
  let piece = null, fading = null;
  let ticker = null, settling = null, lastLook = 0, lastTime = -1, stuck = 0, quietSince = 0, stale = false;

  function begin(at) {
    const tune = TUNES[index];
    index = (index + 1) % TUNES.length;
    const { sounds, length } = score(tune), bus = ctx.createGain();
    bus.connect(output);
    if (fading) fading.bus.disconnect();
    fading = piece;
    piece = { name: tune.name, sounds, next: 0, start: at, end: at + length, bus, announced: false };
  }

  // Runs a few times a second while the music plays: makes ready whatever sounds within the next moments.
  function look() {
    const wall = Date.now() / 1000;
    if (lastLook && wall - lastLook > LONG_NAP) stale = true;
    lastLook = wall;
    // After a long nap, start afresh. While the page is still out of sight that can wait until it is looked at
    // again: a hidden page may only get to run once a minute, and would start over every time.
    if (stale && !document.hidden) { startOver(); return; }

    if (ctx.state !== 'running') {
      // Something outside the page has paused the sound (a phone call, the browser itself). Ask for it back,
      // and if it doesn't come within a couple of seconds, say so: the page then waits for a tap.
      ctx.resume().catch(() => { });
      if (!quietSince) quietSince = wall;
      else if (wall - quietSince > 2) { rest(); onChange(); }
      return;
    }
    quietSince = 0;
    const now = ctx.currentTime;
    // The clock of a working audio context always moves. One that stands still is broken.
    if (now !== lastTime) stuck = 0;
    else if (++stuck >= 4) { startOver(); return; }
    lastTime = now;

    if (fading && now > fading.end + RING_OUT) { fading.bus.disconnect(); fading = null; }
    for (;;) {
      if (!piece || piece.next >= piece.sounds.length) {
        // Line up the next tune after a short pause, once that moment is near enough.
        const from = piece ? piece.end + PAUSE : now + 0.15;
        if (piece && from > now + AHEAD) break;
        begin(Math.max(from, now + 0.1));
        continue;
      }
      const sound = piece.sounds[piece.next], when = piece.start + sound.at;
      if (when > now + AHEAD) break;
      piece.next++;
      // A note whose moment has passed is left out, never played late. After a hiccup the tune carries on
      // from where it should be by now, instead of every missed note sounding at once.
      if (when < now + 0.01) continue;
      if (sound.bells) jingle(ctx, piece.bus, when, sound.bells);
      else strike(ctx, piece.bus, sound.midi, when, sound.level, sound.ring);
    }
    if (!piece.announced && now >= piece.start - 0.4) { piece.announced = true; title = piece.name; onChange(); }
  }

  // Stops looking. The tune keeps its place, so it can carry on from there.
  function rest() {
    clearInterval(ticker); ticker = null;
    playing = false; quietSince = 0; stuck = 0; lastLook = 0; lastTime = -1;
  }

  // Browsers keep an audio context suspended until the visitor has interacted with the page.
  function sync() {
    if (!ctx || !wanted || playing || ctx.state !== 'running') return;
    playing = true;
    ticker = setInterval(look, LOOK_EVERY * 1000);
    look();
    onChange();
  }

  // Throws the audio equipment away and builds it anew. The tune that was on starts again from its top.
  function startOver() {
    const old = ctx;
    if (piece) index = (index + TUNES.length - 1) % TUNES.length;
    rest();
    piece = fading = null; title = ''; stale = false;
    ctx = null; output = null;
    old.removeEventListener('statechange', sync);
    try { Promise.resolve(old.close()).catch(() => { }); } catch (err) { }
    onChange();
    if (wanted) player.start();
  }

  // New headphones or speakers can garble the sound in the same way. Where the browser says when that happens
  // (not all do), the same remedy is applied, a moment after the change has settled.
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', () => {
      clearTimeout(settling);
      settling = setTimeout(() => { if (ctx && playing) startOver(); }, 800);
    });
  }

  const player = {
    /** Call from a click or key press. Safe to call again. */
    start() {
      wanted = true;
      if (!ctx) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        ctx = new Context();
        output = buildOutput(ctx);
        ctx.addEventListener('statechange', sync);
      }
      ctx.resume().then(sync, () => { });
      sync();
    },
    stop() {
      wanted = false;
      if (!ctx) return;
      rest();
      title = '';
      // Fade whatever is sounding out quickly, then drop it so none of its waiting notes can sound later.
      const old = ctx, leaving = [piece, fading].filter(Boolean);
      piece = fading = null;
      for (const one of leaving) one.bus.gain.setTargetAtTime(0, old.currentTime, 0.05);
      setTimeout(() => {
        for (const one of leaving) one.bus.disconnect();
        if (!wanted && ctx === old) old.suspend();
      }, 400);
      onChange();
    },
    /** A short rising flourish for the moment a star is charted. Silent unless the music is playing. */
    chime() {
      if (!playing) return;
      [84, 88, 91, 96].forEach((midi, i) => strike(ctx, output, midi, ctx.currentTime + 0.05 + i * 0.09, 0.45, 2.4));
    },
    get playing() { return playing; },
    get title() { return title; },
  };
  return player;
}
