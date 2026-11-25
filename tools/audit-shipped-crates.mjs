// Checks the contracts' Rust dependencies against the RustSec advisory list, and fails only for advisories in
// crates that end up in, or help build, the contract that goes on chain.
//
// Why not plain `cargo audit`? The lock file also holds the Soroban test host: a simulator of the network that
// soroban-sdk pulls in for `cargo test`, with its own cryptography crates. None of that is compiled into the
// contract. Advisories there can only be fixed by the SDK's authors, so a plain audit would stay red over code
// we never ship and hide a real problem. This script asks cargo which crates the WASM build uses and judges
// only those. Everything else is still listed, as a note.
//
// Usage: node tools/audit-shipped-crates.mjs      (needs cargo-audit and network access; installs nothing)
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fail = message => { console.error('audit-shipped-crates: ' + message); process.exit(1); };

function run(command, args, { allowFailure = false } = {}) {
  try {
    return execFileSync(command, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 * 1024 * 1024 });
  } catch (error) {
    if (allowFailure && typeof error.stdout === 'string' && error.stdout) return error.stdout;
    fail('could not run `' + command + ' ' + args.join(' ') + '`: ' + (error.code === 'ENOENT' ? 'is it installed?' : error.message));
  }
}

// 1. Which crates does the contract build use? That is the dependency tree for the WASM target, without
//    test-only dependencies. It includes the macros and build scripts that run while compiling.
const shipped = new Set();
for (const line of run('cargo', ['tree', '--workspace', '--target', 'wasm32v1-none', '--edges', 'no-dev', '--prefix', 'none', '--format', '{p}']).split(/\r?\n/)) {
  const match = /^(\S+) v(\S+)/.exec(line.trim());
  if (match) shipped.add(match[1] + ' ' + match[2]);
}
// If cargo ever changes this output, stop here instead of quietly judging nothing.
if (![...shipped].some(crate => crate.startsWith('soroban-sdk '))) fail('soroban-sdk is missing from the WASM dependency tree; has the output of `cargo tree` changed?');

// 2. Ask cargo-audit about every crate in the lock file. A non-zero exit just means it found something.
let report;
try { report = JSON.parse(run('cargo', ['audit', '--json'], { allowFailure: true })); } catch { fail('could not read the output of cargo audit.'); }
const found = report?.vulnerabilities?.list;
if (!Array.isArray(found) || !report.lockfile) fail('cargo audit returned a report this script does not understand.');

// 3. Sort what it found.
const describe = entry => `${entry.package.name} ${entry.package.version}  ${entry.advisory.id}: ${entry.advisory.title} (${entry.advisory.url || 'https://rustsec.org/advisories/' + entry.advisory.id})`;
const isShipped = entry => shipped.has(entry.package.name + ' ' + entry.package.version);
const ours = found.filter(isShipped).map(describe);
const others = found.filter(entry => !isShipped(entry)).map(describe);
// Warnings (unmaintained, yanked and so on) never fail the check, the same as in cargo audit itself.
const notes = Object.entries(report.warnings || {}).flatMap(([kind, list]) => list.map(entry =>
  `${kind}: ${entry.package.name} ${entry.package.version}` + (entry.advisory ? `  ${entry.advisory.id}: ${entry.advisory.title}` : '') + (isShipped(entry) ? '  [in the contract build]' : '')));

console.log(`Crates in the lock file: ${report.lockfile['dependency-count']}`);
console.log(`Crates the contract build uses: ${shipped.size}`);
if (notes.length) console.log(`\nWarnings (for information):\n  ${notes.join('\n  ')}`);
if (others.length) console.log(`\nAdvisories in crates only the tests use (for information):\n  ${others.join('\n  ')}`);
if (ours.length) {
  console.error(`\nAdvisories in crates the contract build uses:\n  ${ours.join('\n  ')}`);
  process.exit(1);
}
console.log('\nNo advisories in crates the contract build uses.');
