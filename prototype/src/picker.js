// The wallet picker: our own dialog in the star atlas style, shown instead of the kit's built-in popup.
// Pure UI with no wallet code. It is handed a list of wallets and resolves with the one the visitor picks.

const SVG = 'http://www.w3.org/2000/svg';
const TINTS = ['#E3B866', '#F1E8D4', '#A9C4E8'];
// Extra line under a wallet's name, keyed by the kit's wallet id.
const NOTES = { varial: 'Formerly Freighter' };

let dialog = null, listEl = null, statusEl = null, settle = null, openId = 0;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// A small still version of the page's tree: the same spiral of places on a tiered cone.
function tree() {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 120 128');
  svg.setAttribute('class', 'picker-tree');
  svg.setAttribute('aria-hidden', 'true');
  const add = (tag, attrs) => {
    const node = document.createElementNS(SVG, tag);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    svg.append(node);
    return node;
  };
  const count = 170, golden = Math.PI * (3 - Math.sqrt(5)), tilt = 0.24;
  const cx = 60, top = 26, height = 86, radius = height * 0.42, cosT = Math.cos(tilt), sinT = Math.sin(tilt);
  let seed = 1225;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  add('line', { x1: cx, y1: 20, x2: cx, y2: top + height * cosT + 6, stroke: 'rgba(241,232,212,.18)', 'stroke-width': 0.5, 'stroke-dasharray': '1 3' });
  add('ellipse', { cx, cy: top + height * cosT, rx: radius, ry: radius * sinT, fill: 'none', stroke: 'rgba(241,232,212,.24)', 'stroke-width': 0.5 });
  for (let i = 0; i < count; i++) {
    const f = Math.sqrt((i + 0.5) / count), tier = f * 5 - Math.floor(f * 5);
    const reach = (0.08 + 0.92 * f) * (0.78 + 0.22 * tier);
    const angle = i * golden + 0.6, s = Math.sin(angle), depth = (s + 1) / 2;
    const roll = rnd(), mag = 0.5 + Math.pow(rnd(), 2.2);
    const star = add('circle', {
      cx: (cx + radius * reach * Math.cos(angle) * (1 + 0.1 * s * reach)).toFixed(2),
      cy: (top + f * height * cosT + radius * reach * s * sinT).toFixed(2),
      r: ((0.34 + mag * 0.5) * (0.6 + 0.5 * depth)).toFixed(2),
      fill: TINTS[roll < 0.3 ? 0 : roll < 0.8 ? 1 : 2],
      opacity: (0.3 + 0.7 * depth).toFixed(2),
    });
    if (rnd() < 0.3) { star.setAttribute('class', 'twinkle'); star.style.animationDelay = (rnd() * 3.2).toFixed(2) + 's'; }
  }
  const x = cx, y = 12, r = 7, w = r * 0.72;
  add('path', {
    d: `M${x} ${y - r}Q${x} ${y} ${x + w} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - w} ${y}Q${x} ${y} ${x} ${y - r}Z`,
    fill: 'none', stroke: '#E3B866', 'stroke-width': 0.8,
  });
  return svg;
}

function build() {
  if (dialog) return;
  dialog = el('dialog', 'picker');
  dialog.setAttribute('aria-labelledby', 'picker-h');
  const inner = el('div', 'picker-inner');

  const close = el('button', 'x picker-x', 'Close');
  close.type = 'button';
  close.addEventListener('click', dismiss);

  const head = el('div', 'picker-head');
  const title = el('h2', '', 'Choose a wallet');
  title.id = 'picker-h';
  head.append(tree(), el('span', 'eyebrow', 'Sign your greeting'), title, el('p', 'hint-text', 'Your keys never leave your wallet.'));

  statusEl = el('p', 'picker-status');
  statusEl.setAttribute('role', 'status');
  listEl = el('ol', 'wallets');

  inner.append(close, head, statusEl, listEl, el('p', 'fine', 'Connecting shares only your public address.'));
  dialog.append(inner);
  // A click on the dimmed area outside the frame lands on the dialog element itself.
  dialog.addEventListener('click', event => { if (event.target === dialog) dismiss(); });
  // Escape: handled directly, with the dialog's own events as a backstop for any other way it gets closed.
  dialog.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); dismiss(); } });
  dialog.addEventListener('cancel', dismiss);
  // The close event arrives a moment late, so ignore one left over from before the picker was reopened.
  dialog.addEventListener('close', () => { if (!dialog.open) dismiss(); });
  document.body.append(dialog);
}

// Closes the picker without a choice. Safe to call when it is already closed.
function dismiss() {
  if (settle) settle(null);
  else if (dialog.open) dialog.close();
}

function row(wallet) {
  const li = el('li');
  const button = el('button', wallet.isAvailable ? 'wallet' : 'wallet absent');
  button.type = 'button';

  // Each wallet's icon hangs as an ornament.
  const bauble = el('span', 'bauble');
  const img = new Image();
  img.alt = '';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.addEventListener('error', () => { img.remove(); bauble.textContent = wallet.name.slice(0, 1); });
  img.src = wallet.icon;
  bauble.append(img);

  const body = el('span', 'w-body');
  body.append(el('span', 'w-name', wallet.name));
  if (Object.hasOwn(NOTES, wallet.id)) body.append(el('span', 'w-sub', NOTES[wallet.id]));

  // WalletConnect is not something installed in this browser: it reaches wallet apps on a phone.
  const phone = wallet.id === 'wallet_connect';
  button.append(bauble, body, el('span', 'w-state', phone ? (wallet.isAvailable ? 'Phone wallets' : 'Unavailable') : wallet.isAvailable ? 'Detected' : 'Install'));
  if (!wallet.isAvailable) button.setAttribute('aria-label', wallet.name + ', not installed. Opens its website in a new tab.');
  button.addEventListener('click', () => {
    if (wallet.isAvailable) { if (settle) settle(wallet); return; }
    if (/^https:\/\//.test(wallet.url)) window.open(wallet.url, '_blank', 'noopener');
  });
  li.append(button);
  return li;
}

function show(wallets) {
  // Inside a wallet's own in-app browser there is nothing to choose: use that wallet.
  const host = wallets.find(w => w.isPlatformWrapper && w.isAvailable);
  if (host) { settle(host); return; }
  const ready = wallets.filter(w => w.isAvailable), absent = wallets.filter(w => !w.isAvailable);
  statusEl.textContent = ready.length ? '' : 'No wallet found in this browser. Install one, then come back and reload.';
  statusEl.hidden = ready.length > 0;
  listEl.replaceChildren(...[...ready, ...absent].map(row));
}

/**
 * Opens the picker. `source` is the wallet list or a promise of it: [{ id, name, icon, url, isAvailable, isPlatformWrapper }].
 * Resolves with the chosen wallet, or null if the visitor closes the picker.
 */
export function pickWallet(source) {
  build();
  const id = ++openId;
  listEl.replaceChildren();
  statusEl.textContent = 'Looking for wallets';
  statusEl.hidden = false;
  if (!dialog.open) dialog.showModal();
  return new Promise(resolve => {
    settle = value => {
      settle = null;
      if (dialog.open) dialog.close();
      resolve(value);
    };
    Promise.resolve(source).then(
      wallets => { if (id === openId && settle) show(wallets); },
      () => { if (id === openId && settle) { statusEl.hidden = false; statusEl.textContent = 'Couldn’t look for wallets. Close this and try again.'; } },
    );
  });
}
