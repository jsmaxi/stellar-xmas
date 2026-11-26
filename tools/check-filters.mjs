// Checks that the page's greeting filter (prototype/src/moderation.js) refuses everything the contract's
// filter (contracts/arbor/src/lib.rs) refuses, and that neither turns away the greetings both should accept.
//
// Why it matters: the page is what people see. If the contract refused something the page had let through,
// a visitor would write a greeting, get as far as their wallet, and only then be told no.
//
// It does two things:
//   1. Reads the book of test greetings (contracts/arbor/src/greetings.txt), which the contract's own tests
//      read too, and checks the page's verdict on every line.
//   2. Reads the word lists straight out of the contract's source and checks that the page refuses every
//      entry, in the disguises the contract sees through (capitals, stretched letters, punctuation).
//
// Usage: node tools/check-filters.mjs        (reads files only; installs nothing, needs no network)
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { check, normalize, clean } = await import(pathToFileURL(join(root, 'prototype/src/moderation.js')).href);
const contract = readFileSync(join(root, 'contracts/arbor/src/lib.rs'), 'utf8');
const book = readFileSync(join(root, 'contracts/arbor/src/greetings.txt'), 'utf8');

const problems = [];
let checked = 0;
const show = text => JSON.stringify(text);
const refused = text => check(text) !== null;
function mustRefuse(text, why) { checked++; if (!refused(text)) problems.push(`the page accepts ${show(text)}, but ${why}`); }
function mustAccept(text, why) { checked++; const issue = check(text); if (issue) problems.push(`the page refuses ${show(text)} as "${issue.kind}", but ${why}`); }

// --- 1. The book ---
const spellOut = written => written.replace(/\\u\{([0-9A-Fa-f]+)\}/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
const COAL = ['TooQuiet', 'Scribble', 'Naughty', 'NoAdverts', 'KeepYourSecrets'];
const bytes = text => new TextEncoder().encode(text).length;
let pages = 0;
for (const line of book.split(/\r?\n/)) {
  if (!line.trim() || line.startsWith('#')) continue;
  const bar = line.indexOf(' | ');
  if (bar < 0) { problems.push('a line in the book has no verdict: ' + line); continue; }
  const verdict = line.slice(0, bar), text = spellOut(line.slice(bar + 3));
  pages++;
  if (verdict === 'fine') mustAccept(text, 'the book marks it fine');
  else if (verdict === 'page') mustRefuse(text, 'the book says the page should refuse it');
  else if (verdict === 'TooQuiet') {
    // Length is checked by the compose box itself (main.js), not by check().
    checked++;
    if (bytes(text) >= 3) problems.push(`the book marks ${show(text)} TooQuiet, but it is 3 bytes or more`);
  } else if (COAL.includes(verdict)) mustRefuse(text, `the contract refuses it (${verdict})`);
  else problems.push(`the book has a verdict nobody knows: ${verdict}`);

  // Whatever the page would store after tidying must never be something the page itself then refuses for
  // hidden characters, and showing a greeting must never bring a refused character back.
  if (verdict === 'fine' && normalize(text) !== text) problems.push(`a fine greeting is changed by normalize(): ${show(text)}`);
  const shown = clean(text);
  if (shown && check(shown)?.kind === 'hidden') problems.push(`clean() leaves hidden characters in ${show(text)}`);
}

// --- 2. The contract's own lists ---
function list(name) {
  const found = new RegExp('const ' + name + ': [^=]+= &\\[([\\s\\S]*?)\\n\\];').exec(contract);
  if (!found) { problems.push(`could not find ${name} in the contract`); return []; }
  // Drop comments, then take every quoted string.
  return [...found[1].replace(/\/\/.*$/gm, '').matchAll(/"([^"\\]*)"/g)].map(match => match[1]);
}
const one = name => {
  const found = new RegExp('const ' + name + ': [^=]+= &\\[([^\\]]*)\\];').exec(contract);
  if (!found) { problems.push(`could not find ${name} in the contract`); return []; }
  return [...found[1].matchAll(/"([^"\\]*)"/g)].map(match => match[1]);
};
const naughty = list('NAUGHTY'), starts = list('NAUGHTY_STARTS'), pairsFlat = list('NAUGHTY_PAIRS'), endings = list('SHOP_SIGNS');
const ends = one('NAUGHTY_ENDS'), middles = one('NAUGHTY_MIDDLES'), fine = one('ACTUALLY_FINE'), bait = one('LINK_BAIT');
for (const [name, entries, least] of [['NAUGHTY', naughty, 200], ['NAUGHTY_STARTS', starts, 20], ['NAUGHTY_ENDS', ends, 3], ['NAUGHTY_MIDDLES', middles, 4], ['NAUGHTY_PAIRS', pairsFlat, 20], ['SHOP_SIGNS', endings, 25], ['LINK_BAIT', bait, 4], ['ACTUALLY_FINE', fine, 2]]) {
  if (entries.length < least) problems.push(`only ${entries.length} entries read from ${name}; has the contract's layout changed?`);
}

const cyrillic = word => /[\u0400-\u04FF]/.test(word);
const pad = word => cyrillic(word) ? 'ъ' : 'q';
// Hold down the first letter that is not already doubled: "fuck" -> "fuuuck".
const stretch = word => { const letters = [...word]; const at = letters.findIndex((l, i) => l !== letters[i - 1] && l !== letters[i + 1]); return at < 0 ? word : [...letters.slice(0, at + 1), letters[at], letters[at], ...letters.slice(at + 1)].join(''); };
for (const word of naughty) {
  const why = `"${word}" is on the contract's list`;
  mustRefuse(word, why);
  mustRefuse(word.toUpperCase(), why);
  mustRefuse('Merry ' + word + ', everyone!', why);
  mustRefuse(stretch(word), why + ' (stretched)');
}
for (const start of starts) { const why = `words starting "${start}" are on the contract's list`; mustRefuse(start + pad(start), why); mustRefuse(start.toUpperCase() + pad(start), why); }
for (const end of ends) mustRefuse(pad(end) + end, `words ending "${end}" are on the contract's list`);
for (const middle of middles) mustRefuse(pad(middle) + middle + pad(middle), `words containing "${middle}" are on the contract's list`);
for (let i = 0; i + 1 < pairsFlat.length; i += 2) {
  const why = `"${pairsFlat[i]} ${pairsFlat[i + 1]}" is on the contract's list`;
  mustRefuse(pairsFlat[i] + ' ' + pairsFlat[i + 1], why);
  mustRefuse('Oh, ' + pairsFlat[i].toUpperCase() + ', ' + pairsFlat[i + 1] + '!', why);
}
for (const ending of endings) mustRefuse('visit stars.' + ending, `the contract treats ".${ending}" as a web address`);
for (const hook of bait) mustRefuse('see ' + hook + 'example', `the contract treats "${hook}" as a link`);
for (const word of fine) mustAccept(word + ' for everyone', `the contract's list of exceptions has "${word}"`);

console.log(`Greetings in the book: ${pages}`);
console.log(`Entries read from the contract: ${naughty.length} words, ${starts.length} starts, ${ends.length} ends, ${middles.length} middles, ${pairsFlat.length / 2} pairs, ${endings.length} web endings`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s) in ${checked} checks:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`\nAll ${checked} checks agree: the page refuses everything the contract refuses.`);
