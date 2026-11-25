import { check } from './moderation.js';
import { createPlayer } from './music.js';
import { pickWallet } from './picker.js';

const N = 1000, LIMIT = 140, GA = Math.PI * (3 - Math.sqrt(5)), PHI = 0.24, TAU = Math.PI * 2;
const TINTS = [{ name: 'Amber', rgb: '227,184,102' }, { name: 'Ivory', rgb: '241,232,212' }, { name: 'Frost', rgb: '169,196,232' }];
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
// Each network has its own tree. Until the contract exists, both are filled with sample data.
const NETWORKS = {
  testnet: { explorer: 'testnet', fee: 'About 0.06 test XLM', sample: { seed: 20261225, count: 412 } },
  mainnet: { explorer: 'public', fee: 'About 0.06 XLM', sample: { seed: 20261224, count: 268 } },
};
// What a first-time visitor sees. Change to 'mainnet' once the real tree is live there.
const DEFAULT_NETWORK = 'testnet';
const NETWORK_KEY = 'arbor-network';
// A link's ?network= wins, then the visitor's last choice, then the default.
function startingNetwork() {
  const fromUrl = new URLSearchParams(location.search).get('network');
  if (NETWORKS[fromUrl]) return fromUrl;
  try { const saved = localStorage.getItem(NETWORK_KEY); if (NETWORKS[saved]) return saved; } catch (err) { }
  return DEFAULT_NETWORK;
}
let network = startingNetwork();

const short = a => a.slice(0, 4) + '…' + a.slice(-4);
// Account page on the Stellar Expert explorer, for the network being viewed.
const explorer = addr => 'https://stellar.expert/explorer/' + NETWORKS[network].explorer + '/account/' + encodeURIComponent(addr);
// This page's address with the network in it, so a shared star link opens the right tree.
const pageUrl = hash => location.pathname + '?network=' + network + (hash || '');
const no = slot => 'No. ' + (slot + 1);
const bytes = s => new TextEncoder().encode(s).length;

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
    const e = { slot: order[k], msg: POOL[Math.floor(rnd() * POOL.length)], addr: fakeAddr(), tint: r < 0.3 ? 0 : r < 0.8 ? 1 : 2, mag: 0.75 + Math.pow(rnd(), 2.2) * 1.1 };
    stars.set(e.slot, e); arrivals.push(e);
  }
  return { stars, arrivals };
}
const trees = {};
const treeFor = net => trees[net] || (trees[net] = sampleTree(NETWORKS[net].sample));
// The tree on screen. Reassigned when the network is switched.
let { stars, arrivals } = treeFor(network);

const bg = $('#bg'), sky = $('#sky'), bctx = bg.getContext('2d'), ctx = sky.getContext('2d');
const labelEl = $('#label'), sheet = $('#sheet'), cat = $('#cat'), topEl = $('#top'), ctaEl = $('.cta');
let W = 0, H = 0, DPR = 1;
const view = { cx: 0, top: 0, hc: 0, ready: false };
const sx = new Float32Array(N), sy = new Float32Array(N), sz = new Float32Array(N);
let rot = 0.6, vel = 0, rotGoal = null, dragging = false;
let hover = null, selected = null, chosen = null, step = null, mine = null, labelKey = '';
const christmas = (() => { const d = new Date(); return d.getMonth() === 11 && d.getDate() >= 25; })();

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
  const y1 = (m && composing) ? H - sheet.offsetHeight : H;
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

function draw(time) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const { cx, top, hc } = view, R = hc * 0.42, cp = Math.cos(PHI), sp = Math.sin(PHI);
  // 1.12 enlarges every star, ring and dot together.
  const scale = 1.12 * Math.max(0.62, Math.min(1.3, hc / 560));
  const placing = step === 'place';

  // A soft glow behind the tree and a pool of light on the ground give it depth.
  const baseY = top + hc * cp, midY = top + hc * 0.56;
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
    const t = k / 5, rx = R * (0.08 + 0.92 * t), cy = top + t * hc * cp;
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
    ctx.font = '500 11px "IBM Plex Mono", monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(168,160,140,0.9)';
    ctx.fillText(christmas ? 'S T E L L A   P R I M A' : 'L I G H T S   O N   2 5   D E C', cx, capY);
    ctx.textAlign = 'start';
  }

  for (let i = 0; i < N; i++) {
    const r = R * RAD[i], a = i * GA + rot, c = Math.cos(a), s = Math.sin(a);
    sx[i] = cx + r * c * (1 + 0.16 * s * RAD[i]);
    sy[i] = top + T[i] * hc * cp + r * s * sp;
    sz[i] = (s + 1) / 2;
  }

  ctx.fillStyle = '#F1E8D4';
  for (let i = 0; i < N; i++) {
    if (stars.has(i)) continue;
    ctx.globalAlpha = placing ? 0.2 + 0.45 * sz[i] : 0.05 + 0.17 * sz[i];
    ctx.beginPath(); ctx.arc(sx[i], sy[i], placing ? 1.3 * scale : 0.95 * scale, 0, TAU); ctx.fill();
  }

  for (const e of stars.values()) {
    const i = e.slot, z = sz[i];
    const tw = still ? 1 : 0.84 + 0.16 * Math.sin(time * (1.1 + (i % 7) * 0.23) + i * 12.9898);
    const alpha = (0.14 + 0.86 * Math.pow(z, 1.4)) * tw * (placing ? 0.55 : 1);
    const r = (0.9 + e.mag * 1.15) * (0.42 + 0.9 * z) * scale;
    ctx.fillStyle = 'rgb(' + TINTS[e.tint].rgb + ')';
    if (e.mag > 1.1) { ctx.globalAlpha = alpha * 0.1; ctx.beginPath(); ctx.arc(sx[i], sy[i], r * 2.8, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.arc(sx[i], sy[i], r, 0, TAU); ctx.fill();
    if (e.mag > 1.3 && z > 0.45) {
      ctx.strokeStyle = 'rgb(' + TINTS[e.tint].rgb + ')'; ctx.lineWidth = 0.6; ctx.globalAlpha = alpha * 0.55;
      const f = r * 3.4;
      ctx.beginPath(); ctx.moveTo(sx[i] - f, sy[i]); ctx.lineTo(sx[i] + f, sy[i]); ctx.moveTo(sx[i], sy[i] - f); ctx.lineTo(sx[i], sy[i] + f); ctx.stroke();
    }
  }
  // Faint reflections of the lowest, nearest stars on the ground.
  for (const e of stars.values()) {
    const i = e.slot, z = sz[i], low = (T[i] - 0.7) / 0.3;
    if (low <= 0 || z < 0.5 || placing) continue;
    const r = (0.9 + e.mag * 1.15) * (0.42 + 0.9 * z) * scale;
    const groundY = baseY + (sy[i] - top - T[i] * hc * cp);
    ctx.fillStyle = 'rgb(' + TINTS[e.tint].rgb + ')';
    ctx.globalAlpha = 0.13 * low * z;
    ctx.beginPath(); ctx.ellipse(sx[i], groundY + (1 - T[i]) * hc * cp * 0.55, r * 0.8, r * 2.4, 0, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (mine !== null) { ctx.strokeStyle = 'rgba(227,184,102,0.75)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(sx[mine], sy[mine], 7 * scale, 0, TAU); ctx.stroke(); }

  const drafting = (step === 'place' || step === 'sign' || step === 'sending') && chosen !== null;
  if (placing && hover !== null && hover !== chosen) {
    ctx.strokeStyle = 'rgba(241,232,212,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(sx[hover], sy[hover], 9, 0, TAU); ctx.stroke();
  }
  const focus = drafting ? chosen : (hover !== null ? hover : selected);
  if (focus === null) { setLabel(null); return; }

  const fx = sx[focus], fy = sy[focus];
  if (drafting) {
    ctx.fillStyle = 'rgb(' + TINTS[tint()].rgb + ')';
    ctx.beginPath(); ctx.arc(fx, fy, 3 * scale, 0, TAU); ctx.fill();
  }
  const ring = drafting && !still ? 11 + 2.5 * Math.sin(time * 3) : 11;
  ctx.strokeStyle = '#E3B866'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(fx, fy, ring, 0, TAU); ctx.stroke();

  // Room for the label on each side, stopping at an open panel so the label is never hidden behind one.
  const wide = W > 760, body = document.body.classList;
  const edgeL = wide && body.contains('cataloguing') ? cat.offsetWidth : 0;
  const edgeR = wide && body.contains('composing') ? W - sheet.offsetWidth : W;
  const roomR = edgeR - 30 - (fx + 44), roomL = fx - 44 - 30 - edgeL;
  let flip = fx < cx;
  if ((flip ? roomL : roomR) < 220) flip = roomL > roomR;
  labelEl.style.maxWidth = Math.max(120, Math.min(280, flip ? roomL : roomR)) + 'px';
  const lw = labelEl.offsetWidth;
  const lx = fx + (flip ? -44 : 44);
  const ly = Math.max(34, Math.min(H - labelEl.offsetHeight - 34, fy - 46));
  ctx.strokeStyle = 'rgba(227,184,102,0.7)';
  ctx.beginPath(); ctx.moveTo(fx + (flip ? -8 : 8), fy - 7); ctx.lineTo(lx, ly + 8); ctx.stroke();
  setLabel(focus, drafting, lx, ly, flip, lw);
}

function setLabel(slot, drafting, lx, ly, flip, lw) {
  if (slot === null) { labelEl.classList.remove('on'); labelKey = ''; return; }
  const draft = $('#msg').value.trim();
  const key = slot + '|' + (drafting ? 'd' + draft : 's');
  if (key !== labelKey) {
    labelKey = key;
    const e = stars.get(slot);
    labelEl.children[0].textContent = no(slot) + (drafting ? ' · your star' : (slot === mine ? ' · your star' : ''));
    labelEl.children[1].textContent = drafting ? (draft || 'Your greeting') : e.msg;
    labelEl.children[2].textContent = drafting ? 'Not yet signed' : short(e.addr);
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
      vel += ((paused ? 0 : 0.07) - vel) * Math.min(1, dt * 2);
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

let downX = 0, lastX = 0, moved = 0;
sky.addEventListener('pointerdown', e => {
  dragging = true; rotGoal = null; downX = lastX = e.clientX; moved = 0;
  sky.setPointerCapture(e.pointerId); sky.classList.add('dragging');
});
sky.addEventListener('pointermove', e => {
  if (dragging) {
    const dx = e.clientX - lastX; lastX = e.clientX; moved = Math.max(moved, Math.abs(e.clientX - downX));
    if (moved > 4) { rot += dx * 0.006; vel = Math.max(-3, Math.min(3, dx * 0.36)); hover = null; }
    return;
  }
  if (e.pointerType === 'touch') return;
  hover = nearest(e.clientX, e.clientY, step === 'place', 18);
  sky.classList.toggle('pointing', hover !== null);
});
const release = e => {
  if (!dragging) return;
  dragging = false; sky.classList.remove('dragging');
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
  try { history.replaceState(null, '', pageUrl(slot === null ? '' : '#star-' + (slot + 1))); } catch (err) { }
}

function row(e) {
  const li = document.createElement('li'), b = document.createElement('button');
  b.className = 'row'; b.type = 'button';
  const n = document.createElement('span'); n.className = 'no'; n.textContent = no(e.slot);
  const g = document.createElement('span'); g.className = 'g'; g.textContent = e.msg;
  b.append(n, g);
  b.addEventListener('click', () => { closeCat(); select(e.slot, true); });
  // The address sits beside the button, not inside it, so it can be a real link to the explorer.
  const a = document.createElement('a'); a.className = 'addr';
  a.textContent = e.slot === mine ? 'Your wallet' : short(e.addr);
  a.href = explorer(e.addr); a.target = '_blank'; a.rel = 'noopener noreferrer';
  a.title = 'View this account on Stellar Expert (opens in a new tab)';
  li.append(b, a); return li;
}

function refresh() {
  $('#n-charted').textContent = stars.size.toLocaleString('en-US');
  $('#latest').replaceChildren(...arrivals.slice(-3).reverse().map(row));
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
  $('#s-fee').textContent = NETWORKS[network].fee;
  showWallet();
}

// Switches to the other network's tree. Ignored while a star is being charted.
function setNetwork(next) {
  if (!NETWORKS[next] || next === network || step === 'sending') return;
  closeSheet(); closeCat();
  network = next;
  const tree = treeFor(network);
  stars = tree.stars; arrivals = tree.arrivals; mine = findMine();
  hover = null; selected = null; chosen = null; labelKey = '';
  try { localStorage.setItem(NETWORK_KEY, network); } catch (err) { }
  try { history.replaceState(null, '', pageUrl('')); } catch (err) { }
  showNetwork(); refresh();
  // Tell the wallet kit too, if its code has already been loaded.
  if (walletModule) walletModule.then(w => w.setNetwork(network)).catch(() => { });
}

function nights() {
  const now = new Date(), y = now.getFullYear();
  let x = new Date(y, 11, 25);
  if (christmas) return 'Merry Christmas';
  if (now > x) x = new Date(y + 1, 11, 25);
  const n = Math.ceil((x - now) / 864e5);
  return n + (n === 1 ? ' night' : ' nights') + ' to Christmas';
}

function buildCat() {
  const q = $('#search').value.trim().toLowerCase();
  const all = [...stars.values()].sort((a, b) => a.slot - b.slot);
  const hit = q ? all.filter(e => e.msg.toLowerCase().includes(q) || e.addr.toLowerCase().includes(q) || String(e.slot + 1) === q.replace(/^no\.?\s*/, '')) : all;
  $('#cat-count').textContent = hit.length.toLocaleString('en-US') + (hit.length === 1 ? ' entry' : ' entries');
  if (hit.length) $('#cat-rows').replaceChildren(...hit.map(row));
  else { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'No star matches that search.'; $('#cat-rows').replaceChildren(li); }
}
function openCat() {
  closeSheet();
  document.body.classList.add('cataloguing'); cat.inert = false;
  $('#v-cat').setAttribute('aria-pressed', 'true'); $('#v-atlas').setAttribute('aria-pressed', 'false');
  buildCat(); $('#search').focus({ preventScroll: true });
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
  $('#place-no').textContent = no(chosen);
  $('#place-where').textContent = 'In ' + where(chosen) + '. Tap any faint point on the tree to move it.';
  turnTo(chosen);
}
function setStep(s) {
  step = s;
  const order = ['write', 'place', 'sign'], at = s === 'sending' || s === 'done' ? 3 : order.indexOf(s);
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.dataset.pane === s));
  document.querySelectorAll('#steps li').forEach((li, i) => { li.classList.toggle('on', i === at); li.classList.toggle('done', i < at); });
  if (s === 'place') { if (chosen === null) chosen = suggest(); showPlace(); }
  if (s === 'sign') {
    $('#s-msg').textContent = $('#msg').value.trim();
    $('#s-place').textContent = no(chosen) + ', ' + where(chosen);
    $('#s-tint').textContent = TINTS[tint()].name;
    // Fetch the wallet code in the background so it is ready by the time "sign" is pressed.
    loadWallet().then(w => w.currentAddress()).then(setAddress).catch(() => { });
  }
}

// --- Wallet (Stellar Wallets Kit, loaded on demand from wallet.js) ---
let walletModule = null, address = null, attempt = 0;
function loadWallet() {
  if (!walletModule) {
    walletModule = import('./wallet.js').then(w => { w.setNetwork(network); w.onAddressChange(setAddress); return w; });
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
  $('#sign').textContent = address ? 'Sign and chart' : 'Connect and sign';
  $('#open').textContent = mine !== null ? 'Find your star' : 'Chart your star';
}
function setAddress(a) {
  const before = mine;
  address = a || null;
  mine = findMine();
  try { if (address) localStorage.setItem(WALLET_KEY, '1'); else localStorage.removeItem(WALLET_KEY); } catch (err) { }
  showWallet();
  if (mine !== before) refresh();
}
// Connects a wallet unless one already is. Resolves with the address, or null if the visitor closed the picker.
async function connectWallet(onPick) {
  const w = await loadWallet().catch(() => { throw new Error('The wallet code couldn’t load. Check your connection and try again.'); });
  let addr = await w.currentAddress();
  if (!addr) {
    const choice = await pickWallet(w.listWallets());
    if (!choice) return null;
    if (onPick) onPick(choice);
    addr = await w.connectWith(choice.id);
    if (!addr) throw new Error('No address came back from the wallet.');
  }
  setAddress(addr);
  return addr;
}
async function disconnectWallet() {
  try { const w = await loadWallet(); await w.disconnect(); } catch (err) { }
  setAddress(null);
}
const walletError = err => (err && typeof err.message === 'string' && err.message) || 'The wallet didn’t connect. Try again.';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function openSheet() {
  if (mine !== null) { select(mine, true); return; }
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
  const v = $('#msg').value.trim(), err = $('#err');
  if (!v) { err.textContent = 'Write a greeting first.'; return false; }
  if (bytes(v) > LIMIT) { err.textContent = 'That is ' + bytes(v) + ' bytes. Shorten it to ' + LIMIT + ' or fewer.'; return false; }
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
$('#msg').addEventListener('input', () => {
  const b = bytes($('#msg').value.trim()), el = $('#bytes');
  el.textContent = b + ' / ' + LIMIT + ' bytes'; el.classList.toggle('over', b > LIMIT);
  // Flag unwelcome content as it is typed, not only when "continue" is pressed.
  const issue = check($('#msg').value.trim());
  $('#err').textContent = issue ? issue.message : '';
  $('#msg').classList.toggle('flagged', !!issue);
});
$('#to-place').addEventListener('click', () => { if (validate()) setStep('place'); });
$('#reroll').addEventListener('click', () => { chosen = suggest(); showPlace(); });
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => setStep(b.dataset.go)));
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
  if (problem) { setStep('sign'); $('#sign-err').textContent = problem; return; }
  if (!addr) { setStep('sign'); return; }

  // Prototype: the wallet connection above is real; the steps below only simulate the ledger.
  $('#status').textContent = 'Connected as ' + short(addr);
  await wait(1200);
  $('#status').textContent = 'Charting your star';
  await wait(1500);
  const e = { slot: chosen, msg: $('#msg').value.trim(), addr, tint: tint(), mag: 1.45 };
  stars.set(e.slot, e); arrivals.push(e); mine = e.slot;
  refresh(); select(mine, false);
  $('#done-text').textContent = no(mine) + ', in ' + where(mine) + ', now carries your greeting.';
  showWallet();
  setStep('done');
});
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
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (document.body.classList.contains('cataloguing')) closeCat(); else closeSheet();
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
  if (player.playing) listen(false);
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

resize(); refresh(); showNetwork();
// A returning visitor who connected before: fetch the wallet code quietly and restore the connection.
try {
  if (localStorage.getItem(WALLET_KEY)) setTimeout(() => { loadWallet().then(w => w.currentAddress()).then(setAddress).catch(() => { }); }, 0);
} catch (err) { }
$('#nights').textContent = nights();
const m = /^#star-(\d+)$/.exec(location.hash);
if (m && stars.has(Number(m[1]) - 1)) { selected = Number(m[1]) - 1; rot = Math.PI / 2 - selected * GA; }
requestAnimationFrame(frame);
