import { check, clean, normalize } from './moderation.js';
import { CHAIN, planted } from './config.js';
import { veilOf } from './veil.js';
import { createPlayer } from './music.js';
import { pickAccount, pickWallet } from './picker.js';

const N = 1000, MIN = 3, LIMIT = 140, GA = Math.PI * (3 - Math.sqrt(5)), PHI = 0.24, TAU = Math.PI * 2;
// The starlights, in the contract's order: a star's "glow" number is its place in this list.
const TINTS = [
  { name: 'Amber', rgb: '227,184,102' }, { name: 'Ivory', rgb: '241,232,212' }, { name: 'Frost', rgb: '169,196,232' },
  { name: 'Ember', rgb: '238,142,114' }, { name: 'Spruce', rgb: '159,211,168' }, { name: 'Plum', rgb: '212,174,234' },
];
// How many brightenings make a star as bright as it gets on the tree. More still count, and still show in
// the number beside the greeting; the star just doesn't grow any further. (See `lit` in draw.)
const FULLY_LIT = 10, LIT_AT_FULL = 1 - Math.exp(-FULLY_LIT / 4);
const POOL = [
  'Merry Christmas from Lisbon', 'Peace and low fees to all', 'Happy holidays, builders', 'God jul från Stockholm',
  'Feliz Natal a todos', 'Frohe Weihnachten aus Berlin', 'Joyeux Noël à toute la communauté', 'Buone feste a tutti',
  'Wesołych Świąt', 'Linksmų Kalėdų visiems', 'Feliz Navidad desde Buenos Aires', 'Warm wishes to every validator',
  'May your ledgers always close', 'Light, rest and good company', 'To the next year of building',
  'Thank you for a kind community', 'Hyvää joulua', 'Vrolijk kerstfeest', 'Crăciun fericit', 'Maligayang Pasko',
  'Boas festas do Brasil', 'Sending warmth from Lagos', 'Snow here, sunshine wherever you are',
  'For my mother, who taught me to give', 'Five seconds to finality, a lifetime of friends', 'Glædelig jul',
  'Nollaig shona daoibh', 'Season’s greetings from Nairobi', 'The first star I ever charted', 'メリークリスマス',
  '즐거운 성탄절 보내세요', 'С Рождеством', 'Καλά Χριστούγεννα', 'Joy to the whole network'
];
const $ = s => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// --- Networks ---
// Each network has its own tree. Where the contract is planted (config.js) the stars are read from it. Where
// it is not, the tree is a rehearsal: filled with sample stars, and charting sends nothing.
const NETWORKS = {
  testnet: { name: 'Testnet', explorer: 'testnet', sample: { seed: 20261225, count: 412 } },
  mainnet: { name: 'Mainnet', explorer: 'public', sample: { seed: 20261224, count: 268 } },
};
// True only for the networks listed above. A plain NETWORKS[name] lookup would also accept words like
// "constructor", which every object answers to, and a link carrying one would break the page.
const known = name => typeof name === 'string' && Object.hasOwn(NETWORKS, name);
// What a first-time visitor sees: the real tree on the main network. (Somebody who has chosen a network
// before keeps their choice, and a link that names a network wins over both.)
const DEFAULT_NETWORK = 'mainnet';
const NETWORK_KEY = 'arbor-network';
// A link's ?network= wins, then the visitor's last choice, then the default.
function startingNetwork() {
  const fromUrl = new URLSearchParams(location.search).get('network');
  if (known(fromUrl)) return fromUrl;
  try { const saved = localStorage.getItem(NETWORK_KEY); if (known(saved)) return saved; } catch (err) { }
  return DEFAULT_NETWORK;
}
let network = startingNetwork();

const short = a => a.slice(0, 4) + '…' + a.slice(-4);
// Greetings are written by other people, and not all of them through this page. Whatever can't be seen is
// dropped before a greeting is shown, so one can't disguise what it says. See clean() in moderation.js.
const tidy = clean;
// Account page on the Stellar Expert explorer, for the network being viewed.
const explorer = addr => 'https://stellar.expert/explorer/' + NETWORKS[network].explorer + '/account/' + encodeURIComponent(addr);
// The same explorer's page for one transaction, or '' for anything that is not a transaction's hash.
const explorerTx = hash => /^[0-9a-f]{64}$/.test(hash || '') ? 'https://stellar.expert/explorer/' + NETWORKS[network].explorer + '/tx/' + hash : '';
// This page's address for the network being viewed and, optionally, one star. The star is in the address
// proper, not after a "#", so that a server can see it and build a preview for shared links later.
const pageUrl = (slot = null) => location.pathname + '?network=' + network + (slot === null ? '' : '&star=' + (slot + 1));
// The greeting as it will be stored: line breaks and runs of spaces become single spaces.
const greeting = () => normalize($('#msg').value);
const no = slot => 'No. ' + (slot + 1);
// The tree measures a greeting in bytes: a plain letter is one, an accented letter or one from another
// alphabet is usually two, an emoji four. The page calls them "symbols", which is friendlier, and explains
// the difference only when a greeting actually contains such letters (see the note under the text box).
const bytes = s => new TextEncoder().encode(s).length;
const symbols = count => count + (count === 1 ? ' symbol' : ' symbols');

const T = new Float32Array(N), RAD = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const t = Math.sqrt((i + 0.5) / N), tier = t * 5 - Math.floor(t * 5);
  T[i] = t; RAD[i] = (0.08 + 0.92 * t) * (0.78 + 0.22 * tier);
}
const where = slot => T[slot] < 0.45 ? 'the crown' : T[slot] < 0.75 ? 'the middle boughs' : 'the lower boughs';

// Sample data: invented greetings and addresses, different for each network.
function sampleTree({ seed, count }) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const fakeAddr = () => { let a = 'G'; for (let i = 0; i < 55; i++) a += B32[Math.floor(rnd() * 32)]; return a; };
  const stars = new Map(), arrivals = [];
  const order = Array.from({ length: N }, (_, i) => i);
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[order[i], order[j]] = [order[j], order[i]]; }
  for (let k = 0; k < count; k++) {
    const r = rnd();
    const e = { slot: order[k], msg: POOL[Math.floor(rnd() * POOL.length)], addr: fakeAddr(), tint: r < 0.24 ? 0 : r < 0.62 ? 1 : r < 0.8 ? 2 : r < 0.88 ? 3 : r < 0.95 ? 4 : 5, mag: 0.75 + Math.pow(rnd(), 2.2) * 1.1, at: Date.now() - (count - k) * 47 * 60000 };
    // The largest of the invented stars have been brightened, by up to a dozen invented wallets.
    e.shine = e.mag > 1.3 ? 1 + Math.round((e.mag - 1.3) / 0.55 * 11) : 0;
    stars.set(e.slot, e); arrivals.push(e);
  }
  return { stars, arrivals };
}
const trees = {};
// The two preview aids (?sample= here and ?date= further down) only work when the page is opened from this
// computer. On the live site they are ignored, so a crafted link can't make it look empty, full or closed.
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
// Preview aid while the tree is sample data: ?sample=0 shows an empty tree, ?sample=1000 a full one.
const sampleParam = LOCAL ? new URLSearchParams(location.search).get('sample') : null;
const sampleCount = net => sampleParam === null || !Number.isFinite(Number(sampleParam))
  ? NETWORKS[net].sample.count : Math.max(0, Math.min(N, Math.floor(Number(sampleParam))));
// --- Greetings this page doesn't show ---
// The contract has no way to remove a greeting, but the page can decline to display one: one on the hide
// list, or one its own filter would have refused (see veil.js). Such a star is "veiled". It keeps its place
// and still counts; it is drawn as a small plain point, without words or address.

// A tree is { stars, arrivals, state }. state is 'sample' for a rehearsal; for a planted tree it is 'loading'
// until the first read from the network, then 'ready', or 'failed' if that first read didn't work.
function treeFor(net) {
  if (trees[net]) return trees[net];
  if (planted(net)) return trees[net] = { stars: new Map(), arrivals: [], state: 'loading' };
  const sample = sampleTree({ seed: NETWORKS[net].sample.seed, count: sampleCount(net) });
  for (const e of sample.arrivals) e.veil = veilOf(net, e);
  return trees[net] = { ...sample, state: 'sample' };
}
// The tree on screen. Reassigned when the network is switched, and whenever a planted tree is read again.
let { stars, arrivals } = treeFor(network);
const treeState = () => treeFor(network).state;

const bg = $('#bg'), sky = $('#sky'), bctx = bg.getContext('2d'), ctx = sky.getContext('2d');
const labelEl = $('#label'), sheet = $('#sheet'), cat = $('#cat'), topEl = $('#top'), ctaEl = $('.cta');
const cardEl = $('#card'), emptyEl = $('#empty-tree');
let W = 0, H = 0, DPR = 1;
const view = { cx: 0, top: 0, hc: 0, ready: false };
const sx = new Float32Array(N), sy = new Float32Array(N), sz = new Float32Array(N);
let rot = 0.6, vel = 0, rotGoal = null, dragging = false;
// Which way the tree turns when left alone: 1 or -1. It starts one way and, after that, keeps going whichever
// way the visitor last turned it.
let spin = 1;
let hover = null, selected = null, chosen = null, step = null, mine = null, labelKey = '';
// A place the visitor asked for by number that turned out to be taken: its star is ringed on the tree while
// the sheet says what it carries. Cleared as soon as a place is chosen or the step is left.
let peek = null;
let cardKey = '', cardSlot = null, emptyShown = false, burst = null;
// When the tree on screen was last swapped for another (a switch of network, or a planted tree's stars
// arriving), in seconds on the animation clock. For a moment after that the tree pops open from its middle.
let poppedAt = -Infinity;
const POP = 0.6;
const pop = () => { poppedAt = performance.now() / 1000; };

// --- Season ---
// The top star lights on Christmas Day, at the visitor's own midnight, and then stays lit. When charting
// opens and closes is the tree's own business: see season() below.
const SEASON = 2026;
const LIT_FROM = new Date(SEASON, 11, 25).getTime();
// When charting opens and closes. A planted tree knows its own season: its gardener chose it when the
// contract was deployed, and the page asks the contract (see readSeason in chain.js). These dates, 1 December
// to the end of 6 January in UTC, are what the page assumes until the contract has answered, and what a
// rehearsal tree uses for closing. A rehearsal tree has no contract to say "too early", so it is always open
// for trying things out.
const USUAL_SEASON = { opens: Date.UTC(SEASON, 11, 1), closes: Date.UTC(SEASON + 1, 0, 7) };
const season = () => treeFor(network).season || USUAL_SEASON;
// How many of the starlights this tree takes. A planted tree says so itself; an older one knows only the
// first three, which is also what the page assumes until the tree has answered. A rehearsal offers them all.
const starlights = () => Math.min(TINTS.length, (treeFor(network).season || {}).glows || (planted(network) ? 3 : TINTS.length));
const tooEarly = () => planted(network) && today() < season().opens;
// Days as the contract counts them, in UTC: "1 December", "6 Jan". The last day is the one that ends at closing.
const utcDay = (time, month) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month, timeZone: 'UTC' });
const openingDay = () => utcDay(season().opens, 'long'), lastDay = () => utcDay(season().closes - 1, 'short');
// Preview aid: ?date=2026-12-26 shows the page as it will look on that day.
const pretend = LOCAL ? Date.parse(new URLSearchParams(location.search).get('date') || '') : NaN;
const today = () => Number.isFinite(pretend) ? pretend : Date.now();
let christmas = false, closed = false;
function showSeason() {
  christmas = today() >= LIT_FROM; closed = today() >= season().closes;
  // Only the starlights this tree takes are offered. A choice that is not on offer falls back to Ivory, but
  // only once the tree has said what it takes: a kept draft may be waiting for a colour the tree does have.
  document.querySelectorAll('.tint').forEach(label => { label.hidden = Number(label.querySelector('input').value) >= starlights(); });
  const treeHasSaid = !planted(network) || Boolean(treeFor(network).season);
  if (treeHasSaid && tint() >= starlights()) document.querySelector('input[name="tint"][value="1"]').checked = true;
  const n = Math.ceil((LIT_FROM - today()) / 864e5);
  // Before Christmas this is a figure with a caption, like the count beside it. After, it is a line of words.
  const nights = $('#nights');
  if (closed || christmas) nights.textContent = closed ? 'Christmas ' + SEASON + ' · charting has closed' : 'Merry Christmas · open until ' + lastDay();
  else {
    const figure = document.createElement('b'), caption = document.createElement('span');
    figure.textContent = n; caption.textContent = (n === 1 ? 'night' : 'nights') + ' to Christmas';
    nights.replaceChildren(figure, ' ', caption);
  }
  showWallet();
  // Whether stars can be brightened depends on the season too, and on what the tree has said about itself.
  showShine(); if (cardSlot !== null) askShone(cardSlot);
}

function resize() {
  W = window.innerWidth; H = window.innerHeight; DPR = Math.min(2, window.devicePixelRatio || 1);
  for (const c of [bg, sky]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
  drawBg();
  view.ready = false;
}

function drawBg() {
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = bctx.createRadialGradient(W / 2, H * 0.5, 0, W / 2, H * 0.5, Math.max(W, H) * 0.7);
  g.addColorStop(0, '#111A30'); g.addColorStop(1, '#0A0E1A');
  bctx.fillStyle = g; bctx.fillRect(0, 0, W, H);
  const ox = W / 2, oy = H * 0.52, max = Math.hypot(W, H);
  bctx.lineWidth = 1;
  bctx.strokeStyle = 'rgba(241,232,212,0.045)';
  for (let r = 110; r < max; r += 110) { bctx.beginPath(); bctx.arc(ox, oy, r, 0, TAU); bctx.stroke(); }
  bctx.strokeStyle = 'rgba(241,232,212,0.03)';
  for (let a = 0; a < 24; a++) {
    const c = Math.cos(a * TAU / 24), s = Math.sin(a * TAU / 24);
    bctx.beginPath(); bctx.moveTo(ox + c * 110, oy + s * 110); bctx.lineTo(ox + c * max, oy + s * max); bctx.stroke();
  }
  let s2 = 4242;
  const r2 = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 240; i++) {
    bctx.fillStyle = 'rgba(241,232,212,' + (0.06 + r2() * 0.22).toFixed(3) + ')';
    bctx.beginPath(); bctx.arc(r2() * W, r2() * H, 0.4 + r2() * 0.8, 0, TAU); bctx.fill();
  }
}

function target() {
  const composing = document.body.classList.contains('composing');
  const m = W <= 760;
  const x0 = (!m && document.body.classList.contains('cataloguing')) ? cat.offsetWidth : 0;
  const x1 = (!m && composing) ? W - sheet.offsetWidth : W;
  // On a phone the sheet rises from the bottom, and stands on the on-screen keyboard when that is up.
  const y1 = (m && composing) ? H - covered - sheet.offsetHeight : H;
  const mt = m ? (composing ? 84 : topEl.offsetHeight + 96) : Math.max(128, H * 0.16);
  const clear = H - ctaEl.getBoundingClientRect().top + 18;
  const mb = m ? (composing ? 26 : clear) : Math.max(clear, H * 0.17);
  const availH = Math.max(120, y1 - mt - mb), availW = Math.max(160, x1 - x0 - 72);
  const k = Math.cos(PHI) + 0.42 * Math.sin(PHI);
  const hc = Math.min(availH / k, availW / 0.95);
  return { cx: (x0 + x1) / 2, top: mt + (availH - hc * k) / 2, hc };
}

function turnTo(slot) {
  if (still) { rot = Math.PI / 2 - slot * GA; return; }
  const goal = Math.PI / 2 - slot * GA;
  rotGoal = goal + TAU * Math.round((rot - goal) / TAU);
}

// Each starlight's glow and its four rays are painted once, on small canvases of their own, and stamped onto
// the tree from there. Painting a glow that fades out smoothly, star by star and frame by frame, would be far
// too slow for a thousand stars.
const stamps = [];
function starlight(tint) {
  if (stamps[tint]) return stamps[tint];
  const size = 128, half = size / 2, rgb = TINTS[tint].rgb;
  const glow = document.createElement('canvas'), rays = document.createElement('canvas');
  glow.width = glow.height = rays.width = rays.height = size;
  const g = glow.getContext('2d'), fade = g.createRadialGradient(half, half, 0, half, half, half);
  for (const [at, strength] of [[0, 1], [0.18, 0.5], [0.42, 0.16], [0.7, 0.04], [1, 0]]) fade.addColorStop(at, 'rgba(' + rgb + ',' + strength + ')');
  g.fillStyle = fade; g.fillRect(0, 0, size, size);
  const c = rays.getContext('2d');
  c.lineWidth = 2.6; c.lineCap = 'round';
  for (const [x0, y0, x1, y1] of [[2, half, size - 2, half], [half, 2, half, size - 2]]) {
    const taper = c.createLinearGradient(x0, y0, x1, y1);
    for (const [at, strength] of [[0, 0], [0.3, 0.25], [0.5, 1], [0.7, 0.25], [1, 0]]) taper.addColorStop(at, 'rgba(' + rgb + ',' + strength + ')');
    c.strokeStyle = taper; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  }
  return stamps[tint] = { glow, rays };
}

function draw(time) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const { cx, top, hc } = view, R = hc * 0.42, cp = Math.cos(PHI), sp = Math.sin(PHI);
  // 1.12 enlarges every star, ring and dot together.
  const scale = 1.12 * Math.max(0.62, Math.min(1.3, hc / 560));
  const placing = step === 'place';

  const bare = stars.size === 0 && step === null;
  if (bare !== emptyShown) { emptyShown = bare; emptyEl.hidden = !bare; }
  if (bare) emptyEl.style.transform = 'translate(' + Math.round(cx) + 'px,' + Math.round(top + hc * 0.5) + 'px) translate(-50%, -50%)';

  // A soft glow behind the tree and a pool of light on the ground give it depth.
  const baseY = top + hc * cp, midY = top + hc * 0.56;
  // A tree that has just come on screen unfolds from its middle: out to a touch past its full size and back,
  // its stars fading in on the way. `bloom` is how far open it is (1 when at rest), `fade` how visible.
  const sincePop = time - poppedAt, popping = !still && sincePop >= 0 && sincePop < POP;
  const opened = popping ? sincePop / POP : 1;
  const bloom = popping ? 1 + 2.4 * Math.pow(opened - 1, 3) + 1.4 * Math.pow(opened - 1, 2) : 1;
  const fade = Math.min(1, opened * 1.8);
  const glow = ctx.createRadialGradient(cx, midY, 0, cx, midY, hc * 0.74);
  glow.addColorStop(0, 'rgba(227,184,102,0.10)');
  glow.addColorStop(0.5, 'rgba(130,160,225,0.05)');
  glow.addColorStop(1, 'rgba(130,160,225,0)');
  ctx.fillStyle = glow; ctx.fillRect(cx - hc, top - hc * 0.3, hc * 2, hc * 1.7);
  ctx.save(); ctx.translate(cx, baseY); ctx.scale(1, sp * 1.2);
  const pool = ctx.createRadialGradient(0, 0, R * 0.15, 0, 0, R * 1.6);
  pool.addColorStop(0, 'rgba(241,232,212,0.11)'); pool.addColorStop(1, 'rgba(241,232,212,0)');
  ctx.fillStyle = pool; ctx.beginPath(); ctx.arc(0, 0, R * 1.6, 0, TAU); ctx.fill();
  ctx.restore();

  // The star on top is the focal point: an outline until Christmas Day, then lit.
  const starR = Math.max(17, hc * 0.052), starY = top - starR * 1.05 - 4;
  ctx.strokeStyle = 'rgba(241,232,212,0.16)'; ctx.lineWidth = 1; ctx.setLineDash([2, 5]);
  ctx.beginPath(); ctx.moveTo(cx, starY + starR + 3); ctx.lineTo(cx, baseY + hc * 0.06); ctx.stroke();
  ctx.setLineDash([]);

  for (let k = 1; k <= 5; k++) {
    const t = k / 5, rx = R * (0.08 + 0.92 * t) * bloom, cy = midY + (top + t * hc * cp - midY) * bloom;
    ctx.strokeStyle = 'rgba(241,232,212,' + (k === 5 ? 0.2 : 0.08) + ')';
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, rx * sp, 0, 0, TAU); ctx.stroke();
    if (k === 5) {
      for (let j = 0; j < 72; j++) {
        const a = j * TAU / 72 + rot, c = Math.cos(a), s = Math.sin(a), len = j % 6 === 0 ? 9 : 4;
        const px = cx + rx * c, py = cy + rx * sp * s;
        ctx.strokeStyle = 'rgba(241,232,212,' + (s > 0 ? 0.34 : 0.1) + ')';
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + c * len, py + s * sp * len + (s > 0 ? len * 0.35 : -len * 0.35)); ctx.stroke();
      }
    }
  }

  const breathe = still ? 1 : 0.86 + 0.14 * Math.sin(time * 1.3);
  const halo = ctx.createRadialGradient(cx, starY, 0, cx, starY, starR * 3.2);
  halo.addColorStop(0, 'rgba(227,184,102,' + ((christmas ? 0.42 : 0.15) * breathe).toFixed(3) + ')');
  halo.addColorStop(1, 'rgba(227,184,102,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, starY, starR * 3.2, 0, TAU); ctx.fill();
  // Eight points: long ones up, down and sideways, short ones on the diagonals.
  ctx.beginPath();
  for (let k = 0; k < 16; k++) {
    const a = k * TAU / 16 - Math.PI / 2;
    const reach = k % 2 ? 0.17 : k % 4 ? 0.42 : k % 8 ? 0.8 : 1;
    const px = cx + Math.cos(a) * starR * reach, py = starY + Math.sin(a) * starR * reach;
    if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = christmas ? '#E3B866' : 'rgba(227,184,102,0.14)'; ctx.fill();
  ctx.strokeStyle = '#E3B866'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.fillStyle = '#E3B866'; ctx.beginPath(); ctx.arc(cx, starY, 1.7, 0, TAU); ctx.fill();
  // Its caption sits centred above it, when there is room.
  // It is left out while a panel is open: the tree moves sideways then, and the caption would run into the header.
  const capY = starY - starR - 15, panelOpen = document.body.classList.contains('composing') || document.body.classList.contains('cataloguing');
  if (capY > 30 && !panelOpen) {
    ctx.font = '500 11px Jost, Futura, "Century Gothic", sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(168,160,140,0.9)';
    ctx.fillText(closed ? 'C H R I S T M A S   ' + String(SEASON).split('').join(' ') : christmas ? 'M E R R Y   C H R I S T M A S' : 'L I G H T S   O N   2 5   D E C', cx, capY);
    ctx.textAlign = 'start';
  }

  for (let i = 0; i < N; i++) {
    const r = R * RAD[i], a = i * GA + rot, c = Math.cos(a), s = Math.sin(a);
    sx[i] = cx + r * c * (1 + 0.16 * s * RAD[i]) * bloom;
    sy[i] = midY + (top + T[i] * hc * cp + r * s * sp - midY) * bloom;
    sz[i] = (s + 1) / 2;
  }

  ctx.fillStyle = '#F1E8D4';
  for (let i = 0; i < N; i++) {
    if (stars.has(i)) continue;
    // With no stars yet the free places are drawn brighter, so the tree's shape still reads.
    ctx.globalAlpha = (placing ? 0.2 + 0.45 * sz[i] : stars.size ? 0.05 + 0.17 * sz[i] : 0.12 + 0.3 * sz[i]) * fade;
    ctx.beginPath(); ctx.arc(sx[i], sy[i], placing ? 1.3 * scale : 0.95 * scale, 0, TAU); ctx.fill();
  }

  for (const e of stars.values()) {
    const i = e.slot, z = sz[i];
    if (e.veil) {
      // A greeting this page doesn't show still holds its place: a small plain point, no colour, no sparkle.
      ctx.fillStyle = '#F1E8D4'; ctx.globalAlpha = (0.1 + 0.3 * z) * (placing ? 0.55 : 1) * fade;
      ctx.beginPath(); ctx.arc(sx[i], sy[i], 1.5 * scale, 0, TAU); ctx.fill();
      continue;
    }
    const tw = still ? 1 : 0.84 + 0.16 * Math.sin(time * (1.1 + (i % 7) * 0.23) + i * 12.9898);
    const alpha = (0.14 + 0.86 * Math.pow(z, 1.4)) * tw * (placing ? 0.55 : 1) * fade;
    // A star somebody has brightened is a little larger, has a wider halo and grows four rays. All three
    // grow with the number of wallets that brightened it, the first few counting for most, and stop at
    // FULLY_LIT, so no star drowns its neighbours: `lit` is 0 for none, about a quarter for one, a little
    // over half for three, three quarters for five, and 1 from ten on.
    const lit = e.shine > 0 ? Math.min(1, (1 - Math.exp(-e.shine / 4)) / LIT_AT_FULL) : 0;
    const r = (0.9 + e.mag * 1.15) * (0.42 + 0.9 * z) * scale * (1 + 0.25 * lit);
    const { glow, rays } = starlight(e.tint);
    // Its glow: faint around every star, wider and stronger around a brightened one, fading out to nothing.
    const reach = r * (3.4 + 2.4 * lit);
    ctx.globalAlpha = alpha * (0.2 + 0.45 * lit);
    ctx.drawImage(glow, sx[i] - reach, sy[i] - reach, reach * 2, reach * 2);
    // The star itself, with a paler heart on the ones that face the visitor.
    ctx.fillStyle = 'rgb(' + TINTS[e.tint].rgb + ')';
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.arc(sx[i], sy[i], r, 0, TAU); ctx.fill();
    if (z > 0.5) {
      ctx.fillStyle = '#FFFDF4'; ctx.globalAlpha = alpha * 0.6;
      ctx.beginPath(); ctx.arc(sx[i], sy[i], r * 0.45, 0, TAU); ctx.fill();
    }
    // Four rays, bright at the star and tapering away.
    if (lit && z > 0.35) {
      const f = r * (2.8 + 3.2 * lit);
      ctx.globalAlpha = alpha * (0.6 + 0.4 * lit);
      ctx.drawImage(rays, sx[i] - f, sy[i] - f, f * 2, f * 2);
    }
  }
  ctx.globalAlpha = 1;

  // A newly charted star arrives with a flash, two widening rings and a ring of rays. So does a brightening.
  if (burst && (time - burst.at > 2.2 || !stars.has(burst.slot))) burst = null;
  if (burst && !still) {
    const age = time - burst.at, bx = sx[burst.slot], by = sy[burst.slot];
    const out = 1 - Math.pow(1 - Math.min(1, age / 1.5), 3);
    ctx.strokeStyle = '#E3B866'; ctx.lineWidth = 1.2;
    for (const delay of [0, 0.28]) {
      const p = (age - delay) / 1.5;
      if (p <= 0 || p >= 1) continue;
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.beginPath(); ctx.arc(bx, by, 7 + p * 74, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = Math.max(0, 1 - age / 1.5);
    for (let k = 0; k < 12; k++) {
      const a = k * TAU / 12 + 0.26, r1 = 12 + out * 26, r2 = r1 + 8 + out * 20;
      ctx.beginPath(); ctx.moveTo(bx + Math.cos(a) * r1, by + Math.sin(a) * r1); ctx.lineTo(bx + Math.cos(a) * r2, by + Math.sin(a) * r2); ctx.stroke();
    }
    const flash = Math.max(0, 1 - age / 0.8);
    ctx.globalAlpha = flash; ctx.fillStyle = '#FFF6DC';
    ctx.beginPath(); ctx.arc(bx, by, 3 + flash * 11, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }

  if (mine !== null) { ctx.strokeStyle = 'rgba(227,184,102,0.75)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(sx[mine], sy[mine], 7 * scale, 0, TAU); ctx.stroke(); }

  const drafting = (step === 'place' || step === 'sign' || step === 'sending') && chosen !== null;
  if (placing && peek !== null && stars.has(peek)) {
    ctx.strokeStyle = 'rgba(241,232,212,0.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(sx[peek], sy[peek], 11, 0, TAU); ctx.stroke();
  }
  if (placing && hover !== null && hover !== chosen) {
    ctx.strokeStyle = 'rgba(241,232,212,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(sx[hover], sy[hover], 9, 0, TAU); ctx.stroke();
  }
  // A clicked star gets a card. Whatever the pointer is over, or the draft being placed, gets a lighter label.
  const carded = !drafting && (step === null || step === 'done') && selected !== null && stars.has(selected) ? selected : null;
  const labelled = drafting ? chosen : (hover !== null && hover !== carded ? hover : null);

  setCard(carded);
  if (carded !== null) {
    const fx = sx[carded], fy = sy[carded];
    ctx.strokeStyle = '#E3B866'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(fx, fy, 11, 0, TAU); ctx.stroke();
    let spot = beside(cardEl, fx, fy, cx, 300), lineX, lineY;
    if (spot.room >= 210) {
      lineX = spot.x; lineY = spot.y + 10;
    } else {
      // No room beside the star (a phone): centre the card and put it under or over the star instead.
      cardEl.style.maxWidth = Math.min(320, W - 48) + 'px';
      const w = cardEl.offsetWidth, h = cardEl.offsetHeight, under = fy < H * 0.5;
      spot = { left: (W - w) / 2, y: under ? fy + 28 : fy - h - 28 };
      lineX = Math.max(spot.left + 14, Math.min(spot.left + w - 14, fx)); lineY = under ? spot.y : spot.y + h;
    }
    ctx.strokeStyle = 'rgba(227,184,102,0.7)';
    ctx.beginPath(); ctx.moveTo(fx, fy + (lineY > fy ? 11 : -11)); ctx.lineTo(lineX, lineY); ctx.stroke();
    cardEl.style.transform = 'translate(' + Math.round(spot.left) + 'px,' + Math.round(spot.y) + 'px)';
  }

  if (labelled === null) { setLabel(null); return; }
  const fx = sx[labelled], fy = sy[labelled];
  if (drafting) {
    ctx.fillStyle = 'rgb(' + TINTS[tint()].rgb + ')';
    ctx.beginPath(); ctx.arc(fx, fy, 3 * scale, 0, TAU); ctx.fill();
  }
  const ring = drafting && !still ? 11 + 2.5 * Math.sin(time * 3) : 11;
  ctx.strokeStyle = '#E3B866'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(fx, fy, ring, 0, TAU); ctx.stroke();
  const spot = beside(labelEl, fx, fy, cx, 280);
  ctx.strokeStyle = 'rgba(227,184,102,0.7)';
  ctx.beginPath(); ctx.moveTo(fx + (spot.flip ? -8 : 8), fy - 7); ctx.lineTo(spot.x, spot.y + 8); ctx.stroke();
  setLabel(labelled, drafting, spot.x, spot.y, spot.flip, spot.w);
}

// Where a label or card sits beside a point on the tree: on the roomier side, stopping at an open panel so it is
// never hidden behind one. `room` is the width available on the chosen side.
function beside(el, fx, fy, cx, widest) {
  const wide = W > 760, body = document.body.classList;
  const edgeL = wide && body.contains('cataloguing') ? cat.offsetWidth : 0;
  const edgeR = wide && body.contains('composing') ? W - sheet.offsetWidth : W;
  const roomR = edgeR - 30 - (fx + 44), roomL = fx - 44 - 30 - edgeL;
  let flip = fx < cx;
  if ((flip ? roomL : roomR) < 220) flip = roomL > roomR;
  const room = flip ? roomL : roomR;
  el.style.maxWidth = Math.max(120, Math.min(widest, room)) + 'px';
  const w = el.offsetWidth, x = fx + (flip ? -44 : 44);
  const y = Math.max(34, Math.min(H - el.offsetHeight - 34, fy - 46));
  return { flip, room, w, x, y, left: flip ? x - w : x };
}

// Fills the card for a star, or hides it when given null.
function setCard(slot) {
  if (slot === null) {
    if (cardKey || cardSlot !== null) { cardEl.classList.remove('on'); cardKey = ''; cardSlot = null; dropGlint(); }
    return;
  }
  const key = network + '|' + slot + '|' + (slot === mine) + '|' + (address || '');
  if (key === cardKey) return;
  cardKey = key;
  // A brightening left half done on another star is called off.
  if (slot !== cardSlot) { cardSlot = slot; dropGlint(); }
  const e = stars.get(slot), veiled = !!e.veil;
  cardEl.classList.toggle('veiled', veiled);
  $('#card-no').textContent = no(slot) + (slot === mine ? ' · your star' : '');
  // The same dot on the card. A veiled star is drawn without its colour, so it gets none here either.
  cardEl.style.setProperty('--tint', veiled ? 'transparent' : 'rgb(' + TINTS[e.tint].rgb + ')');
  $('#card-msg').textContent = veiled ? 'This greeting isn’t shown on this page.' : tidy(e.msg);
  // A veiled star shows no address either: a link to the explorer would lead straight to the words.
  $('#card-addr').hidden = veiled;
  $('#card-addr').textContent = veiled ? '' : short(e.addr);
  if (veiled) $('#card-addr').removeAttribute('href'); else $('#card-addr').href = explorer(e.addr);
  $('#card-date').textContent = 'Charted ' + new Date(e.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  $('#card-copy').textContent = 'Copy link';
  showShine(); askShone(slot);
  cardEl.classList.add('on');
}

function setLabel(slot, drafting, lx, ly, flip, lw) {
  if (slot === null) { labelEl.classList.remove('on'); labelKey = ''; return; }
  const draft = greeting();
  const key = slot + '|' + (drafting ? 'd' + draft : 's');
  if (key !== labelKey) {
    labelKey = key;
    const e = stars.get(slot), veiled = !drafting && !!e.veil;
    labelEl.classList.toggle('veiled', veiled);
    labelEl.children[0].textContent = no(slot) + (drafting ? ' · your star' : (slot === mine ? ' · your star' : ''));
    labelEl.children[1].textContent = drafting ? (draft || 'Your greeting') : veiled ? 'Not shown' : tidy(e.msg);
    labelEl.children[2].textContent = drafting ? 'Not yet signed' : veiled ? '' : short(e.addr);
  }
  labelEl.classList.toggle('flip', flip);
  labelEl.style.transform = 'translate(' + Math.round(flip ? lx - lw : lx) + 'px,' + Math.round(ly) + 'px)';
  labelEl.classList.add('on');
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const tg = target();
  if (!view.ready) { Object.assign(view, tg); view.ready = true; }
  else { const k = Math.min(1, dt * 5); view.cx += (tg.cx - view.cx) * k; view.top += (tg.top - view.top) * k; view.hc += (tg.hc - view.hc) * k; }
  if (!dragging) {
    if (rotGoal !== null) {
      const d = rotGoal - rot; rot += d * Math.min(1, dt * 3.5); vel = 0;
      if (Math.abs(d) < 0.002) rotGoal = null;
    } else {
      const paused = still || hover !== null || selected !== null || step === 'place' || step === 'sign' || step === 'sending';
      vel += ((paused ? 0 : 0.07 * spin) - vel) * Math.min(1, dt * 2);
      rot += vel * dt;
    }
  }
  draw(now / 1000);
  requestAnimationFrame(frame);
}

function nearest(x, y, wantEmpty, reach) {
  let best = null, bd = reach * reach;
  for (let i = 0; i < N; i++) {
    if (stars.has(i) === wantEmpty || sz[i] < 0.38) continue;
    const dx = sx[i] - x, dy = sy[i] - y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

let downX = 0, lastX = 0, moved = 0, drift = 0;
sky.addEventListener('pointerdown', e => {
  dragging = true; rotGoal = null; downX = lastX = e.clientX; moved = 0; drift = 0;
  sky.setPointerCapture(e.pointerId); sky.classList.add('dragging');
});
sky.addEventListener('pointermove', e => {
  if (dragging) {
    const dx = e.clientX - lastX; lastX = e.clientX; moved = Math.max(moved, Math.abs(e.clientX - downX));
    // The near side of the tree follows the finger: drag right and the stars facing you move right. (A
    // larger angle carries the near side to the left, hence the minus signs.) Letting go keeps it turning
    // the same way for a moment.
    if (moved > 4) { rot -= dx * 0.006; vel = Math.max(-3, Math.min(3, -dx * 0.36)); hover = null; }
    // Which way the finger has been heading lately, smoothed, so a wobble at the very end of a drag doesn't
    // count as changing direction.
    drift = drift * 0.6 + dx * 0.4;
    return;
  }
  if (e.pointerType === 'touch') return;
  hover = nearest(e.clientX, e.clientY, step === 'place', 18);
  sky.classList.toggle('pointing', hover !== null);
});
const release = e => {
  if (!dragging) return;
  dragging = false; sky.classList.remove('dragging');
  // A real drag sets the way the tree goes on turning by itself: the way it was last being turned.
  if (moved > 4 && Math.abs(drift) > 0.5) spin = drift > 0 ? -1 : 1;
  if (moved > 4 || e.type === 'pointercancel') return;
  const reach = e.pointerType === 'touch' ? 30 : 18;
  if (step === 'place') {
    const s = nearest(e.clientX, e.clientY, true, reach + 6);
    if (s !== null) { chosen = s; hover = null; showPlace(); }
  } else if (step === null || step === 'done') {
    const s = nearest(e.clientX, e.clientY, false, reach);
    select(s, false);
  }
};
sky.addEventListener('pointerup', release);
sky.addEventListener('pointercancel', release);
sky.addEventListener('pointerleave', () => { if (!dragging) { hover = null; sky.classList.remove('pointing'); } });

function select(slot, turn) {
  selected = slot;
  if (slot !== null && turn) turnTo(slot);
  try { history.replaceState(null, '', pageUrl(slot)); } catch (err) { }
}

function row(e) {
  const li = document.createElement('li'), b = document.createElement('button');
  b.className = 'row'; b.type = 'button';
  const n = document.createElement('span'); n.className = 'no'; n.textContent = no(e.slot);
  // A dot of the star's own colour goes before its number (see ".no::before" in the stylesheet).
  b.style.setProperty('--tint', 'rgb(' + TINTS[e.tint].rgb + ')');
  const g = document.createElement('span'); g.className = 'g'; g.textContent = tidy(e.msg);
  b.append(n, g);
  b.addEventListener('click', () => { closeCat(); select(e.slot, true); });
  // The address sits beside the button, not inside it, so it can be a real link to the explorer.
  const a = document.createElement('a'); a.className = 'addr';
  a.textContent = e.slot === mine ? 'Your wallet' : short(e.addr);
  a.href = explorer(e.addr); a.target = '_blank'; a.rel = 'noopener noreferrer';
  a.title = 'View this account on Stellar Expert (opens in a new tab)';
  li.append(b, a);
  if (e.shine > 0) li.append(shineChip(e.shine));
  // When it was charted, said the short way ("3h ago"). The full date and time are there on hovering.
  const when = document.createElement('time'); when.className = 'when';
  when.dateTime = new Date(e.at).toISOString(); when.title = new Date(e.at).toLocaleString();
  when.textContent = ago(e.at);
  li.append(when);
  return li;
}
// How long ago a moment was, briefly: "just now", "5m ago", "3h ago", "2d ago", "3w ago", "4mo ago".
function ago(time) {
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return minutes + 'm ago';
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + 'h ago';
  const days = Math.floor(hours / 24);
  if (days < 7) return days + 'd ago';
  if (days < 35) return Math.floor(days / 7) + 'w ago';
  return Math.floor(days / 30) + 'mo ago';
}

function refresh() {
  $('#n-charted').textContent = treeState() === 'loading' ? '…' : stars.size.toLocaleString('en-US');
  // Veiled stars are counted above but never listed.
  const shown = arrivals.filter(e => !e.veil);
  $('#latest').replaceChildren(...shown.slice(-3).reverse().map(row));
  $('.latest').hidden = shown.length === 0;
}

// --- Latest ledger, shown on the frame's top edge ---
// Read from the Stellar Development Foundation's public Horizon servers. If that fails the label stays hidden.
const HORIZON = { testnet: 'https://horizon-testnet.stellar.org/', mainnet: 'https://horizon.stellar.org/' };
async function showLedger() {
  const asked = network, plate = $('#plate-ledger');
  if (document.hidden) return;
  try {
    const sequence = (await (await fetch(HORIZON[asked])).json()).core_latest_ledger;
    if (asked !== network || !Number.isFinite(sequence)) return;
    plate.textContent = (asked === 'mainnet' ? 'Mainnet' : 'Testnet') + ' · Ledger ' + sequence.toLocaleString('en-US');
    plate.hidden = false;
  } catch (err) { plate.hidden = true; }
}
setInterval(showLedger, 10000);

// Everything on the page that names or depends on the network.
function showNetwork() {
  $('#plate-ledger').hidden = true;
  showLedger();
  document.querySelectorAll('.net-opt').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.net === network)));
  // What the page says about itself depends on whether this network's tree is real.
  $('#foot-mode').hidden = planted(network);
  $('#s-note').textContent = planted(network)
    ? 'Your wallet will ask you to approve one transaction. Check the fee there too.'
    : 'Rehearsal: your wallet connects for real, but nothing is signed or sent.';
  showFee(); showEmpty(); showSeason();
}

// --- The tree on a network where it is planted ---
// chain.js holds everything that talks to the contract. It is fetched the first time it is needed.
let chainModule = null;
function loadChain() {
  if (!chainModule) {
    chainModule = import('./chain.js');
    chainModule.catch(() => { chainModule = null; });
  }
  return chainModule;
}
// How bright a star is drawn. The sample stars roll dice; real ones get a size that depends only on their
// place, so a star looks the same to everybody and on every visit.
const magnitude = slot => 0.75 + Math.pow(((slot + 1) * 7919 % 1000) / 1000, 2.2) * 1.1;
// Reads the whole tree from the network. Called on arrival, once a minute, and before and after charting.
// If a read fails the stars already on screen stay; only a first read that fails shows as "couldn't read".
function loadTree(net = network) {
  if (!planted(net)) return Promise.resolve();
  const tree = treeFor(net);
  // One read at a time: a second caller waits for the read already under way.
  if (!tree.reading) tree.reading = readTreeNow(net, tree).finally(() => { tree.reading = null; });
  return tree.reading;
}
async function readTreeNow(net, tree) {
  try {
    const chain = await loadChain();
    // The season never changes, so it is asked for once. If that fails the usual dates stand in, and the
    // next read tries again; the contract has the last word either way.
    if (!tree.season) chain.readSeason(net).then(answer => { tree.season = answer; if (net === network) showSeason(); }).catch(() => { });
    const found = (await chain.readTree(net)).map(e => ({ ...e, mag: magnitude(e.slot), veil: veilOf(net, e) }));
    for (const e of found) {
      // Brightness that couldn't be read this time stays as it was.
      if (!Number.isFinite(e.shine)) e.shine = (tree.stars.get(e.slot) || {}).shine || 0;
      // A star this visitor brightened a moment ago keeps its new count even if the server that answered
      // hasn't caught up with it yet.
      const lifted = tree.lifted && tree.lifted.get(e.slot);
      if (lifted && Date.now() < lifted.until) e.shine = Math.max(e.shine, lifted.shine); else if (lifted) tree.lifted.delete(e.slot);
    }
    // A star this visitor charted a moment ago stays on screen even if the server that answered hasn't
    // caught up with it yet.
    const own = tree.justCharted;
    if (own && (found.some(e => e.slot === own.star.slot) || Date.now() > own.until)) tree.justCharted = null;
    else if (own) found.push(own.star);
    found.sort((a, b) => a.at - b.at || a.slot - b.slot);
    tree.stars = new Map(found.map(e => [e.slot, e])); tree.arrivals = found; tree.state = 'ready';
  } catch (err) { if (tree.state === 'loading') tree.state = 'failed'; }
  if (net === network) showTree();
}
// A star asked for by a shared link, kept until the tree it is on has been read.
let awaited = null;
// Puts the current network's tree on screen, and deals with what may have changed since the last look.
function showTree() {
  const tree = treeFor(network);
  // A planted tree's stars arriving for the first time is a new tree on screen.
  if (stars.size === 0 && tree.stars.size > 0) pop();
  stars = tree.stars; arrivals = tree.arrivals; mine = findMine();
  if (selected !== null && !stars.has(selected)) selected = null;
  if (awaited !== null && tree.state === 'ready') {
    if (stars.has(awaited)) { selected = awaited; rot = Math.PI / 2 - awaited * GA; }
    awaited = null;
  }
  // Somebody else may have charted the place this visitor was about to take.
  if (chosen !== null && stars.has(chosen) && (step === 'place' || step === 'sign')) placeTaken();
  labelKey = ''; cardKey = '';
  refresh(); showEmpty(); showWallet();
  if (document.body.classList.contains('cataloguing')) buildCat();
}
// Moves the draft to another free place and says why. With no place left, the sheet closes instead.
function placeTaken() {
  const was = chosen;
  chosen = null;
  const next = suggest();
  if (next === undefined) { step = 'place'; closeSheet(); return; }
  chosen = next; quote = null;
  setStep('place');
  $('#place-err').textContent = no(was) + ' was charted by someone else a moment ago. Here is another free place.';
}
// The words in the middle of a tree with no stars on screen.
function showEmpty() {
  const state = treeState();
  $('#empty-title').textContent = state === 'loading' ? 'Reading the tree' : state === 'failed' ? 'Couldn’t read the tree' : 'No stars yet';
  $('#empty-text').textContent = state === 'loading' ? 'One moment.' : state === 'failed' ? 'The network didn’t answer. Trying again shortly.' : 'Be the first to chart one.';
}
setInterval(() => { if (!document.hidden && step !== 'sending') loadTree(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && step !== 'sending') loadTree(); });

// Switches to the other network's tree. Ignored while a star is being charted.
function setNetwork(next) {
  if (!known(next) || next === network || step === 'sending') return;
  closeSheet(); closeCat(); dropGlint();
  network = next;
  const tree = treeFor(network);
  stars = tree.stars; arrivals = tree.arrivals; mine = findMine();
  hover = null; selected = null; chosen = null; labelKey = ''; awaited = null; quote = null;
  try { localStorage.setItem(NETWORK_KEY, network); } catch (err) { }
  try { history.replaceState(null, '', pageUrl()); } catch (err) { }
  pop();
  showNetwork(); refresh(); loadTree();
  // Tell the wallet kit too, if its code has already been loaded. A phone wallet connected through
  // WalletConnect is tied to one network, and changing that takes a fresh start: the address bar already
  // names the new network, and an unfinished greeting is kept, so a reload loses nothing.
  if (walletModule) walletModule.then(w => { if (w.setNetwork(network)) location.reload(); }).catch(() => { });
}

// The catalogue's order: 'latest' (the newest first, which is how it opens), 'place' (by number, from the
// crown down) or 'shine' (the most brightened first). Stars that tie are listed by number.
let catOrder = 'latest';
function buildCat() {
  const q = $('#search').value.trim().toLowerCase();
  // "Brightest" is offered only where stars can be brightened. Elsewhere that choice falls back to numbers.
  const order = catOrder === 'shine' && !brightens() ? 'place' : catOrder;
  document.querySelectorAll('#cat-sort button').forEach(b => {
    if (b.dataset.sort === 'shine') b.hidden = !brightens();
    b.setAttribute('aria-pressed', String(b.dataset.sort === order));
  });
  const first = order === 'shine' ? (a, b) => (b.shine || 0) - (a.shine || 0) : order === 'latest' ? (a, b) => b.at - a.at : () => 0;
  // Veiled stars are left out, and can't be found by searching for their words, number or address.
  const all = [...stars.values()].filter(e => !e.veil).sort((a, b) => first(a, b) || a.slot - b.slot), veiled = stars.size - all.length;
  const hit = q ? all.filter(e => e.msg.toLowerCase().includes(q) || e.addr.toLowerCase().includes(q) || String(e.slot + 1) === q.replace(/^no\.?\s*/, '')) : all;
  $('#cat-count').textContent = hit.length.toLocaleString('en-US') + (hit.length === 1 ? ' entry' : ' entries')
    + (veiled && !q ? ' · ' + veiled.toLocaleString('en-US') + ' not shown' : '');
  if (hit.length) $('#cat-rows').replaceChildren(...hit.map(row));
  else { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'No star matches that search.'; $('#cat-rows').replaceChildren(li); }
}
document.querySelectorAll('#cat-sort button').forEach(button => button.addEventListener('click', () => {
  catOrder = button.dataset.sort;
  buildCat();
  $('#cat-rows').scrollTop = 0;
}));
function openCat() {
  closeSheet();
  document.body.classList.add('cataloguing'); cat.inert = false;
  $('#v-cat').setAttribute('aria-pressed', 'true'); $('#v-atlas').setAttribute('aria-pressed', 'false');
  buildCat();
  // With a keyboard on the desk, the search box is ready to type in. On a phone or tablet that would throw
  // the on-screen keyboard up over half the list, so there the close button takes the focus instead: it
  // still puts keyboard and screen-reader users inside the panel, and tapping the search box opens the keyboard.
  const typist = matchMedia('(hover: hover) and (pointer: fine)').matches;
  $(typist ? '#search' : '#cat-close').focus({ preventScroll: true });
}
function closeCat() {
  document.body.classList.remove('cataloguing'); cat.inert = true;
  $('#v-cat').setAttribute('aria-pressed', 'false'); $('#v-atlas').setAttribute('aria-pressed', 'true');
}

const tint = () => Number(document.querySelector('input[name="tint"]:checked').value);
function suggest() {
  const free = [];
  for (let i = 0; i < N; i++) if (!stars.has(i) && i !== chosen) free.push(i);
  return free[Math.floor(Math.random() * free.length)];
}
function showPlace() {
  $('#place-err').textContent = '';
  peek = null; $('#pick-taken').hidden = true;
  $('#place-no').textContent = no(chosen);
  $('#place-where').textContent = 'In ' + where(chosen) + '. Tap any faint point on the tree to move it.';
  turnTo(chosen);
}
function setStep(s) {
  step = s;
  if (s !== 'place') { peek = null; $('#pick-taken').hidden = true; }
  const order = ['write', 'place', 'sign'], at = s === 'sending' || s === 'done' ? 3 : order.indexOf(s);
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.dataset.pane === s));
  document.querySelectorAll('#steps li').forEach((li, i) => { li.classList.toggle('on', i === at); li.classList.toggle('done', i < at); });
  // Leaving the text box behind closes the on-screen keyboard with it.
  if (s !== 'write') $('#msg').blur();
  if (s === 'place') { if (chosen === null) chosen = suggest(); showPlace(); }
  if (s === 'sign') {
    $('#s-msg').textContent = greeting();
    $('#s-place').textContent = no(chosen) + ', ' + where(chosen);
    $('#s-tint').textContent = TINTS[tint()].name;
    $('#sign-err').textContent = '';
    // Fetch the wallet code in the background so it is ready by the time "sign" is pressed.
    loadWallet().then(w => w.currentAddress()).then(setAddress).catch(() => { });
    showWallet(); prepareQuote();
  }
}

// --- The fee, worked out before anything is signed ---
// On a planted tree the page asks the network what charting this exact star would cost. The contract runs
// all its checks while answering, so a refusal shows up here, before the wallet is involved. The answer (a
// "quote") holds the transaction ready to sign; it is thrown away if the greeting, place, starlight, wallet
// or network changes, and after four minutes.
let quote = null, quoting = 0, pending = '', feeState = '';
const quoteKey = () => [network, address, chosen, tint(), greeting()].join('|');
const quoteIsGood = () => !!quote && quote.key === quoteKey() && Date.now() < quote.expires;
const xlm = amount => (amount >= 0.001 ? amount.toFixed(4) : amount.toFixed(7)).replace(/0+$/, '').replace(/\.$/, '');
function showFee() {
  const el = $('#s-fee');
  if (!planted(network)) el.textContent = 'None. This tree is a rehearsal';
  else if (quote) el.textContent = xlm(quote.fee) + (network === 'testnet' ? ' test XLM' : ' XLM') + ', paid to the network';
  else if (!address) el.textContent = 'Shown once your wallet is connected';
  else el.textContent = feeState === 'failed' ? 'Not known yet' : 'Working it out…';
}
// Safe to call as often as anything changes: it does nothing while the quote on hand is still good, or
// while the same question is already on its way to the network.
async function prepareQuote() {
  if (!planted(network) || !address) { quote = null; pending = ''; feeState = ''; quoting++; showFee(); return; }
  if (step !== 'sign') return;
  const key = quoteKey();
  if (quoteIsGood() || pending === key) return;
  const asked = ++quoting;
  quote = null; pending = key; feeState = '';
  showFee();
  try {
    const answer = await (await loadChain()).quote(network, { author: address, place: chosen, glow: tint(), greeting: greeting() });
    if (asked !== quoting) return;
    pending = '';
    if (step !== 'sign' || key !== quoteKey()) return;
    quote = { ...answer, key };
    showFee();
  } catch (err) {
    if (asked !== quoting) return;
    pending = '';
    if (step !== 'sign' || key !== quoteKey()) return;
    feeState = 'failed'; showFee();
    await explain(err);
  }
}
// What the contract's refusals mean, in the page's words. The numbers are the contract's (enum Coal).
const COAL = {
  1: 'That place isn’t on the tree. Choose another.',
  3: 'This wallet already has a star. One star per wallet.',
  4: 'That greeting is too short. Write at least ' + symbols(MIN) + '.',
  5: 'That greeting is too long. Shorten it to ' + symbols(LIMIT) + ' or fewer.',
  6: 'That starlight isn’t one the tree knows. Choose it again.',
  7: 'The tree wants one tidy line it can see: no hidden characters, no unusual spaces. Type the greeting again without pasting.',
  8: 'The tree won’t take that wording. Please rephrase it.',
  9: 'Links, email addresses and Stellar addresses can’t go in a greeting.',
  10: 'That looks like a Stellar secret key. Never share one. Remove it before you go on.',
  11: 'The tree is full: every place has a star.',
  12: 'Charting has closed for this season.',
  16: 'There is no star on that place.',
  17: 'That is your own star. You can brighten anyone else’s.',
  18: 'You have already brightened this star.',
};
// The one refusal whose wording depends on the tree: when it opens.
const notOpenYet = () => 'Charting opens on ' + openingDay() + '.';
// Shows a problem from chain.js in the right place, and moves the visitor to the step where it can be fixed.
async function explain(err) {
  const kind = err && err.kind, code = err && err.code;
  if (kind === 'coal' && code === 2) {
    // The place was taken between looking and asking. Read the tree again; that moves the draft if so.
    const was = chosen;
    await loadTree();
    if (chosen === was && (step === 'sign' || step === 'place')) placeTaken();
    return;
  }
  if (kind === 'coal' && code === 3) await loadTree();
  if (kind === 'coal' && code >= 4 && code <= 10 && code !== 6) { setStep('write'); $('#err').textContent = COAL[code]; return; }
  if (step !== 'sign') setStep('sign');
  $('#sign-err').textContent =
    kind === 'coal' ? (code === 3 && mine !== null ? 'This wallet already has a star: ' + no(mine) + '. One star per wallet.' : code === 13 ? notOpenYet() : COAL[code] || 'The tree refused this star (reason ' + code + ').')
      : kind === 'no-account' ? 'This wallet has no account on ' + NETWORKS[network].name + ' yet. Add some XLM to it there first, or switch network at the top of the page.'
        : kind === 'asleep' ? 'Part of the tree has dried out and needs watering before a new star can go up. Please try again later.'
          : (err && typeof err.message === 'string' && err.message) || 'Something went wrong. Nothing was sent.';
}
// If the wallet can say which network it is on and it is not this page's, the words to show. Otherwise ''.
async function wrongNetwork() {
  try {
    const theirs = await (await loadWallet()).walletNetwork();
    if (!theirs || theirs === CHAIN[network].passphrase) return '';
    const other = Object.keys(CHAIN).find(net => CHAIN[net].passphrase === theirs);
    return 'Your wallet is set to ' + (other ? NETWORKS[other].name : 'another network') + ', but this tree is on ' + NETWORKS[network].name
      + '. Switch the network in your wallet' + (other ? ', or switch to ' + NETWORKS[other].name + ' at the top of this page.' : '.');
  } catch (err) { return ''; }
}

// --- Wallet (Stellar Wallets Kit, loaded on demand from wallet.js) ---
let walletModule = null, address = null, attempt = 0;
function loadWallet() {
  if (!walletModule) {
    walletModule = import('./wallet.js').then(w => { w.setNetwork(network); w.onAddressChange(setAddress).catch(() => { }); return w; });
    walletModule.catch(() => { walletModule = null; });
  }
  return walletModule;
}
// Remembers only that a wallet was connected, so a returning visitor's connection can be restored on load.
const WALLET_KEY = 'arbor-wallet';
// The connected wallet's star on the tree being viewed, or null.
function findMine() {
  if (!address) return null;
  for (const e of stars.values()) if (e.addr === address) return e.slot;
  return null;
}
// Everything on the page that shows the wallet: the header control, the sign step and the main button.
function showWallet() {
  $('#connect').hidden = !!address;
  $('#top-disconnect').hidden = !address;
  const link = $('#my-addr');
  link.hidden = !address;
  if (address) { link.textContent = short(address); link.href = explorer(address); }
  $('#s-wallet').textContent = address ? short(address) : 'Connects when you sign';
  $('#disconnect').hidden = !address;
  // On a planted tree the wallet is connected first, so the fee can be shown before anything is signed.
  $('#sign').textContent = address ? 'Sign and chart' : planted(network) ? 'Connect wallet' : 'Connect and sign';
  // The main button: find your own star if you have one; otherwise chart one, unless that is not possible now.
  const full = stars.size >= N, open = $('#open'), state = treeState(), unread = state === 'loading' || state === 'failed';
  open.textContent = mine !== null ? 'Find your star' : unread ? (state === 'loading' ? 'Reading the tree' : 'Chart your star')
    : closed ? 'Charting has closed' : tooEarly() ? 'Charting opens ' + openingDay() : full ? 'The tree is full' : 'Chart your star';
  open.disabled = mine === null && (unread || closed || tooEarly() || full);
}
function setAddress(a) {
  const before = mine;
  address = a || null;
  mine = findMine();
  try { if (address) localStorage.setItem(WALLET_KEY, '1'); else localStorage.removeItem(WALLET_KEY); } catch (err) { }
  showWallet();
  if (mine !== before) refresh();
  // A different wallet means a different transaction and possibly a different fee.
  if (step === 'sign') prepareQuote();
}
// Connects a wallet unless one already is. Resolves with the address, or null if the visitor closed the picker.
async function connectWallet(onPick) {
  const w = await loadWallet().catch(() => { throw new Error('The wallet code couldn’t load. Check your connection and try again.'); });
  let addr = await w.currentAddress();
  if (!addr) {
    const choice = await pickWallet(w.listWallets());
    if (!choice) return null;
    if (onPick) onPick(choice);
    addr = await w.connectWith(choice.id, pickAccount);
    // null: a wallet with several accounts (a Ledger) was chosen, and then no account was.
    if (addr === null) return null;
    if (!addr) throw new Error('No address came back from the wallet.');
  }
  setAddress(addr);
  return addr;
}
async function disconnectWallet() {
  try { const w = await loadWallet(); await w.disconnect(); } catch (err) { }
  setAddress(null);
}
// A wallet's own words for what went wrong, finished off with a full stop if it left one out.
const walletError = err => {
  const said = err && typeof err.message === 'string' ? err.message.trim() : '';
  return said ? said + (/[.!?]$/.test(said) ? '' : '.') : 'The wallet didn’t connect. Try again.';
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
// --- The on-screen keyboard ---
// On a phone the keyboard slides up over the bottom of the page, exactly where the sheet with the text box
// sits. Browsers report what is still in view (the "visual viewport"); from that the page works out how much
// of its bottom is covered, and the stylesheet stands the sheet on top of the keyboard (see --covered there).
// While the greeting is being typed, the sheet is also scrolled so the text box sits at the top of what is
// visible, with the count, any warning and the button below it.
let covered = 0;
const touchy = matchMedia('(hover: none), (pointer: coarse)').matches;
function seeKeyboard() {
  const view = window.visualViewport;
  covered = view ? Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)) : 0;
  const root = document.documentElement.style;
  root.setProperty('--covered', covered + 'px');
  const seen = view ? view.height : window.innerHeight;
  root.setProperty('--seen', Math.round(seen) + 'px');
  const typing = touchy && document.activeElement === $('#msg') && document.body.classList.contains('composing');
  document.body.classList.toggle('typing', typing);
  // If the sheet still doesn't fit above the keyboard, its top line makes way as well (see the stylesheet).
  document.body.classList.remove('cramped');
  if (typing && sheet.scrollHeight > sheet.clientHeight + 1) document.body.classList.add('cramped');
  // Bring the text box's label to the top edge of the sheet, wherever the sheet has been scrolled to so far.
  if (typing) sheet.scrollTop += $('label[for="msg"]').getBoundingClientRect().top - sheet.getBoundingClientRect().top - 16;
}
if (window.visualViewport) for (const change of ['resize', 'scroll']) window.visualViewport.addEventListener(change, seeKeyboard);
window.addEventListener('resize', seeKeyboard);
$('#msg').addEventListener('focus', () => {
  seeKeyboard();
  // The keyboard takes a moment to slide up, and not every browser says when it has finished.
  for (const later of [150, 350, 700]) setTimeout(seeKeyboard, later);
});
$('#msg').addEventListener('blur', () => setTimeout(seeKeyboard, 50));

function openSheet() {
  if (mine !== null) { select(mine, true); return; }
  if (closed || tooEarly() || stars.size >= N || treeState() === 'loading' || treeState() === 'failed') return;
  closeCat(); select(null, false);
  document.body.classList.add('composing'); sheet.inert = false;
  setStep('write'); $('#msg').focus({ preventScroll: true });
}
function closeSheet() {
  if (step === 'sending') {
    // Closing is allowed while waiting on the wallet (it abandons that attempt), not once charting has begun.
    if ($('#cancel-connect').hidden) return;
    attempt++; $('#cancel-connect').hidden = true;
  }
  document.body.classList.remove('composing'); sheet.inert = true;
  if (step !== 'done') chosen = null;
  step = null;
}
function validate() {
  const v = greeting(), err = $('#err');
  if (!v) { err.textContent = 'Write a greeting first.'; return false; }
  if (bytes(v) < MIN) { err.textContent = 'That is only ' + symbols(bytes(v)) + '. Write at least ' + MIN + '.'; return false; }
  if (bytes(v) > LIMIT) { err.textContent = 'That is ' + symbols(bytes(v)) + '. Shorten it to ' + LIMIT + ' or fewer.'; return false; }
  const issue = check(v);
  if (issue) { err.textContent = issue.message; return false; }
  err.textContent = ''; return true;
}

$('#open').addEventListener('click', openSheet);
$('#close').addEventListener('click', closeSheet);
$('#done-close').addEventListener('click', closeSheet);
$('#v-cat').addEventListener('click', openCat);
$('#v-atlas').addEventListener('click', closeCat);
$('#cat-close').addEventListener('click', closeCat);
$('#search').addEventListener('input', buildCat);
// A greeting is one line. Enter moves on to the next step, and pasted line breaks become spaces.
$('#msg').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  $('#to-place').click();
});
$('#msg').addEventListener('input', () => {
  const box = $('#msg');
  if (/[\r\n\t]/.test(box.value)) box.value = box.value.replace(/[\r\n\t]+/g, ' ');
  const b = bytes(greeting()), el = $('#bytes');
  el.textContent = b + ' / ' + LIMIT + ' symbols'; el.classList.toggle('over', b > LIMIT);
  // The count only differs from the number of letters when some of them take more than one symbol.
  $('#count-note').hidden = b === [...greeting()].length;
  // Flag unwelcome content as it is typed, not only when "continue" is pressed. An empty box is not a
  // mistake yet, only a greeting that hasn't been written; "continue" says so if it is pressed.
  const issue = greeting() ? check(greeting()) : null;
  $('#err').textContent = issue ? issue.message : '';
  $('#msg').classList.toggle('flagged', !!issue);
  saveDraft();
});
document.querySelectorAll('input[name="tint"]').forEach(radio => radio.addEventListener('change', saveDraft));

// --- Draft ---
// An unfinished greeting is kept in this browser, so a refresh, a closed tab or a trip to a wallet app and
// back doesn't lose it. It never leaves the device, and it is forgotten once the star is charted or after
// thirty days.
const DRAFT_KEY = 'arbor-draft', DRAFT_KEPT_FOR = 30 * 864e5;
function forgetDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch (err) { } }
function saveDraft() {
  const typed = $('#msg').value;
  // Nothing worth keeping, or something that must never be kept: a pasted secret key stays out of storage.
  const issue = check(normalize(typed));
  if (!typed.trim() || (issue && issue.kind === 'secret')) { forgetDraft(); return; }
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ msg: typed.slice(0, 280), tint: tint(), at: Date.now() })); } catch (err) { }
}
function restoreDraft() {
  let draft = null;
  try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (err) { }
  if (!draft || typeof draft.msg !== 'string' || !(Date.now() - draft.at < DRAFT_KEPT_FOR)) { forgetDraft(); return; }
  $('#msg').value = draft.msg.slice(0, 280);
  const radio = document.querySelector('input[name="tint"][value="' + Number(draft.tint) + '"]');
  if (radio) radio.checked = true;
  // The same as typing it: the byte count and any warning catch up.
  $('#msg').dispatchEvent(new Event('input'));
}

// --- Brightening ---
// A visitor can brighten somebody else's star: one signed transaction, once per wallet per star, for good.
// How bright a star is (how many wallets have done so) shows on its card, in the catalogue and on the tree,
// where a brightened star grows rays. On a rehearsal tree it is pretend, like charting.
//
// `glint` is the brightening under way on the card, if any: { id, net, slot, state, ... }. state is 'busy'
// (with a `label` for the button), 'ready' (the fee is on screen, waiting for the second press), 'sending'
// (signed and on its way: that one can't be called off) or 'failed' (with a `note` saying why).
let glint = null, glintTry = 0;
// What is known about who has brightened what: "network|wallet|place" gives true or false, or null while
// the tree is being asked.
const shone = new Map();
const shoneKey = (net, who, slot) => net + '|' + who + '|' + slot;
// Whether this tree's stars can be brightened at all (one planted before brightening existed can't)...
function brightens() { return !planted(network) || !!(treeFor(network).season || {}).brightens; }
// ...and whether they can be right now: like charting, only in season.
const canBrighten = () => brightens() && !closed && !tooEarly();
// Calls off whatever has not been sent yet.
function dropGlint() { if (glint && glint.state !== 'sending') { glint = null; glintTry++; } }
// How bright a star is, as it is shown beside a greeting: a spark and the number of wallets.
function shineChip(n) {
  const chip = document.createElement('span'), spark = document.createElement('i'), words = document.createElement('span');
  chip.className = 'shine'; spark.className = 'spark'; spark.setAttribute('aria-hidden', 'true');
  words.className = 'sr'; words.textContent = n === 1 ? ' wallet has brightened this star' : ' wallets have brightened this star';
  chip.append(spark, n.toLocaleString('en-US'), words);
  chip.title = 'Brightened by ' + n.toLocaleString('en-US') + (n === 1 ? ' wallet' : ' wallets');
  return chip;
}
// The brightening part of the card: the count, the button and the line under it.
function showShine() {
  const go = $('#card-shine'), count = $('#card-shine-n'), note = $('#card-note');
  const e = cardSlot === null ? null : stars.get(cardSlot);
  // A veiled star shows no count and can't be brightened from here: the page doesn't promote what it hides.
  if (!e || e.veil) { go.hidden = true; count.hidden = true; note.textContent = ''; return; }
  const n = e.shine || 0;
  count.hidden = n === 0;
  count.replaceChildren(...(n ? [shineChip(n)] : []));
  const doing = glint && glint.slot === cardSlot && glint.net === network ? glint : null;
  const done = !!address && shone.get(shoneKey(network, address, cardSlot)) === true;
  const own = !!address && e.addr === address;
  go.hidden = own || !(done || doing || canBrighten());
  go.disabled = done || (!!doing && (doing.state === 'busy' || doing.state === 'sending'));
  go.classList.toggle('done', done);
  $('#card-shine-label').textContent = done ? 'Brightened by you' : !doing || doing.state === 'failed' ? 'Brighten'
    : doing.state === 'ready' ? 'Sign and brighten' : doing.label;
  note.textContent = (!done && doing && doing.note) || '';
  note.classList.toggle('bad', !done && !!doing && doing.state === 'failed');
}
// Asks the tree whether the connected wallet has brightened this star already. Once per wallet and star.
function askShone(slot) {
  if (!address || !planted(network) || !brightens() || (stars.get(slot) || {}).addr === address) return;
  const net = network, who = address, key = shoneKey(net, who, slot);
  if (shone.has(key)) return;
  shone.set(key, null);
  loadChain().then(chain => chain.hasBrightened(net, who, slot))
    .then(yes => { shone.set(key, !!yes); if (net === network) showShine(); })
    .catch(() => { shone.delete(key); });
}
// Why a brightening didn't happen, in the page's words.
function brightenProblem(err, net) {
  const kind = err && err.kind, code = err && err.code;
  return kind === 'coal' ? (code === 12 ? 'Brightening has closed for this season.' : code === 13 ? 'Brightening opens on ' + openingDay() + '.' : COAL[code] || 'The tree refused (reason ' + code + ').')
    : kind === 'no-account' ? 'This wallet has no account on ' + NETWORKS[net].name + ' yet. Add some XLM to it there first, or switch network at the top of the page.'
      : kind === 'asleep' ? 'Part of the tree has dried out and needs watering first. Please try again later.'
        : (err && typeof err.message === 'string' && err.message) || 'Something went wrong. Nothing was sent.';
}
// The first press: connect a wallet if none is, check it, and (on a planted tree) put the fee on the card.
// Nothing is signed here. Signing takes a second, deliberate press with the fee on screen.
async function brighten() {
  const slot = cardSlot, net = network, star = slot === null ? null : stars.get(slot);
  if (!star || star.veil) return;
  const id = ++glintTry, here = () => id === glintTry;
  const say = label => { glint = { id, net, slot, state: 'busy', label }; showShine(); };
  const fail = note => { glint = { id, net, slot, state: 'failed', note }; showShine(); };
  say('Checking your wallet');
  let addr = null;
  try { addr = await connectWallet(choice => { if (here()) say('Waiting for ' + choice.name); }); }
  catch (err) { if (here()) fail(walletError(err)); return; }
  if (!here()) return;
  // Nobody was connected after all, or the wallet turns out to own this star or to have brightened it
  // before: the card already says so, and there is nothing to send.
  if (!addr || star.addr === addr || shone.get(shoneKey(net, addr, slot)) === true) { glint = null; showShine(); return; }
  const wrong = await wrongNetwork();
  if (!here()) return;
  if (wrong) { fail(wrong); return; }

  if (!planted(net)) {
    // Rehearsal: the wallet connection above is real, the rest only pretends to be the ledger.
    say('Brightening');
    await wait(1100);
    if (!here()) return;
    glint = null;
    shineUp(net, slot, addr, null);
    return;
  }
  say('Working out the fee');
  try {
    const quote = await (await loadChain()).quoteBrighten(net, { admirer: addr, place: slot });
    if (!here()) return;
    const fee = xlm(quote.fee) + (net === 'testnet' ? ' test XLM' : ' XLM');
    glint = { id, net, slot, state: 'ready', addr, quote, note: 'Network fee: ' + fee + '. Brightening is public and can’t be undone.' };
    showShine();
  } catch (err) {
    if (!here()) return;
    // "Already brightened" is not a failure worth an error: the button simply says so from now on.
    if (err && err.kind === 'coal' && err.code === 18) { shone.set(shoneKey(net, addr, slot), true); glint = null; showShine(); return; }
    if (err && err.kind === 'coal' && err.code === 16) loadTree(net);
    fail(brightenProblem(err, net));
  }
}
// The second press: the wallet signs the transaction whose fee is on the card, and it is sent.
async function signBrighten({ net, slot, addr, quote }) {
  const id = ++glintTry, here = () => id === glintTry;
  let signed, chain;
  try {
    const w = await loadWallet();
    glint = { id, net, slot, state: 'busy', label: 'Waiting for your wallet', note: w.approvalHint() || '' };
    showShine();
    signed = await w.sign(quote.xdr, CHAIN[net].passphrase, addr);
    chain = await loadChain();
  } catch (err) {
    if (!here()) return;
    const said = err && typeof err.message === 'string' ? err.message.trim().replace(/[.!]+$/, '') : '';
    glint = { id, net, slot, state: 'failed', note: 'The wallet didn’t sign' + (said ? ': ' + said : '') + '. Nothing was sent.' };
    showShine();
    return;
  }
  if (!here()) return;
  // From here the transaction is on its way and can't be called back, whatever the visitor does next.
  glint = { id, net, slot, state: 'sending', label: 'Brightening' };
  showShine();
  let count = null, problem = null;
  try { count = (await chain.submit(net, signed)).count; }
  catch (err) {
    // No confirmation is not the same as no brightening: the tree itself knows whether it happened.
    if (!await chain.hasBrightened(net, addr, slot).catch(() => false)) problem = err;
  }
  // The visitor may have moved on to another star in the meantime; the card is only touched if not.
  const stillOnCard = glint && glint.id === id;
  if (problem) {
    if (stillOnCard) { glint = { id, net, slot, state: 'failed', note: brightenProblem(problem, net) }; showShine(); }
    return;
  }
  if (stillOnCard) glint = null;
  shineUp(net, slot, addr, count);
}
// A star has just been brightened by this visitor: count it, remember that through the next reads of the
// tree (see readTreeNow), and let the star flash.
function shineUp(net, slot, addr, count) {
  shone.set(shoneKey(net, addr, slot), true);
  const tree = treeFor(net), e = tree.stars.get(slot);
  if (e) {
    // The contract answers with the new count. Without it, one more than the page knew of.
    e.shine = Number.isFinite(count) && count > 0 ? count : (e.shine || 0) + 1;
    if (!tree.lifted) tree.lifted = new Map();
    tree.lifted.set(slot, { shine: e.shine, until: Date.now() + 120000 });
  }
  if (net !== network) return;
  if (e) { burst = { slot, at: performance.now() / 1000 }; player.chime(); }
  refresh(); showShine();
  if (document.body.classList.contains('cataloguing')) buildCat();
}
$('#card-shine').addEventListener('click', () => {
  const ready = glint && glint.state === 'ready' && glint.slot === cardSlot && glint.net === network
    && glint.addr === address && Date.now() < glint.quote.expires;
  if (ready) signBrighten(glint); else brighten();
});

// --- About and terms ---
const noticeEl = $('#notice');
function openNotice() { if (!noticeEl.open) noticeEl.showModal(); }
function closeNotice() { if (noticeEl.open) noticeEl.close(); }
$('#notice-open').addEventListener('click', openNotice);
$('#notice-open-sign').addEventListener('click', openNotice);
$('#notice-close').addEventListener('click', closeNotice);
// A click on the dimmed page around the notice closes it.
noticeEl.addEventListener('click', e => { if (e.target === noticeEl) closeNotice(); });
$('#to-place').addEventListener('click', () => { if (validate()) setStep('place'); });
$('#reroll').addEventListener('click', () => { chosen = suggest(); showPlace(); });
// Choosing a place by typing its number. A free place becomes the draft's place. A taken one is shown on
// the tree, with what its star says, and the draft stays where it was.
$('#pick').addEventListener('submit', event => {
  event.preventDefault();
  const box = $('#pick-no'), note = $('#pick-taken');
  // "No. 233" and "233" mean a number, and so does the last place however its thousand is written.
  const typed = box.value.trim().replace(/^no\.?\s*/i, '').replace(/^1[,.\s]000$/, '1000');
  peek = null; note.hidden = true; $('#place-err').textContent = '';
  if (!/^\d{1,4}$/.test(typed) || Number(typed) < 1 || Number(typed) > N) {
    $('#place-err').textContent = 'Type a number from 1 to ' + N.toLocaleString('en-US') + '.';
    return;
  }
  const slot = Number(typed) - 1, there = stars.get(slot);
  if (!there) { chosen = slot; hover = null; box.value = ''; box.blur(); showPlace(); return; }
  // Taken. A veiled star keeps its words to itself here as everywhere else.
  $('#pick-taken-line').textContent = no(slot) + ' is already taken.' + (there.veil ? '' : ' It says:');
  $('#pick-taken-msg').textContent = there.veil ? '' : tidy(there.msg);
  $('#pick-taken-msg').hidden = !!there.veil;
  note.hidden = false;
  peek = slot; turnTo(slot); box.select();
});
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
  // Leaving the sign step throws the fee quote away, so that coming back asks the network afresh. That is
  // when a place somebody else has taken in the meantime is found out.
  if (step === 'sign') { quote = null; pending = ''; quoting++; }
  setStep(b.dataset.go);
}));
$('#sign').addEventListener('click', async () => {
  if (!validate()) { setStep('write'); return; }
  const thisAttempt = ++attempt;
  $('#sign-err').textContent = '';
  setStep('sending');
  $('#status').textContent = 'Checking your wallet';
  $('#cancel-connect').hidden = false;

  let addr = null, problem = '';
  try {
    addr = await connectWallet(choice => { if (thisAttempt === attempt) $('#status').textContent = 'Waiting for ' + choice.name; });
  } catch (err) { problem = walletError(err); }
  if (thisAttempt !== attempt) return;
  $('#cancel-connect').hidden = true;
  // One star per wallet: a wallet that already has one is shown where it is instead of charting another.
  if (addr && mine !== null) problem = 'This wallet already has a star: ' + no(mine) + '. One star per wallet.';
  // A wallet set to the other network would sign for the wrong tree, or refuse in a confusing way.
  if (addr && !problem) { problem = await wrongNetwork(); if (thisAttempt !== attempt) return; }
  if (problem) { setStep('sign'); $('#sign-err').textContent = problem; return; }
  if (!addr) { setStep('sign'); return; }

  if (planted(network)) { await chartForReal(addr, thisAttempt); return; }

  // Rehearsal: the wallet connection above is real; the steps below only pretend to be the ledger.
  $('#status').textContent = 'Connected as ' + short(addr);
  await wait(1200);
  $('#status').textContent = 'Charting your star';
  await wait(1500);
  const e = { slot: chosen, msg: greeting(), addr, tint: tint(), mag: 1.45, at: Date.now() };
  stars.set(e.slot, e); arrivals.push(e); mine = e.slot;
  refresh(); select(mine, false);
  burst = { slot: mine, at: performance.now() / 1000 };
  player.chime();
  $('#done-text').textContent = no(mine) + ', in ' + where(mine) + ', now carries your greeting.';
  showWallet();
  forgetDraft();
  showReceipt(null);
  setStep('done');
});
// Charting on a planted tree. Reached from the sign button with a connected wallet on the right network.
async function chartForReal(addr, thisAttempt) {
  // The first press connects and shows the fee. Signing takes a second, deliberate press with the fee on
  // screen, and the same goes if the fee had to be worked out again.
  if (!quoteIsGood()) {
    const hadOne = !!quote;
    // Going back to the sign step works the fee out (see setStep).
    setStep('sign');
    if (hadOne) $('#sign-err').textContent = 'The fee is being worked out again. Check it, then press Sign and chart.';
    return;
  }
  const slot = chosen, sending = { msg: greeting(), tint: tint() };
  let chain, signed;
  try {
    const w = await loadWallet();
    $('#status').textContent = w.approvalHint() || 'Waiting for your wallet to approve';
    $('#cancel-connect').hidden = false;
    signed = await w.sign(quote.xdr, CHAIN[network].passphrase, addr);
    chain = await loadChain();
  } catch (err) {
    if (thisAttempt !== attempt) return;
    $('#cancel-connect').hidden = true;
    setStep('sign');
    const said = err && typeof err.message === 'string' ? err.message.trim().replace(/[.!]+$/, '') : '';
    $('#sign-err').textContent = 'The wallet didn’t sign' + (said ? ': ' + said : '') + '. Nothing was sent.';
    return;
  }
  if (thisAttempt !== attempt) return;
  // From here the transaction is on its way and can't be called back.
  $('#cancel-connect').hidden = true;
  $('#status').textContent = 'Charting your star';
  quote = null;
  let settled;
  try {
    settled = await chain.submit(network, signed);
  } catch (err) {
    // Most often: somebody took the place in the seconds between the quote and the signature.
    await loadTree();
    if (step !== 'sending') return;
    // The star is there after all: the confirmation was just slow in coming.
    if (mine !== null) { celebrate(mine, err && err.hash); return; }
    if (stars.has(slot)) { chosen = slot; step = 'sign'; placeTaken(); return; }
    setStep('sign'); $('#sign-err').textContent = (err && typeof err.message === 'string' && err.message) || 'Something went wrong. Nothing was charted.';
    return;
  }
  // Show the star at once, then read the tree again so it carries the ledger's own time.
  const e = { slot, msg: sending.msg, addr, tint: sending.tint, mag: magnitude(slot), at: Date.now(), veil: '' };
  stars.set(slot, e); arrivals.push(e); mine = slot;
  treeFor(network).justCharted = { star: e, until: Date.now() + 120000 };
  celebrate(slot, settled && settled.hash);
  loadTree();
}
// The link to the transaction on the explorer. A rehearsal has no transaction, so no link.
function showReceipt(hash) {
  const link = $('#done-tx'), url = explorerTx(hash);
  link.hidden = !url;
  if (url) link.href = url; else link.removeAttribute('href');
}
// The moment a star goes up: a flash on the tree, a chime, and the last pane of the sheet, with a link to
// the transaction that put it there when its hash is known.
function celebrate(slot, hash) {
  showReceipt(hash);
  refresh(); select(slot, false);
  burst = { slot, at: performance.now() / 1000 };
  player.chime();
  $('#done-text').textContent = no(slot) + ', in ' + where(slot) + ', now carries your greeting.';
  showWallet();
  forgetDraft();
  setStep('done');
}
$('#cancel-connect').addEventListener('click', () => {
  attempt++;
  $('#cancel-connect').hidden = true;
  setStep('sign');
});
$('#disconnect').addEventListener('click', disconnectWallet);
$('#top-disconnect').addEventListener('click', disconnectWallet);
// Connecting from the header, without charting anything: mainly to find a star you already have.
$('#connect').addEventListener('click', async () => {
  const button = $('#connect');
  if (button.disabled) return;
  button.disabled = true; button.textContent = 'Connecting';
  $('#connect-err').textContent = '';
  try {
    const addr = await connectWallet();
    if (addr && mine !== null && step === null) { closeCat(); select(mine, true); }
  } catch (err) { $('#connect-err').textContent = walletError(err); }
  button.disabled = false; button.textContent = 'Connect wallet';
});
$('#copy').addEventListener('click', async () => {
  const b = $('#copy');
  try { await navigator.clipboard.writeText(location.href); b.textContent = 'Link copied'; }
  catch (err) { b.textContent = 'Couldn’t copy. Copy the address bar instead'; }
});
$('#card-close').addEventListener('click', () => select(null, false));
$('#card-copy').addEventListener('click', async () => {
  const b = $('#card-copy');
  try { await navigator.clipboard.writeText(location.origin + pageUrl(selected)); b.textContent = 'Link copied'; }
  catch (err) { b.textContent = 'Couldn’t copy. Copy the address bar instead'; }
});
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  // An open dialog (the notice, the wallet picker) takes Escape for itself; the panel behind it stays.
  if (document.querySelector('dialog[open]')) return;
  if (document.body.classList.contains('cataloguing')) closeCat();
  else if (document.body.classList.contains('composing')) closeSheet();
  else select(null, false);
});
window.addEventListener('resize', resize);
// While the window is being resized, panels jump to their new resting place instead of sliding there.
// Otherwise a closed panel sweeps across the corner when the layout switches between phone and desktop.
let resizeTimer = 0;
window.addEventListener('resize', () => {
  document.body.classList.add('resizing');
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => document.body.classList.remove('resizing'), 250);
});
document.querySelectorAll('.net-opt').forEach(b => b.addEventListener('click', () => setNetwork(b.dataset.net)));

// --- Music ---
// On unless the visitor has turned it off. Browsers decide when a page may make sound, usually only after a
// click, tap or key press on it. So the page asks to start straight away (some browsers allow that after a
// refresh) and otherwise starts at the visitor's first interaction.
const MUSIC_DEFAULT_ON = true;
const MUSIC_KEY = 'arbor-music';
// Interactions a browser accepts as permission to play. A touch counts when the finger lifts, hence pointerup.
const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];
let musicOn = MUSIC_DEFAULT_ON, listening = false;
try { const saved = localStorage.getItem(MUSIC_KEY); if (saved) musicOn = saved === 'on'; } catch (err) { }
const player = createPlayer(showMusic);
function showMusic() {
  const button = $('#music'), held = musicOn && !player.playing;
  // Once it is actually playing there is nothing left to wait for.
  // On but silent (not started yet, or the browser took the sound away): the next tap brings it back.
  if (player.playing) listen(false); else if (musicOn) listen(true);
  const label = !musicOn ? 'Music is off. Turn it on'
    : held ? 'Music is on and starts when you click or tap the page'
      : 'Now playing: ' + player.title + '. Turn the music off';
  button.setAttribute('aria-pressed', String(musicOn));
  button.classList.toggle('held', held);
  button.setAttribute('aria-label', label);
  button.title = label;
}
function onGesture(event) {
  // The music button deals with its own clicks.
  if (event.target instanceof Element && event.target.closest('#music')) return;
  if (musicOn) player.start();
}
// Keeps trying on every interaction until the music is really playing; one early attempt is not enough.
function listen(on) {
  if (on === listening) return;
  listening = on;
  for (const type of GESTURES) window[on ? 'addEventListener' : 'removeEventListener'](type, onGesture, true);
}
$('#music').addEventListener('click', () => {
  // On but silent means the browser is still holding the sound back. This click is the permission it needs,
  // so start playing; switching the music off here would be the opposite of what the visitor expects.
  if (musicOn && !player.playing) { player.start(); return; }
  musicOn = !musicOn;
  try { localStorage.setItem(MUSIC_KEY, musicOn ? 'on' : 'off'); } catch (err) { }
  listen(musicOn);
  if (musicOn) player.start(); else player.stop();
  showMusic();
});
if (musicOn) { listen(true); player.start(); }
showMusic();

resize(); refresh(); showNetwork(); restoreDraft();
// A returning visitor who connected before: fetch the wallet code quietly and restore the connection.
try {
  if (localStorage.getItem(WALLET_KEY)) setTimeout(() => { loadWallet().then(w => w.currentAddress()).then(setAddress).catch(() => { }); }, 0);
} catch (err) { }
showSeason();
setInterval(showSeason, 60000);
// The "latest entries" say how long ago each was charted, so they are written out afresh every minute.
setInterval(() => { if (!document.hidden) refresh(); }, 60000);
// A shared link opens on its star. Older links carried the star after a "#"; those still work.
const linked = Number(new URLSearchParams(location.search).get('star') || (/^#star-(\d+)$/.exec(location.hash) || [])[1]) - 1;
if (stars.has(linked)) { selected = linked; rot = Math.PI / 2 - selected * GA; }
// On a planted tree the stars are still on their way: remember the link's star and open it once they arrive.
else if (planted(network) && Number.isInteger(linked) && linked >= 0 && linked < N) awaited = linked;
loadTree();
requestAnimationFrame(frame);
