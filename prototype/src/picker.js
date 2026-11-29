// The wallet picker: our own dialog in the star atlas style, shown instead of the kit's built-in popup.
// Pure UI with no wallet code. It is handed a list of wallets and resolves with the one the visitor picks.
// The same dialog then asks which account to use, for a wallet that holds several (a Ledger).

const SVG = 'http://www.w3.org/2000/svg';
const TINTS = ['#E3B866', '#F1E8D4', '#A9C4E8', '#EE8E72', '#9FD3A8', '#D4AEEA'];
// Extra line under a wallet's name, keyed by the kit's wallet id.
const NOTES = { varial: 'Formerly Freighter', LEDGER: 'Hardware wallet, plugged in by USB' };
// Wallets that are a device and not something installed in the browser.
const DEVICES = ['LEDGER'];

let dialog = null, listEl = null, statusEl = null, settle = null, openId = 0;
let eyebrowEl = null, titleEl = null, hintEl = null, fineEl = null;
// What the dialog says in each of its two uses.
const WORDS = {
  wallet: { eyebrow: 'Sign your greeting', title: 'Choose a wallet', hint: 'Your keys never leave your wallet.', fine: 'Connecting shares only your public address.' },
  account: { eyebrow: 'Your Ledger', title: 'Choose an account', hint: 'These are the first ten accounts on the device.', fine: 'One star per account. Pick the one your star should belong to.' },
};
function say(use) {
  eyebrowEl.textContent = WORDS[use].eyebrow; titleEl.textContent = WORDS[use].title;
  hintEl.textContent = WORDS[use].hint; fineEl.textContent = WORDS[use].fine;
}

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
      fill: TINTS[roll < 0.24 ? 0 : roll < 0.62 ? 1 : roll < 0.8 ? 2 : roll < 0.88 ? 3 : roll < 0.95 ? 4 : 5],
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
  eyebrowEl = el('span', 'eyebrow'); titleEl = el('h2'); hintEl = el('p', 'hint-text'); fineEl = el('p', 'fine');
  titleEl.id = 'picker-h';
  head.append(tree(), eyebrowEl, titleEl, hintEl);

  statusEl = el('p', 'picker-status');
  statusEl.setAttribute('role', 'status');
  listEl = el('ol', 'wallets');

  inner.append(close, head, statusEl, listEl, fineEl);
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

  // WalletConnect is not something installed in this browser: it reaches wallet apps on a phone. A hardware
  // wallet is not installed either: it is plugged in, and only some browsers can talk to it.
  const phone = wallet.id === 'wallet_connect', device = DEVICES.includes(wallet.id);
  const state = phone ? (wallet.isAvailable ? 'Phone wallets' : 'Unavailable')
    : device ? (wallet.isAvailable ? 'By USB' : 'Not in this browser')
      : wallet.isAvailable ? 'Detected' : 'Install';
  button.append(bauble, body, el('span', 'w-state', state));
  if (!wallet.isAvailable) button.setAttribute('aria-label', device
    ? wallet.name + ' can’t be used in this browser. It needs Chrome, Edge, Brave or Opera on a computer.'
    : wallet.name + ', not installed. Opens its website in a new tab.');
  button.addEventListener('click', () => {
    if (wallet.isAvailable) { if (settle) settle(wallet); return; }
    // There is nothing to install for a device, so there is nowhere useful to send the visitor.
    if (!device && /^https:\/\//.test(wallet.url)) window.open(wallet.url, '_blank', 'noopener');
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
  say('wallet');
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

const brief = address => address.slice(0, 6) + '…' + address.slice(-6);

function accountRow(account) {
  const li = el('li');
  const button = el('button', 'wallet');
  button.type = 'button';
  const body = el('span', 'w-body');
  body.append(el('span', 'w-name', brief(account.address)));
  button.append(el('span', 'bauble', String(account.index + 1)), body, el('span', 'w-state', 'Account ' + (account.index + 1)));
  button.setAttribute('aria-label', 'Account ' + (account.index + 1) + ', ' + account.address);
  button.title = account.address;
  button.addEventListener('click', () => { if (settle) settle(account.address); });
  li.append(button);
  return li;
}

/**
 * Asks which account to use. `source` is a promise of the accounts, [{ address, index }]: reading them off a
 * device takes a few seconds, and the dialog says so meanwhile.
 * Resolves with the chosen address, or null if the visitor closes the dialog. Rejects if the accounts
 * couldn't be read.
 */
export function pickAccount(source) {
  build();
  say('account');
  const id = ++openId;
  listEl.replaceChildren();
  statusEl.textContent = 'Reading the accounts. Unlock your Ledger and open the Stellar app on it.';
  statusEl.hidden = false;
  if (!dialog.open) dialog.showModal();
  return new Promise((resolve, reject) => {
    settle = value => {
      settle = null;
      if (dialog.open) dialog.close();
      resolve(value);
    };
    Promise.resolve(source).then(
      accounts => {
        if (id !== openId || !settle) return;
        statusEl.hidden = true;
        listEl.replaceChildren(...accounts.map(accountRow));
      },
      problem => {
        if (id !== openId || !settle) return;
        settle = null;
        if (dialog.open) dialog.close();
        reject(problem);
      },
    );
  });
}
