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

/** Schedules every note of a tune from `start` (context time). Returns the tune's own bus and its end time. */
export function scheduleTune(ctx, output, tune, start, times = 2) {
  const bus = ctx.createGain(), beat = 60 / tune.bpm, notes = parse(tune);
  const length = notes.reduce((sum, note) => sum + note.beats, 0) * beat;
  bus.connect(output);
  // Each tune is played through twice; the tunes are short.
  for (let pass = 0; pass < times; pass++) {
    for (const note of notes) {
      if (note.midi === null) continue;
      const when = start + pass * length + note.at * beat;
      strike(ctx, bus, note.midi, when, 0.5, 1.9);
      // The first note of each bar is doubled an octave lower, softly, to give the tune a floor.
      if (note.barStart) strike(ctx, bus, note.midi - 12, when, 0.22, 2.6);
    }
    // Sleigh bells keep time underneath, a little stronger at the start of each bar.
    const beats = Math.round(length / beat);
    for (let b = 0; b < beats; b++) {
      const inBar = b - tune.pickup, downbeat = inBar >= 0 && inBar % tune.bar === 0;
      if (tune.bells === 'bar' ? !downbeat : tune.bells !== 'beat') continue;
      jingle(ctx, bus, start + pass * length + b * beat, downbeat ? (tune.bells === 'bar' ? 0.05 : 0.1) : 0.06);
    }
  }
  return { bus, end: start + times * length };
}

/**
 * The playlist player. Plays the tunes in order, forever, starting from a random one.
 * `onChange` is called whenever the tune or the playing state changes.
 */
export function createPlayer(onChange = () => { }) {
  let ctx = null, output = null, current = null, timer = null, wanted = false, playing = false, title = '';
  let index = Math.floor(Math.random() * TUNES.length);

  function playNext(at) {
    const tune = TUNES[index];
    index = (index + 1) % TUNES.length;
    current = scheduleTune(ctx, output, tune, Math.max(at, ctx.currentTime + 0.1));
    title = tune.name;
    onChange();
    // Wake up a second before this tune ends to line up the next one after a short pause.
    const end = current.end;
    timer = setTimeout(() => playNext(end + 1.3), Math.max(0, (end - ctx.currentTime - 1) * 1000));
  }

  // Browsers keep an audio context suspended until the visitor has interacted with the page.
  function sync() {
    if (wanted && !playing && ctx.state === 'running') { playing = true; playNext(ctx.currentTime + 0.15); }
  }

  return {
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
      if (!ctx || !playing) return;
      playing = false; title = '';
      clearTimeout(timer);
      // Fade the tune out quickly, then drop it so none of its remaining notes can sound later.
      const old = current.bus;
      old.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      setTimeout(() => { old.disconnect(); if (!wanted) ctx.suspend(); }, 400);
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
}
