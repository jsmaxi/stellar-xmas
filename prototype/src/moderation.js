// Checks a greeting before it can be submitted from this page.
//
// This is a courtesy filter, not enforcement: anyone can call the contract directly and skip it. It catches the
// obvious cases (swearing, slurs, links, contact details, pasted secret keys, hidden characters) and is biased
// towards NOT flagging innocent text, because greetings arrive in many languages.
//
// The contract (contracts/arbor/src/lib.rs) runs its own, shorter version of these lists. Changing the contract
// means replacing its code on the network, which is not done lightly and stops being possible once its gardener
// seals it. So it only holds words that are safe in every language we could think of.
// This page can be updated any day, so it holds those and more. Anything marked "page only" below is not in the
// contract. Anything else you add or remove here should be added or removed there too.
//
// The word lists below are deliberately explicit. Edit them freely.

// Matched as whole words only. Kept to words that are offensive in their own language and not an ordinary word
// in another one. Left out on purpose:
//   "ass" (the donkey in the nativity), "cock", "tits", "prick" (ordinary words; "suck my" is caught as a phrase)
//   "slut", "sluts", "fart", "fick", "pute", "putte", "skank" (Scandinavian: end, at last, speed, got, pillow,
//     to put, and "skänk", a gift), "kys" (Danish for kiss), "kurve" (curve)
//   "dick", "fag", "con", "retard", "retards", "rape" (German, Danish and French words; "râpé" is grated cheese)
//   "puto" (a Filipino Christmas rice cake), "cono" (cone), "negro" (the colour black), "hora" (hour),
//     "veado" (deer), "foder" (looks like "fodder" once stretched letters are squeezed)
//   "suka" (Indonesian for "like"), "kkk" (how Brazil and Korea laugh), "amk" (a Finnish college)
//   "porn", "randi", "lund", "amina", "peder", "kike", "dyke", "gook", "nahui", "lesbo" (names of people and places)
const WORDS = [
  // English
  'fuck', 'fucks', 'fucked', 'fucker', 'fuckers', 'fuckin', 'fucking', 'fck', 'fuk', 'fuq', 'phuck', 'wtf', 'stfu', 'gtfo',
  'shit', 'shits', 'shitty', 'sht', 'bullshit', 'horseshit', 'dipshit', 'batshit', 'apeshit', 'bitch', 'bitches', 'biatch', 'cunt', 'cunts', 'twat', 'twats',
  'asshole', 'assholes', 'arsehole', 'arseholes', 'asshat', 'asswipe', 'arsewipe', 'bastard', 'bastards', 'wanker', 'wankers', 'wank', 'wanking',
  'tosser', 'tossers', 'bollocks', 'bellend', 'douchebag', 'jerkoff', 'whore', 'whores', 'slutty',
  'dickhead', 'dickheads', 'cocksucker', 'cocksuckers', 'jackass', 'dumbass', 'retarded',
  'pussy', 'pussies', 'dildo', 'jizz', 'blowjob', 'blowjobs', 'handjob', 'cumshot', 'porno',
  'rapist', 'rapists', 'pedophile', 'pedophiles', 'paedophile', 'paedophiles',
  // Slurs and hate
  'nigger', 'niggers', 'nigga', 'niggas', 'sandnigger', 'faggot', 'faggots', 'tranny', 'trannies', 'shemale', 'poofter',
  'kikes', 'chink', 'chinks', 'gooks', 'spic', 'spics', 'wetback', 'wetbacks', 'beaner', 'beaners', 'raghead', 'ragheads', 'towelhead',
  'wog', 'wogs', 'golliwog', 'darkie', 'darkies', 'jigaboo', 'gyppo', 'pikey', 'pikeys', 'libtard', 'spaz', 'mongoloid',
  'nazi', 'nazis', 'hitler',
  // Spanish, Portuguese
  'mierda', 'puta', 'putas', 'joder', 'gilipollas', 'cabron', 'pendejo', 'pendejos',
  'hijueputa', 'hijoputa', 'hijodeputa', 'maricon', 'maricones', 'chingada', 'chingado', 'chingar', 'culero', 'malparido', 'malparida', 'conchetumare',
  'caralho', 'foda', 'fodase', 'fodido', 'buceta', 'merda', 'filhodaputa', 'viado', 'cuzao', 'arrombado', 'punheta', 'xoxota', 'vadia', 'piroca',
  // French
  'merde', 'putain', 'salope', 'salaud', 'salopard', 'connard', 'connasse', 'encule', 'enculer', 'couilles', 'niquer', 'gouine', 'bougnoule', 'youpin',
  // German
  'scheisse', 'scheiss', 'arschloch', 'fotze', 'votze', 'hurensohn', 'hure', 'nutte', 'schlampe', 'wichser', 'wixer',
  'ficken', 'ficker', 'gefickt', 'schwuchtel', 'missgeburt', 'spast', 'kanake',
  // Italian
  'cazzo', 'vaffanculo', 'fanculo', 'stronzo', 'stronza', 'puttana', 'zoccola', 'mignotta', 'minchia',
  'coglione', 'coglioni', 'frocio', 'ricchione', 'bastardo', 'porcodio',
  // Polish
  'kurwa', 'kurwy', 'chuj', 'jebac', 'jebać', 'jebany', 'jebana', 'pizda', 'dziwka', 'cwel',
  // Dutch, Turkish
  'klootzak', 'godverdomme', 'godver', 'hoer', 'neuken', 'kankerlijer', 'kutwijf',
  'siktir', 'orospu', 'sikerim', 'sikeyim', 'sikik', 'yarrak', 'yarak', 'gavat', 'pezevenk', 'ibne', 'kahpe', 'aminakoyim',
  // The same word spelled properly. Its dotless ı is not an i with something taken off, so no folding finds it.
  'amınakoyım',
  // Russian, and Russian written in Latin letters
  'сука', 'суки', 'сучка', 'хуй', 'хуя', 'пизда', 'блять', 'блядь', 'бля', 'ебать', 'ебаный',
  'уёбок', 'уёбки', 'уёбище', 'долбоёб', 'дохуя', 'нихуя', 'нахуя', 'гандон', 'гондон', 'залупа', 'чмо',
  'педик', 'педики', 'хач', 'жид', 'жиды', 'хохол', 'хохлы',
  'blyat', 'blyad', 'cyka', 'pizdec', 'pidor', 'pidoras', 'mudak', 'nahuy',

  // ---- Page only from here: languages the contract does not cover. ----
  // Filipino
  'putangina', 'tangina', 'pakyu', 'punyeta', 'tarantado',
  // Indonesian, Malay
  'bangsat', 'kontol', 'memek', 'ngentot', 'jancok', 'jancuk', 'bajingan', 'lonte',
  // Hindi, Urdu (in Latin letters)
  'madarchod', 'behenchod', 'bhenchod', 'bhosdike', 'chutiya', 'chutiye', 'gaandu',
  // Arabic
  'شرموطة', 'شرموط', 'قحبة', 'كسمك', 'kosomak', 'sharmouta', 'sharmuta',
  // Swedish, Danish, Finnish
  'knulla', 'jävla', 'fisse', 'vittu', 'vitun', 'huora',
  // Czech, Slovak, Hungarian, Serbian, Croatian
  'kurva', 'kokot', 'zmrd', 'hovno', 'geci', 'fasz', 'picsa', 'bazmeg', 'jebem', 'jebiga', 'kurac',
  // Greek ("μαλάκα" is left out: without its accent it is also "μαλακά", soft)
  'μαλάκας', 'γαμώ', 'πούστης', 'πουτάνα',
];

// A word is flagged if it starts with, ends with, or contains one of these.
// The Russian roots are matched at the start of a word only, never in the middle: "хлеба" is bread, "неба" is
// sky and "застрахуй" means "insure it". "уеб" is not here at all, because it is Bulgarian for "web".
const STARTS = [
  'shit', 'bitch', 'cunt', 'chuj', 'orospu',
  'бляд', 'блят', 'ебан', 'ебал', 'ебат', 'ебл', 'заеб', 'выеб', 'наеб', 'охуе', 'хуе', 'хуи', 'нахуй', 'похуй',
  'мудак', 'мудил', 'пидор', 'пидар', 'шлюх', 'говн',
];
// Nothing here ends in "shit": Rakshit, Dikshit and Akshit are common names.
// Nothing ends in "nigger" either: "snigger" is a word.
const ENDS = ['bitch', 'fucker', 'fuckers', 'fcker', 'fckers'];
// No 'motherf' here: it would catch "mother-father".
const CONTAINS = ['fuck', 'kurw', 'jeban', 'pierdol', 'pierdal', 'пизд'];

// Innocent words that the rules above would otherwise catch.
const ALLOW = ['shiitake', 'shitake'];

// Matched anywhere in the text, ignoring punctuation and extra spaces.
const PHRASES = [
  'kill yourself', 'kill urself', 'hang yourself', 'heil hitler', 'sieg heil', 'white power',
  'suck my', 'piss off', 'blow job', 'fick dich', 'nique ta', 'porco dio', 'dio cane',
];

// Page only. Matched anywhere, even inside longer text, for languages written without spaces between words.
// "他妈的" is left out: it also simply means "his mother's".
const ANYWHERE = [
  // Chinese (simplified and traditional)
  '操你妈', '操你媽', '草泥马', '草泥馬', '傻逼', '婊子', '干你娘', '幹你娘',
  // Japanese, Korean, Thai
  '死ね', 'くたばれ', '씨발', '병신', '개새끼', 'ควย', 'เย็ด',
];

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };

// --- Characters that cannot be seen ---
// The sets below are the same as in the contract (is_invisible_ink, is_hushed, is_a_tall_hat, is_a_flag_tag and
// is_a_real_flag in contracts/arbor/src/lib.rs). Change them in both places.

// Refused outright: control characters, characters that take no room or reverse the direction of text, blank
// "letters", every space other than the plain one, and characters with no agreed meaning. They are how a rude
// word is split in two without the join showing, and how a greeting ends up looking empty.
const INVISIBLE = /[\u{0}-\u{1F}\u{7F}-\u{9F}\u{A0}\u{AD}\u{61C}\u{1680}\u{2000}-\u{200B}\u{200E}\u{200F}\u{2028}-\u{202F}\u{205F}-\u{206F}\u{115F}\u{1160}\u{17B4}\u{17B5}\u{180B}-\u{180F}\u{2800}\u{3000}\u{3164}\u{FFA0}\u{FEFF}\u{FFF0}-\u{FFFC}\u{1D173}-\u{1D17A}\u{E0000}-\u{E001F}\u{E0080}-\u{E0FFF}\u{E000}-\u{F8FF}\u{F0000}-\u{10FFFF}]/gu;
// Allowed, but they make no mark of their own: accents typed separately from their letter (the everyday ones,
// and the rarer sets that fit on any letter), and the glue and selectors that emoji and some scripts need.
// Words are read as if these were not there, and more than three of them in a row are refused.
const HUSH = String.raw`\u{300}-\u{36F}\u{483}-\u{489}\u{1AB0}-\u{1AFF}\u{1DC0}-\u{1DFF}\u{20D0}-\u{20FF}\u{FE20}-\u{FE2F}\u{200C}\u{200D}\u{FE00}-\u{FE0F}`;
const HUSHED = new RegExp('[' + HUSH + ']', 'gu'), A_HUSHED = new RegExp('^[' + HUSH + ']$', 'u');
// The marks that Hebrew, Arabic, Thai and Lao writing puts above and below its letters. They can be seen, so
// nothing is read through them, but piled up by the dozen they scribble over the lines around them. A letter
// honestly wears up to four, so a fifth in a row is refused.
const TALL = String.raw`\u{591}-\u{5BD}\u{5BF}\u{5C1}\u{5C2}\u{5C4}\u{5C5}\u{5C7}\u{610}-\u{61A}\u{64B}-\u{65F}\u{670}\u{6D6}-\u{6DC}\u{6DF}-\u{6E4}\u{6E7}\u{6E8}\u{6EA}-\u{6ED}\u{8D3}-\u{8E1}\u{8E3}-\u{8FF}\u{E31}\u{E34}-\u{E3A}\u{E47}-\u{E4E}\u{EB1}\u{EB4}-\u{EBC}\u{EC8}-\u{ECE}`;
const A_TALL = new RegExp('^[' + TALL + ']$', 'u');
// Any run of the two kinds longer than three, for cutting down to size before a greeting is shown.
const A_TOWER = new RegExp('([' + HUSH + TALL + ']{3})[' + HUSH + TALL + ']+', 'gu');
const A_LOOSE_ACCENT = new RegExp('(^| )[' + HUSH + ']+', 'gu');
// The invisible letters that follow a black flag to say which flag it is. Only the three flags that exist are
// welcome: England, Scotland and Wales. Spelled any other way, those letters could carry words nobody sees.
const A_TAG = /^[\u{E0020}-\u{E007F}]$/u;
const REAL_FLAG = String.raw`\u{1F3F4}\u{E0067}\u{E0062}(?:\u{E0065}\u{E006E}\u{E0067}|\u{E0073}\u{E0063}\u{E0074}|\u{E0077}\u{E006C}\u{E0073})\u{E007F}`;
const FLAG_OR_STRAY_TAG = new RegExp('(' + REAL_FLAG + ')|[\\u{E0020}-\\u{E007F}]', 'gu');
const withoutFlags = text => text.replace(FLAG_OR_STRAY_TAG, (match, flag) => flag ? '\u{1F3F4}' : match);
const STRAY_TAG = /[\u{E0020}-\u{E007F}]/u;
// Counts stacked marks the way the contract does: hushed ones and tall ones share one count, which starts
// again at anything else. (The invisible letters of a flag neither add to it nor reset it.)
function tooTall(text) {
  let stacked = 0;
  for (const letter of text) {
    if (A_TAG.test(letter)) continue;
    if (A_HUSHED.test(letter)) { if (++stacked > 3) return true; }
    else if (A_TALL.test(letter)) { if (++stacked > 4) return true; }
    else stacked = 0;
  }
  return false;
}
const UNTIDY_SPACES = /^ | $| {2}/;

/**
 * A greeting as it is stored: line breaks, tabs and every kind of space become single plain spaces, with none
 * at either end. The compose box runs what is typed through this before anything else looks at it.
 */
export const normalize = text => String(text).replace(/\s+/g, ' ').trim();

/**
 * A greeting written by somebody else, made safe to show. Greetings charted through this page have already
 * passed check(), but anyone can talk to the contract directly, and older or stricter rules may differ. So
 * before a greeting is displayed, whatever cannot be seen is dropped and towers of accents are cut short.
 */
export function clean(text) {
  return String(text)
    .replace(FLAG_OR_STRAY_TAG, (match, flag) => flag || '')
    .replace(INVISIBLE, ' ')
    .replace(A_TOWER, '$1')
    // An accent or a piece of emoji glue with nothing before it to hold on to.
    .replace(A_LOOSE_ACCENT, '$1')
    .replace(/ +/g, ' ')
    .trim();
}

// Lower-case, strip accents (so "cabrón" and "enculé" match), fold look-alike full-width letters, and drop
// the characters that make no mark of their own.
const fold = text => text.toLowerCase().normalize('NFKD').replace(HUSHED, '').replace(/[\u{E0020}-\u{E007F}]/gu, '').replace(/ß/g, 'ss');
// Collapse stretched letters: "fuuuck" and "fuck" both become "fuck".
const squash = word => word.replace(/(.)\1+/gu, '$1');

const prep = list => list.map(fold).map(w => ({ word: w, squashed: squash(w) }));
const words = prep(WORDS), starts = prep(STARTS), ends = prep(ENDS), contains = prep(CONTAINS);
const allow = new Set(ALLOW.map(fold));
const anywhere = ANYWHERE.map(fold);

// --- Reading a greeting the way the contract does ---
// The contract turns a greeting into plain words in its own way (read_plainly, is_wordy and has_naughty_words
// in lib.rs), and that way is copied here step for step. The page's own readings further down are fussier, but
// they are not the same, and "nearly the same" would let through a greeting that the contract then refuses at
// the wallet. With the contract's reading among the page's, whatever word it finds, the page finds too.
// If the contract's reading changes, change this with it.
const PLAINLY = new Map();
for (const [plain, fancy] of [['o', '0òóôõöø'], ['i', '1ìíîï'], ['e', '3èéêë'], ['a', '4@àáâãäå'], ['s', '5$'], ['t', '7'],
  ['c', 'ç'], ['n', 'ñ'], ['u', 'ùúûü'], ['y', 'ýÿ'], ['и', 'й'], ['е', 'ё']]) for (const letter of fancy) PLAINLY.set(letter, plain);
// One letter as the contract reads it: lower case, the western accents off, and digits as cheeky spellers
// mean them. Other accents stay on (see the note on the contract's list for why).
function readPlainly(letter) {
  const code = letter.codePointAt(0), within = (from, to) => code >= from && code <= to;
  let lower = letter;
  // A to Z, À to Þ and the Russian capitals sit 32 places before their small letters.
  if (within(0x41, 0x5A) || within(0xC0, 0xD6) || within(0xD8, 0xDE) || within(0x410, 0x42F)) lower = String.fromCodePoint(code + 32);
  else if (code === 0x401) lower = '\u{451}';   // Ё
  else if (code === 0x130) lower = 'i';         // the Turkish capital İ
  else if (code === 0x178) lower = '\u{FF}';    // Ÿ
  // From Ā to ž capitals and small letters take turns: the small one is the next character along.
  else if ((within(0x100, 0x137) || within(0x14A, 0x177)) && code % 2 === 0) lower = String.fromCodePoint(code + 1);
  else if ((within(0x139, 0x148) || within(0x179, 0x17E)) && code % 2 === 1) lower = String.fromCodePoint(code + 1);
  return PLAINLY.get(lower) || lower;
}
// Part of a word for the contract: a Latin or Cyrillic letter. Everything else ends the word.
const A_WORDY = /^[a-z\u{C0}-\u{D6}\u{D8}-\u{F6}\u{F8}-\u{2AF}\u{400}-\u{52F}\u{1E00}-\u{1EFF}]$/u;
// The greeting as the contract's plain words, with one space between them.
function asTheContractReads(text) {
  const letters = [...text].filter(letter => !A_HUSHED.test(letter) && !A_TAG.test(letter));
  let plain = '';
  letters.forEach((letter, at) => {
    const next = letters[at + 1];
    const midWord = plain !== '' && !plain.endsWith(' ') && next !== undefined && A_WORDY.test(readPlainly(next));
    // Dots, dashes and stars wedged inside a word are a disguise, and so is "!" standing in for an i.
    if (midWord && '.-_*'.includes(letter)) return;
    const read = midWord && letter === '!' ? 'i' : readPlainly(letter);
    if (read === 'ß') plain += 'ss';
    else if (A_WORDY.test(read)) plain += read;
    else if (plain !== '' && !plain.endsWith(' ')) plain += ' ';
  });
  return plain.trim();
}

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
  // And the words exactly as the contract will read them.
  for (const word of asTheContractReads(text).split(' ')) if (word) found.add(fold(word));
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

// Stellar keys and addresses are exactly 56 characters from A-Z and 2-7 (69 for the long kind of address),
// standing on their own. They start in a telling way: S for a secret key, G, C or M for an address, then one
// of A to D. So "HOHOHO" twenty-eight times over is still just laughing.
//
// A secret key is also looked for inside a longer run of such characters, in case it was pasted hard up
// against something else. In there the right start is not enough ("MERRYCHRISTMASAND..." has one), so the 56
// characters must also add up the way a real key's do. The contract checks exactly the same (key_or_address
// and is_a_real_secret in lib.rs).
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
// Whether 56 characters unpack to a real key: 35 bytes, of which the last two are sums (CRC16-XModem) of the rest.
function isRealSecret(key) {
  if (key.length !== 56) return false;
  const bytes = [];
  let bits = 0, waiting = 0;
  for (const letter of key) {
    const five = BASE32.indexOf(letter);
    if (five < 0) return false;
    bits = ((bits << 5) | five) & 0xFFFFF; waiting += 5;
    if (waiting >= 8) { waiting -= 8; bytes.push((bits >> waiting) & 0xFF); }
  }
  let sums = 0;
  for (const byte of bytes.slice(0, 33)) {
    sums ^= byte << 8;
    for (let i = 0; i < 8; i++) sums = (sums & 0x8000 ? (sums << 1) ^ 0x1021 : sums << 1) & 0xFFFF;
  }
  return sums === (bytes[33] | (bytes[34] << 8));
}
// 'secret' if the text holds a secret key, 'address' if it holds an address, otherwise null.
function keyOrAddress(text) {
  let found = null;
  for (const run of text.match(/[A-Z2-7]+/g) || []) {
    const telling = /^.[A-D]/.test(run);
    if (telling && run.length === 56 && run[0] === 'S') return 'secret';
    if (telling && ((run.length === 56 && (run[0] === 'G' || run[0] === 'C')) || (run.length === 69 && run[0] === 'M'))) found = 'address';
    else if (run.length > 56) {
      for (let at = 0; at + 56 <= run.length; at++) {
        if (run[at] === 'S' && 'ABCD'.includes(run[at + 1]) && isRealSecret(run.slice(at, at + 56))) return 'secret';
      }
    }
  }
  return found;
}
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/;
// The endings after "exchange" are the ones spammers register most. The contract knows the same list.
const ENDINGS = 'com|net|org|io|xyz|gg|ly|cc|ru|cn|uk|app|dev|info|finance|exchange|top|shop|online|site|store|click|icu|cyou|sbs|cfd|vip|bond|buzz';
const LINK = new RegExp('https?:\\/\\/|www\\.|\\bt\\.me\\/|\\b[a-z0-9-]{2,}\\.(?:' + ENDINGS + ')\\b', 'i');
// Page only. A web address with the dot spelled out: "stars dot com", "stars(dot)com", "stars[.]com".
const SPELLED_LINK = new RegExp('\\b[a-z0-9-]{2,}\\s*(?:\\(dot\\)|\\[dot\\]|\\[\\.\\]|\\(\\.\\)|\\sdot\\s)\\s*(?:' + ENDINGS + ')\\b', 'i');
// Page only. 9 to 15 digits in a row, allowing single spaces or dashes between them.
const DIGIT_RUN = /(?<!\d)\+?\d(?:[ -]?\d){8,14}(?!\d)/g;
// A New Year countdown ("10 9 8 7 6 5 4 3 2 1") is not a phone number: a phone number has a group of 3 or more.
// Neither is a list of years ("2026 2027 2028").
const hasPhone = text => (text.match(DIGIT_RUN) || []).some(run => {
  const groups = run.split(/[ -]/).map(group => group.replace(/\D/g, ''));
  return groups.some(group => group.length >= 3) && !groups.every(group => /^(?:19|20)\d\d$/.test(group));
});

const UNSEEN = 'That contains characters that can’t be seen. Type the greeting again without pasting.';

/**
 * Returns null when the greeting is fine, or { kind, message } describing the first problem found.
 * kind is one of: 'secret', 'hidden', 'email', 'link', 'address', 'phone', 'language'.
 *
 * Pass it the greeting as it will be stored, that is, after normalize(). Given raw text it is as strict as the
 * contract: a line break, a tab or a space at either end is refused, not quietly fixed.
 */
export function check(text) {
  const keyish = keyOrAddress(text);
  if (keyish === 'secret') return { kind: 'secret', message: 'That looks like a Stellar secret key. Never share one. Remove it before you go on.' };

  // Hidden characters, and a greeting with nothing in it that can be seen.
  const flagless = withoutFlags(text);
  if (flagless.search(INVISIBLE) >= 0 || STRAY_TAG.test(flagless)) return { kind: 'hidden', message: UNSEEN };
  if (tooTall(text)) return { kind: 'hidden', message: 'That has too many accents or marks piled on one letter. Remove some of them.' };
  const seen = flagless.replace(HUSHED, '');
  if (UNTIDY_SPACES.test(seen)) return { kind: 'hidden', message: 'Keep it to one line, with single spaces and none at the start or end.' };
  if (!seen.trim()) return { kind: 'hidden', message: 'There is nothing to see in that greeting. Write a few words.' };

  if (EMAIL.test(text)) return { kind: 'email', message: 'Email addresses can’t go in a greeting. It is public and permanent.' };
  if (LINK.test(text) || SPELLED_LINK.test(text)) return { kind: 'link', message: 'Links and web addresses can’t go in a greeting.' };
  if (keyish === 'address') return { kind: 'address', message: 'Stellar addresses can’t go in a greeting. Yours is attached to your star already.' };
  if (hasPhone(text)) return { kind: 'phone', message: 'Phone numbers can’t go in a greeting. It is public and permanent.' };

  const folded = fold(text);
  const spoken = folded.replace(/[^\p{L}]+/gu, ' ').trim();
  const asRead = ' ' + asTheContractReads(text) + ' ';
  if (PHRASES.some(p => (' ' + spoken + ' ').includes(' ' + p + ' ') || asRead.includes(' ' + p + ' '))) return { kind: 'language', message: 'That wording isn’t welcome on the tree. Please rephrase it.' };
  if (anywhere.some(bad => folded.includes(bad))) return { kind: 'language', message: 'That wording isn’t welcome on the tree. Please rephrase it.' };
  for (const word of readings(text)) {
    if (badWord(word)) return { kind: 'language', message: 'Please keep it kind: that greeting has a word that isn’t welcome on the tree.' };
  }
  return null;
}
