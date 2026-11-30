// Draws the social share image, prototype/public/og-image.png (1200 x 630).
//
// The image uses the site's own fonts, and those are web fonts: they are not on this computer, and nothing
// here installs them. A browser can fetch them, though. So this script serves one small page on this computer
// only; the page draws the image on a canvas with the real fonts and hands the finished picture back, and the
// script saves it and stops.
//
// Usage:  node tools/make-share-image.mjs [port]      (default port 4179)
//         then open the address it prints in any browser. The file is written as soon as the page has drawn.
//
// It uses only what comes with Node. The touch icon has no lettering and is still drawn by make-share-images.ps1.
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const port = Number(process.argv[2]) || 4179;
const out = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'prototype', 'public', 'og-image.png');
const PNG = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

const page = String.raw`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Arbor Stellaris: share image</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Old+Standard+TT:ital@0;1&family=Jost:wght@400;500&display=swap">
<style>
  body { margin: 0; padding: 24px; background: #05070D; color: #A8A08C; font: 14px/1.5 system-ui, sans-serif; }
  canvas { display: block; max-width: 100%; height: auto; border: 1px solid #2A3040; }
  p { margin: 14px 0 0; }
</style>
<canvas id="image" width="1200" height="630"></canvas>
<p id="said">Fetching the fonts...</p>
<script type="module">
const INK = '10,14,26', CREAM = '241,232,212', GOLD = '227,184,102', FROST = '169,196,232', DIM = '168,160,140';
const SERIF = '"Old Standard TT", Georgia, serif', LABEL = 'Jost, "Century Gothic", sans-serif';
const canvas = document.querySelector('#image'), g = canvas.getContext('2d'), W = 1200, H = 630, TAU = Math.PI * 2;
const said = document.querySelector('#said');
const rgba = (rgb, alpha) => 'rgba(' + rgb + ',' + Math.max(0, Math.min(1, alpha)) + ')';
// The same picture every time: dice that always fall the same way.
const dice = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function dot(rgb, alpha, x, y, size) { g.fillStyle = rgba(rgb, alpha); g.beginPath(); g.arc(x, y, size, 0, TAU); g.fill(); }

// The same placement as the page: 1,000 places on a tiered cone, on a golden-angle spiral.
function tree(centerX, top, height, turn) {
  const count = 1000, golden = Math.PI * (3 - Math.sqrt(5)), tilt = 0.24;
  const radius = height * 0.42, cosT = Math.cos(tilt), sinT = Math.sin(tilt);
  const scale = Math.max(0.62, Math.min(1.3, height / 560)), roll = dice(20261225);
  g.lineWidth = 1;
  for (let ring = 1; ring <= 5; ring++) {
    const f = ring / 5, rx = radius * (0.08 + 0.92 * f), cy = top + f * height * cosT;
    g.strokeStyle = rgba(CREAM, ring === 5 ? 0.24 : 0.09);
    g.beginPath(); g.ellipse(centerX, cy, rx, rx * sinT, 0, 0, TAU); g.stroke();
  }
  for (let i = 0; i < count; i++) {
    const f = Math.sqrt((i + 0.5) / count), tier = f * 5 - Math.floor(f * 5);
    const reach = (0.08 + 0.92 * f) * (0.78 + 0.22 * tier);
    const angle = i * golden + turn, c = Math.cos(angle), s = Math.sin(angle);
    const x = centerX + radius * reach * c * (1 + 0.1 * s * reach);
    const y = top + f * height * cosT + radius * reach * s * sinT;
    const depth = (s + 1) / 2, taken = roll(), tintRoll = roll(), mag = 0.75 + Math.pow(roll(), 2.2) * 1.1;
    if (taken > 0.42) { dot(CREAM, 0.07 + 0.13 * depth, x, y, 0.95 * scale); continue; }
    const rgb = tintRoll < 0.3 ? GOLD : tintRoll > 0.8 ? FROST : CREAM;
    const alpha = 0.26 + 0.74 * depth, size = (0.9 + mag * 1.15) * (0.62 + 0.5 * depth) * scale;
    if (mag > 1.1) dot(rgb, alpha * 0.1, x, y, size * 2.8);
    dot(rgb, alpha, x, y, size);
    if (mag > 1.3 && depth > 0.45) {
      const length = size * 3.4;
      g.strokeStyle = rgba(rgb, alpha * 0.55); g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(x - length, y); g.lineTo(x + length, y); g.moveTo(x, y - length); g.lineTo(x, y + length); g.stroke();
    }
  }
}
// The four-pointed star at the top, in outline.
function sparkle(x, y, size) {
  const k = size * 0.17, wide = size * 0.72;
  const points = [[x, y - size], [x + k, y - k], [x + wide, y], [x + k, y + k], [x, y + size], [x - k, y + k], [x - wide, y], [x - k, y - k]];
  g.strokeStyle = rgba(GOLD, 1); g.lineWidth = 1.5; g.lineJoin = 'miter';
  g.beginPath(); points.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.closePath(); g.stroke();
}
// One line of lettering, its left edge at x and its baseline at y. "spread" is extra room between letters, in ems.
function line(text, font, rgb, x, y, spread = 0) {
  g.font = font; g.fillStyle = rgba(rgb, 1); g.textBaseline = 'alphabetic';
  if (!spread) { g.fillText(text, x, y); return; }
  const gap = spread * parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)[1]);
  for (const letter of text) { g.fillText(letter, x, y); x += g.measureText(letter).width + gap; }
}

function draw() {
  g.fillStyle = rgba(INK, 1); g.fillRect(0, 0, W, H);
  // The rings of the chart, centred on the tree, and a scatter of faint background stars.
  g.strokeStyle = rgba(CREAM, 0.05); g.lineWidth = 1;
  for (let r = 110; r < 1300; r += 110) { g.beginPath(); g.arc(885, 330, r, 0, TAU); g.stroke(); }
  const sky = dice(4242);
  for (let i = 0; i < 220; i++) { const alpha = 0.06 + sky() * 0.2, x = sky() * W, y = sky() * H; dot(CREAM, alpha, x, y, 0.5 + sky() * 0.9); }
  // The plate's double border.
  g.strokeStyle = rgba(CREAM, 0.24); g.strokeRect(24.5, 24.5, W - 49, H - 49);
  g.strokeStyle = rgba(CREAM, 0.10); g.strokeRect(32.5, 32.5, W - 65, H - 65);
  tree(885, 152, 388, 0.6);
  sparkle(885, 124, 17);
  line('STELLAR  ·  CHRISTMAS 2026', '500 16px ' + LABEL, DIM, 92, 212, 0.34);
  line('Arbor Stellaris', '400 84px ' + SERIF, CREAM, 88, 322);
  line('A Christmas tree charted', 'italic 400 34px ' + SERIF, DIM, 92, 384);
  line('by its greetings', 'italic 400 34px ' + SERIF, DIM, 92, 428);
  line('EVERY STAR IS A GREETING', '500 14px ' + LABEL, GOLD, 92, 532, 0.34);
}

try {
  // Every cut that is used must be in hand before a letter is drawn, or the browser would quietly use another face.
  const cuts = ['400 84px "Old Standard TT"', 'italic 400 34px "Old Standard TT"', '500 16px Jost'];
  const got = await Promise.all(cuts.map(cut => document.fonts.load(cut)));
  if (got.some(faces => faces.length === 0)) throw new Error('a font could not be fetched (is this computer online?)');
  draw();
  const picture = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  const answer = await fetch('/save', { method: 'POST', body: picture });
  said.textContent = answer.ok ? 'Saved as prototype/public/og-image.png. This tab can be closed.' : 'Drawn, but not saved: ' + await answer.text();
} catch (err) {
  said.textContent = 'Not drawn: ' + err.message;
}
</script>
`;

const server = createServer((request, response) => {
  if (request.method === 'GET' && (request.url === '/' || request.url.startsWith('/?'))) {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(page);
    return;
  }
  if (request.method === 'POST' && request.url === '/save') {
    const parts = [];
    let size = 0;
    request.on('data', part => { size += part.length; if (size > 8e6) request.destroy(); else parts.push(part); });
    request.on('end', () => {
      const picture = Buffer.concat(parts);
      // Only a PNG is ever written, and only to the one place this script is for.
      if (!PNG.every((byte, at) => picture[at] === byte)) { response.writeHead(400); response.end('that is not a PNG'); return; }
      writeFileSync(out, picture);
      response.writeHead(200); response.end('saved');
      console.log('Wrote ' + out + ' (' + picture.length.toLocaleString('en-US') + ' bytes).');
      server.close(); setTimeout(() => process.exit(0), 300);
    });
    return;
  }
  response.writeHead(404); response.end();
});
// This computer only: nothing outside it can reach the page or hand in a picture.
server.listen(port, '127.0.0.1', () => console.log('Open http://localhost:' + port + '/ in a browser to draw and save the share image.'));
