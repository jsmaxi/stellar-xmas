// Checks a greeting before it can be submitted from this page.
//
// This is a courtesy filter, not enforcement: anyone can call the contract directly and skip it. It catches the
// obvious cases (swearing, slurs, links, contact details, pasted secret keys, hidden characters) and is biased
// towards NOT flagging innocent text, because greetings arrive in many languages.
//
// The word lists below are deliberately explicit. Edit them freely.

// Matched as whole words only. Kept to words that are offensive in their own language and not an ordinary word
// in another one. Left out on purpose: "slut", "fart", "dick", "fag" (Scandinavian and German words), "con" and
// "retard" (French, Spanish), "kys" (Danish for kiss), "puto" (a Filipino Christmas rice cake), "cono" (cone).
const WORDS = [
  // English
  'fuck', 'fucks', 'fucked', 'fucker', 'fuckers', 'fuckin', 'fucking', 'fck', 'fuk', 'fuq', 'phuck', 'wtf', 'stfu',
  'shit', 'shits', 'shitty', 'sht', 'bullshit', 'horseshit', 'dipshit', 'batshit', 'apeshit', 'bitch', 'bitches', 'biatch', 'cunt', 'cunts', 'twat', 'twats',
  'asshole', 'assholes', 'arsehole', 'arseholes', 'bastard', 'bastards', 'wanker', 'wankers', 'whore', 'whores',
  'dickhead', 'dickheads', 'cocksucker', 'cocksuckers', 'jackass', 'dumbass', 'retarded',
  // Slurs
  'nigger', 'niggers', 'nigga', 'niggas', 'faggot', 'faggots', 'tranny', 'trannies',
  // Spanish, Portuguese
  'mierda', 'puta', 'putas', 'joder', 'gilipollas', 'cabron', 'pendejo', 'pendejos',
  'caralho', 'foda', 'fodase', 'buceta', 'merda',
  // French
  'merde', 'putain', 'salope', 'connard', 'connasse', 'encule',
  // German
  'scheisse', 'scheiss', 'arschloch', 'fotze', 'hurensohn', 'wichser',
  // Italian
  'cazzo', 'vaffanculo', 'stronzo', 'stronza', 'puttana',
  // Polish
  'kurwa', 'kurwy', 'chuj', 'jebac', 'jebany', 'jebana',
  // Dutch, Turkish
  'klootzak', 'godverdomme', 'siktir', 'orospu',
  // Russian
  'сука', 'суки', 'сучка', 'хуй', 'хуя', 'пизда', 'блять', 'блядь', 'ебать', 'ебаный',
];

// A word is flagged if it starts with, ends with, or contains one of these.
const STARTS = ['shit', 'bitch', 'cunt', 'kurw', 'бляд', 'блят', 'ебан', 'хуе', 'хуи'];
// Nothing here ends in "shit": Rakshit, Dikshit and Akshit are common names.
const ENDS = ['bitch', 'fucker', 'fuckers'];
const CONTAINS = ['fuck', 'motherf', 'pierdol', 'pierdal', 'пизд'];

// Innocent words that the rules above would otherwise catch.
const ALLOW = ['shiitake', 'shitake'];

// Matched anywhere in the text, ignoring punctuation and extra spaces.
const PHRASES = ['kill yourself', 'heil hitler', 'sieg heil', 'white power'];

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };

// Lower-case, strip accents (so "cabrón" and "enculé" match), and fold look-alike full-width letters.
const fold = text => text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
// Collapse stretched letters: "fuuuck" and "fuck" both become "fuck".
const squash = word => word.replace(/(.)\1+/gu, '$1');

const prep = list => list.map(fold).map(w => ({ word: w, squashed: squash(w) }));
const words = prep(WORDS), starts = prep(STARTS), ends = prep(ENDS), contains = prep(CONTAINS);
const allow = new Set(ALLOW.map(fold));

// Every way a chunk of the text might be read as a word.
function readings(text) {
  const folded = fold(text), found = new Set();
  for (const chunk of folded.split(/\s+/)) {
    if (!chunk) continue;
    // Plain runs of letters.
    for (const run of chunk.split(/[^\p{L}]+/u)) if (run) found.add(run);
    // The same chunk with digits and symbols read as letters ("sh1t", "$hit") and separators dropped ("f.u.c.k").
    const inner = chunk.replace(/^[^\p{L}\p{N}@$]+|[^\p{L}\p{N}@$]+$/gu, '');
    const decoded = inner.replace(/[013457@$!]/g, c => LEET[c]).replace(/[^\p{L}]/gu, '');
    if (decoded) found.add(decoded);
  }
  // Letters spelled out with gaps: "f u c k".
  for (const m of folded.matchAll(/(?:^|[^\p{L}])((?:\p{L}[\s.\-_*]+){2,}\p{L})(?![\p{L}])/gu)) found.add(m[1].replace(/[^\p{L}]/gu, ''));
  return found;
}

function badWord(word) {
  if (allow.has(word)) return false;
  const squashed = squash(word);
  // Whole word, allowing stretched letters but never a shorter word ("as" is not "ass").
  if (words.some(w => word === w.word || (squashed === w.squashed && word.length >= w.word.length))) return true;
  if (allow.has(squashed)) return false;
  return starts.some(s => squashed.startsWith(s.squashed))
    || ends.some(s => squashed.endsWith(s.squashed))
    || contains.some(s => squashed.includes(s.squashed));
}

const SECRET_KEY = /(?:^|[^A-Z2-7])S[A-Z2-7]{55}(?![A-Z2-7])/;
// Control characters (other than tab and line breaks) and the characters that reverse text direction.
const HIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F‪-‮⁦-⁩]/;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/;
const LINK = /https?:\/\/|www\.|\bt\.me\/|\b[a-z0-9-]{2,}\.(?:com|net|org|io|xyz|gg|ly|cc|ru|cn|uk|app|dev|info|finance|exchange)\b/i;

/**
 * Returns null when the greeting is fine, or { kind, message } describing the first problem found.
 * kind is one of: 'secret', 'hidden', 'email', 'link', 'language'.
 */
export function check(text) {
  if (SECRET_KEY.test(text)) return { kind: 'secret', message: 'That looks like a Stellar secret key. Never share one. Remove it before you go on.' };
  if (HIDDEN.test(text)) return { kind: 'hidden', message: 'That contains hidden characters. Type the greeting again without pasting.' };
  if (EMAIL.test(text)) return { kind: 'email', message: 'Email addresses can’t go in a greeting. It is public and permanent.' };
  if (LINK.test(text)) return { kind: 'link', message: 'Links and web addresses can’t go in a greeting.' };

  const spoken = fold(text).replace(/[^\p{L}]+/gu, ' ').trim();
  if (PHRASES.some(p => (' ' + spoken + ' ').includes(' ' + p + ' '))) return { kind: 'language', message: 'That wording isn’t welcome on the tree. Please rephrase it.' };
  for (const word of readings(text)) {
    if (badWord(word)) return { kind: 'language', message: 'Please keep it kind: that greeting has a word that isn’t welcome on the tree.' };
  }
  return null;
}
