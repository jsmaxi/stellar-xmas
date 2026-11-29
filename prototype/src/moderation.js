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
  'kurwa', 'kurwy', 'chuj', 'jebac', 'jebany', 'jebana', 'pizda', 'dziwka', 'cwel',
  // Dutch, Turkish
  'klootzak', 'godverdomme', 'godver', 'hoer', 'neuken', 'kankerlijer', 'kutwijf',
  'siktir', 'orospu', 'sikerim', 'sikeyim', 'sikik', 'yarrak', 'yarak', 'gavat', 'pezevenk', 'ibne', 'kahpe', 'aminakoyim',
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
// The three sets below are the same as in the contract (is_invisible_ink, is_hushed and is_a_flag_tag in
// contracts/arbor/src/lib.rs). Change them in both places.

// Refused outright: control characters, characters that take no room or reverse the direction of text, blank
// "letters", every space other than the plain one, and characters with no agreed meaning. They are how a rude
// word is split in two without the join showing, and how a greeting ends up looking empty.
const INVISIBLE = /[\u{0}-\u{1F}\u{7F}-\u{9F}\u{A0}\u{AD}\u{61C}\u{1680}\u{2000}-\u{200B}\u{200E}\u{200F}\u{2028}-\u{202F}\u{205F}-\u{206F}\u{115F}\u{1160}\u{17B4}\u{17B5}\u{180B}-\u{180F}\u{2800}\u{3000}\u{3164}\u{FFA0}\u{FEFF}\u{FFF0}-\u{FFFC}\u{1D173}-\u{1D17A}\u{E0000}-\u{E001F}\u{E0080}-\u{E0FFF}\u{E000}-\u{F8FF}\u{F0000}-\u{10FFFF}]/gu;
// Allowed, but they make no mark of their own: accents typed separately from their letter, and the glue and
// selectors that emoji and some scripts need. Words are read as if these were not there.
const HUSHED = /[\u{300}-\u{36F}\u{200C}\u{200D}\u{FE00}-\u{FE0F}]/gu;
const TOO_MANY_HUSHED = /[\u{300}-\u{36F}\u{200C}\u{200D}\u{FE00}-\u{FE0F}]{4,}/u;
// The invisible letters that follow a black flag to say which flag it is (Wales, Scotland, England). Welcome
// there and nowhere else.
const FLAG_OR_STRAY_TAG = /(\u{1F3F4}[\u{E0020}-\u{E007F}]+)|[\u{E0020}-\u{E007F}]/gu;
const withoutFlags = text => text.replace(FLAG_OR_STRAY_TAG, (match, flag) => flag ? '\u{1F3F4}' : match);
const STRAY_TAG = /[\u{E0020}-\u{E007F}]/u;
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
    .replace(/([\u{300}-\u{36F}\u{200C}\u{200D}\u{FE00}-\u{FE0F}]{3})[\u{300}-\u{36F}\u{200C}\u{200D}\u{FE00}-\u{FE0F}]+/gu, '$1')
    // An accent or a piece of emoji glue with nothing before it to hold on to.
    .replace(/(^| )[\u{300}-\u{36F}\u{200C}\u{200D}\u{FE00}-\u{FE0F}]+/gu, '$1')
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

// Stellar keys and addresses are exactly 56 characters from A-Z and 2-7 (69 for the long kind of address),
// standing on their own. They start in a telling way: S for a secret key, G, C or M for an address, then one
// of A to D. So "HOHOHO" twenty-eight times over is still just laughing. The contract checks the same.
const SECRET_KEY = /(?:^|[^A-Z2-7])S[A-D][A-Z2-7]{54}(?![A-Z2-7])/;
const ADDRESS = /(?:^|[^A-Z2-7])(?:[GC][A-D][A-Z2-7]{54}|M[A-D][A-Z2-7]{67})(?![A-Z2-7])/;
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
  if (SECRET_KEY.test(text)) return { kind: 'secret', message: 'That looks like a Stellar secret key. Never share one. Remove it before you go on.' };

  // Hidden characters, and a greeting with nothing in it that can be seen.
  const flagless = withoutFlags(text);
  if (flagless.search(INVISIBLE) >= 0 || STRAY_TAG.test(flagless) || TOO_MANY_HUSHED.test(text)) return { kind: 'hidden', message: UNSEEN };
  const seen = flagless.replace(HUSHED, '');
  if (UNTIDY_SPACES.test(seen)) return { kind: 'hidden', message: 'Keep it to one line, with single spaces and none at the start or end.' };
  if (!seen.trim()) return { kind: 'hidden', message: 'There is nothing to see in that greeting. Write a few words.' };

  if (EMAIL.test(text)) return { kind: 'email', message: 'Email addresses can’t go in a greeting. It is public and permanent.' };
  if (LINK.test(text) || SPELLED_LINK.test(text)) return { kind: 'link', message: 'Links and web addresses can’t go in a greeting.' };
  if (ADDRESS.test(text)) return { kind: 'address', message: 'Stellar addresses can’t go in a greeting. Yours is attached to your star already.' };
  if (hasPhone(text)) return { kind: 'phone', message: 'Phone numbers can’t go in a greeting. It is public and permanent.' };

  const folded = fold(text);
  const spoken = folded.replace(/[^\p{L}]+/gu, ' ').trim();
  if (PHRASES.some(p => (' ' + spoken + ' ').includes(' ' + p + ' '))) return { kind: 'language', message: 'That wording isn’t welcome on the tree. Please rephrase it.' };
  if (anywhere.some(bad => folded.includes(bad))) return { kind: 'language', message: 'That wording isn’t welcome on the tree. Please rephrase it.' };
  for (const word of readings(text)) {
    if (badWord(word)) return { kind: 'language', message: 'Please keep it kind: that greeting has a word that isn’t welcome on the tree.' };
  }
  return null;
}
