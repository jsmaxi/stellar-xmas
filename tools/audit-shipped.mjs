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

// Advisories that have been looked at and accepted on purpose. Each entry is one advisory, in one package, at
// the places in node_modules listed, for the reason given. Anything else still fails the check: the same
// advisory turning up somewhere new, a different advisory in the same package, or this one after its "until"
// date, when it must be looked at again. Remove an entry as soon as the check says it is no longer needed.
const ACCEPTED = [
  {
    advisory: 'GHSA-mrhx-c7xc-m3w5',
    package: 'zod',
    at: ['node_modules/zod', 'node_modules/@reown/appkit-wallet/node_modules/zod'],
    until: '2027-02-28',
    reason: 'Comes in with WalletConnect (the kit\'s wallet-connect module, through @reown/appkit). The affected '
      + 'zod can run out of memory when asked to validate an oversized collection. Here it runs only in the '
      + 'visitor\'s own browser, on data from WalletConnect\'s services, in parts of AppKit (its embedded wallet '
      + 'and EVM typing) that a Stellar connection does not use. The worst case is the visitor\'s own tab '
      + 'hanging. No fixed version can be chosen from here: the versions are pinned by the wallet kit. '
      + 'WalletConnect is only loaded at all when a project ID is set in prototype/src/config.js.',
  },
];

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
// Anything else the app depends on directly (its own "dependencies", such as the Stellar SDK) ships in full.
for (const name of Object.keys(lock[''].dependencies || {})) {
  const path = find('', name);
  if (!path) fail('"' + name + '" is in package.json but not in package-lock.json; run "npm install" in prototype/.');
  if (path !== KIT) roots.push(path);
}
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

// 4. Keep the entries that are real advisories (not just "depends on a vulnerable package") and sort them:
//    in a shipped package (fails the check), accepted on purpose (see ACCEPTED), or not shipped at all.
const today = new Date().toISOString().slice(0, 10);
const ours = [], accepted = [], others = [], used = new Set();
const describe = (entry, advisories) => `${entry.severity.padEnd(8)} ${entry.name}  ${advisories.map(a => a.title + ' (' + a.url + ')').join('; ')}`;
for (const entry of Object.values(report.vulnerabilities || {})) {
  const advisories = entry.via.filter(v => typeof v === 'object');
  if (!advisories.length) continue;
  const where = (entry.nodes || []).filter(path => shipped.has(path));
  if (!where.length) { others.push(describe(entry, advisories)); continue; }
  // An advisory is let through only if an ACCEPTED entry names it, this package, and every place it was found.
  const stillOurs = [];
  for (const advisory of advisories) {
    const pass = ACCEPTED.find(a => String(advisory.url).endsWith('/' + a.advisory) && a.package === entry.name);
    if (pass) used.add(pass);
    const strays = pass ? where.filter(path => !pass.at.includes(path)) : where;
    if (!pass) stillOurs.push(advisory);
    else if (today > pass.until) { stillOurs.push(advisory); ours.push(`         (${pass.advisory} was accepted until ${pass.until}. Look at it again, then renew or remove the entry in ACCEPTED.)`); }
    else if (strays.length) { stillOurs.push(advisory); ours.push(`         (${pass.advisory} is accepted, but not at: ${strays.join(', ')})`); }
    else accepted.push(`${describe(entry, [advisory])}\n           accepted until ${pass.until}: ${pass.reason}`);
  }
  if (stillOurs.length) ours.unshift(describe(entry, stillOurs));
}
const unused = ACCEPTED.filter(a => !used.has(a));

console.log(`Wallet modules enabled: ${enabled.join(', ')}`);
console.log(`Packages the site ships or builds with: ${shipped.size} of ${Object.keys(lock).length - 1}`);
if (others.length) console.log(`\nAdvisories in packages the site does NOT ship (for information):\n  ${others.join('\n  ')}`);
if (accepted.length) console.log(`\nAdvisories in shipped packages that were accepted on purpose (see ACCEPTED in this script):\n  ${accepted.join('\n  ')}`);
if (unused.length) console.log(`\nEntries in ACCEPTED that are no longer needed and should be removed: ${unused.map(a => a.advisory + ' (' + a.package + ')').join(', ')}`);
if (ours.length) {
  console.error(`\nAdvisories in packages the site ships or builds with:\n  ${ours.join('\n  ')}`);
  process.exit(1);
}
console.log(accepted.length ? '\nNo advisories in packages the site ships or builds with, other than the accepted ones above.'
  : '\nNo advisories in packages the site ships or builds with.');
