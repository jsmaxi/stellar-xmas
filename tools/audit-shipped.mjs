// Checks the web app's dependencies against npm's advisory list, and fails only for advisories in code the
// site actually ships or builds with.
//
// Why not plain `npm audit`? The wallet kit depends on libraries for every wallet it supports, including ones
// this site does not enable (WalletConnect, Ledger, HOT and others). Their advisories would keep a plain audit
// permanently red and hide a real problem. This script works out which packages our code can reach and
// judges only those. Everything else is still listed, as a note.
//
// Usage: node tools/audit-shipped.mjs        (needs network access; installs nothing)
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = resolve(dirname(fileURLToPath(import.meta.url)), '../prototype');
const lock = JSON.parse(readFileSync(join(app, 'package-lock.json'), 'utf8')).packages;
const KIT = 'node_modules/@creit-tech/stellar-wallets-kit';

// What the kit's own core (its sdk and types entry points) imports.
const KIT_CORE = ['preact', 'htm', '@preact/signals', '@twind/core', '@twind/preset-autoprefix', '@twind/preset-tailwind'];
// What each wallet module of the kit imports. A module missing from this list fails the check on purpose,
// so that enabling a new wallet forces a look at what it brings in.
const KIT_MODULES = {
  albedo: ['@albedo-link/intent'],
  freighter: ['@stellar/freighter-api', '@jsr/std__encoding'],
  hana: [],
  lobstr: ['@lobstrco/signer-extension-api'],
  rabet: [],
  xbull: ['@creit.tech/xbull-wallet-connect'],
  klever: [], onekey: [], bitget: [], fordefi: [], cactuslink: [], dcent: [], scopuly: [], ghostsig: [],
  hotwallet: ['@hot-wallet/sdk'],
  'wallet-connect': ['@walletconnect/sign-client', '@reown/appkit'],
  ledger: ['@ledgerhq/hw-app-str', '@ledgerhq/hw-transport', '@ledgerhq/hw-transport-webusb', '@stellar/stellar-sdk', '@jsr/std__encoding'],
  trezor: ['@trezor/connect-web', '@stellar/stellar-sdk', '@jsr/std__encoding'],
};

const fail = message => { console.error('audit-shipped: ' + message); process.exit(1); };

// Finds a dependency the way Node does: the nearest node_modules folder, walking up from the package asking.
function find(from, name) {
  for (let dir = from; ;) {
    const path = (dir ? dir + '/' : '') + 'node_modules/' + name;
    if (lock[path]) return path;
    if (!dir) return null;
    const cut = dir.lastIndexOf('/node_modules/');
    dir = cut < 0 ? '' : dir.slice(0, cut);
  }
}

// 1. Which wallet modules does the site import?
const source = readFileSync(join(app, 'src/wallet.js'), 'utf8');
const enabled = [...source.matchAll(/stellar-wallets-kit\/modules\/([\w-]+)['"]/g)].map(m => m[1]).filter(m => m !== 'utils');
if (/stellar-wallets-kit\/modules\/utils['"]/.test(source)) fail('src/wallet.js imports the kit\'s "modules/utils", which pulls in every default wallet. List the wallets one by one instead.');
if (!enabled.length) fail('found no wallet modules in src/wallet.js; has the file moved?');
const unknown = enabled.filter(m => !Object.hasOwn(KIT_MODULES, m));
if (unknown.length) fail('unknown wallet module(s): ' + unknown.join(', ') + '. Add what they import to KIT_MODULES in this script.');

// 2. Every package those modules, the kit's core and the build tool depend on.
const roots = [KIT, 'node_modules/vite'];
for (const name of [...KIT_CORE, ...enabled.flatMap(m => KIT_MODULES[m])]) {
  const path = find(KIT, name);
  if (!path) fail('"' + name + '" is not in package-lock.json; the lists in this script need updating.');
  roots.push(path);
}
const shipped = new Set(), queue = [...roots];
while (queue.length) {
  const path = queue.pop();
  if (shipped.has(path)) continue;
  shipped.add(path);
  // The kit itself is a root, but its full dependency list is exactly what we are narrowing down.
  if (path === KIT) continue;
  const deps = { ...lock[path].dependencies, ...lock[path].peerDependencies, ...lock[path].optionalDependencies };
  for (const name of Object.keys(deps)) { const next = find(path, name); if (next) queue.push(next); }
}

// 3. Ask npm which locked packages have advisories. A non-zero exit just means it found some.
let raw;
try { raw = execSync('npm audit --json --package-lock-only', { cwd: app, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }); }
catch (error) { raw = error.stdout; }
let report;
try { report = JSON.parse(raw); } catch { fail('could not read the output of npm audit.'); }
if (report.error) fail('npm audit failed: ' + (report.error.summary || report.error.code || 'unknown error'));

// 4. Keep the entries that are real advisories (not just "depends on a vulnerable package") and sort them.
const ours = [], others = [];
for (const entry of Object.values(report.vulnerabilities || {})) {
  const advisories = entry.via.filter(v => typeof v === 'object');
  if (!advisories.length) continue;
  const where = (entry.nodes || []).filter(path => shipped.has(path));
  const line = `${entry.severity.padEnd(8)} ${entry.name}  ${advisories.map(a => a.title + ' (' + a.url + ')').join('; ')}`;
  (where.length ? ours : others).push(line);
}

console.log(`Wallet modules enabled: ${enabled.join(', ')}`);
console.log(`Packages the site ships or builds with: ${shipped.size} of ${Object.keys(lock).length - 1}`);
if (others.length) console.log(`\nAdvisories in packages the site does NOT ship (for information):\n  ${others.join('\n  ')}`);
if (ours.length) {
  console.error(`\nAdvisories in packages the site ships or builds with:\n  ${ours.join('\n  ')}`);
  process.exit(1);
}
console.log('\nNo advisories in packages the site ships or builds with.');
