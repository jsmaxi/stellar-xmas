// Everything the page says to the tree's contract goes through this file: reading the stars and how bright
// each has been made, working out what charting or brightening one will cost, and sending the signed transaction. main.js loads it on demand, and only on a
// network where the tree is planted (see config.js), because the Stellar SDK it needs is large.
//
// Written against @stellar/stellar-sdk 17. That version changed how low-level values are read (properties
// where there used to be function calls), which is why the two helpers below accept either shape.
import { Account, Address, BASE_FEE, Contract, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';
import { CHAIN } from './config.js';

const PLACES = 1000;
// How many starlights the page can draw (TINTS in main.js). A star in any other colour is not drawn.
const STARLIGHTS = 6;
// The RPC server answers for at most this many entries per request.
const PER_REQUEST = 200;
// How long a prepared transaction stays valid, in seconds, and how long the page trusts its quote, in ms.
const VALID_FOR = 300, QUOTE_GOOD_FOR = 240000;

// How long to wait for one server before giving up on it and asking the next, in ms.
const PATIENCE = 15000;

// --- Servers ---
// Each network has a list of RPC servers (config.js). A question goes to the one that answered last time;
// if it doesn't answer, the others are tried in turn. A server that answers "no" has answered: only silence,
// a dropped connection or a server error sends the question on.
const servers = {}, answeredLast = {};
const serversFor = network => servers[network] || (servers[network] = CHAIN[network].rpc.map(url => new rpc.Server(url, { timeout: PATIENCE })));
async function ask(network, question) {
  const list = serversFor(network), first = answeredLast[network] || 0;
  let silence;
  for (let turn = 0; turn < list.length; turn++) {
    const at = (first + turn) % list.length;
    try {
      const answer = await question(list[at]);
      answeredLast[network] = at;
      return answer;
    } catch (err) {
      // A ChainProblem is an answer the page knows how to explain, not a server failing.
      if (err instanceof ChainProblem) throw err;
      silence = err;
    }
  }
  throw silence;
}

/**
 * A problem the page knows how to explain. `kind` is one of:
 *   'coal'        the contract refused; `code` is the contract's error number (see enum Coal in lib.rs)
 *   'no-account'  the wallet's account does not exist on this network
 *   'asleep'      part of the tree has been archived for lack of rent and must be restored first
 *   'network'     the RPC server did not answer or answered with something unexpected
 *   'failed'      the transaction was sent and the network turned it down
 */
export class ChainProblem extends Error {
  constructor(kind, message, code = null) { super(message); this.name = 'ChainProblem'; this.kind = kind; this.code = code; }
}
const networkProblem = err => err instanceof ChainProblem ? err
  : new ChainProblem('network', 'The network didn’t answer. Check your connection and try again.');
// The contract's refusals arrive inside a longer message, as "Error(Contract, #2)".
function refusal(text) {
  const found = /Error\(Contract, #(\d+)\)/.exec(String(text));
  return found ? new ChainProblem('coal', 'The tree refused: ' + found[1], Number(found[1]))
    : new ChainProblem('network', 'The network couldn’t work out this transaction. Try again in a moment.');
}

// --- Reading ---

// The storage key of something the contract keeps: one of the entries of its Shelf (see lib.rs), given as
// the entry's name followed by whatever it is filed under.
const symbol = name => nativeToScVal(name, { type: 'symbol' }), u32 = number => nativeToScVal(number, { type: 'u32' });
function shelfKey(network, ...parts) {
  const durability = xdr.ContractDataDurability.persistent;
  return xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
    contract: new Address(CHAIN[network].contract).toScAddress(),
    key: nativeToScVal(parts),
    durability: typeof durability === 'function' ? durability() : durability,
  }));
}
// Shelf::Star(place): the star on one place.
const starKey = (network, place) => shelfKey(network, symbol('Star'), u32(place));
// Shelf::Shine(place): how many wallets have brightened the star there. Absent until somebody has.
const shineKey = (network, place) => shelfKey(network, symbol('Shine'), u32(place));
// Shelf::Shone(admirer, place): there if and only if that wallet has brightened that star.
const shoneKey = (network, admirer, place) => shelfKey(network, symbol('Shone'), new Address(admirer).toScVal(), u32(place));
// A key as text, to tell which answer belongs to which question.
const written = key => typeof key.toXdr === 'function' ? key.toXdr('base64') : key.toXDR('base64');
// The value stored in a ledger entry the RPC server returned.
function stored(entry) {
  const data = entry.val;
  const inner = typeof data.contractData === 'function' ? data.contractData() : (data.contractData || data.value);
  return typeof inner.val === 'function' ? inner.val() : inner.val;
}
const text = value => typeof value === 'string' ? value : new TextDecoder().decode(value);

/**
 * Every star on the tree: [{ slot, addr, msg, tint, at, shine }], `at` in milliseconds. `shine` is how many
 * wallets have brightened the star, or null if that could not be read this time.
 * Five requests of 200 places each, then one more for every 200 stars found. A star that has been archived for lack of rent is not returned, so its
 * place looks free here; the contract still knows better and will refuse a second star there.
 */
export async function readTree(network) {
  try {
    const requests = [];
    for (let from = 0; from < PLACES; from += PER_REQUEST) {
      const keys = Array.from({ length: Math.min(PER_REQUEST, PLACES - from) }, (_, i) => starKey(network, from + i));
      requests.push(ask(network, rpcServer => rpcServer.getLedgerEntries(...keys)));
    }
    const found = [];
    for (const { entries } of await Promise.all(requests)) {
      for (const entry of entries || []) {
        const star = starFrom(entry);
        if (star) found.push(star);
      }
    }
    // The stars are worth showing even if their brightness can't be had right now.
    const shine = await readShine(network, found.map(star => star.slot)).catch(() => null);
    for (const star of found) star.shine = shine ? shine.get(star.slot) || 0 : null;
    return found;
  } catch (err) { throw networkProblem(err); }
}
// How many wallets have brightened the star on each of these places, as a Map from place to count. A place
// nobody has brightened is not in it, and neither is anything on a tree planted before brightening existed.
async function readShine(network, places) {
  const requests = [];
  for (let from = 0; from < places.length; from += PER_REQUEST) {
    const asked = new Map(places.slice(from, from + PER_REQUEST).map(place => [place, shineKey(network, place)]));
    const placeOf = new Map([...asked].map(([place, key]) => [written(key), place]));
    requests.push(ask(network, rpcServer => rpcServer.getLedgerEntries(...asked.values())).then(({ entries }) => {
      const some = [];
      for (const entry of entries || []) {
        const place = placeOf.get(written(entry.key)), count = Number(scValToNative(stored(entry)));
        if (place !== undefined && Number.isInteger(count) && count > 0) some.push([place, count]);
      }
      return some;
    }));
  }
  return new Map((await Promise.all(requests)).flat());
}

/** Whether this wallet has brightened the star on this place. */
export async function hasBrightened(network, admirer, place) {
  try {
    const { entries } = await ask(network, rpcServer => rpcServer.getLedgerEntries(shoneKey(network, admirer, place)));
    return !!(entries && entries.length);
  } catch (err) { throw networkProblem(err); }
}
// One ledger entry as the page's idea of a star, or null for anything that is not shaped like one.
function starFrom(entry) {
  const star = scValToNative(stored(entry));
  const slot = Number(star.place), tint = Number(star.glow);
  if (!Number.isInteger(slot) || slot < 0 || slot >= PLACES || !Number.isInteger(tint) || tint < 0 || tint >= STARLIGHTS) return null;
  return { slot, addr: String(star.author), msg: text(star.greeting), tint, at: Number(star.charted_at) * 1000 };
}

// A question that changes nothing can be asked in anybody's name. This is the network's "nobody": an
// address with no key behind it, which the servers accept for dry runs (checked against testnet).
const NOBODY = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';

/**
 * What this tree says about itself: when its season opens and closes, as { opens, closes } in milliseconds,
 * how many starlights it takes, as `glows`, and whether its stars can be brightened, as `brightens`. The
 * season was chosen when the contract was deployed and never changes. The rest changes only if the contract
 * is upgraded, so one answer is good for as long as the page is open.
 */
export async function readSeason(network) {
  try {
    return await ask(network, async rpcServer => {
      const wonder = (...call) => rpcServer.simulateTransaction(new TransactionBuilder(new Account(NOBODY, '0'), { fee: BASE_FEE, networkPassphrase: CHAIN[network].passphrase })
        .addOperation(new Contract(CHAIN[network].contract).call(...call)).setTimeout(VALID_FOR).build());
      const simulation = await wonder('rules');
      if (rpc.Api.isSimulationError(simulation) || !simulation.result) throw new Error('rules: ' + (simulation.error || 'no answer'));
      const rules = scValToNative(simulation.result.retval);
      const opens = Number(rules.first_call) * 1000, closes = Number(rules.last_call) * 1000;
      if (!Number.isFinite(opens) || !Number.isFinite(closes) || !(opens < closes)) throw new Error('rules: not a season');
      // How many starlights this tree takes. An older tree knows three; the page offers only what the tree does.
      const glows = Number(rules.glows);
      // A tree planted before brightening existed has no "shine" to ask about, and says so by refusing.
      const shine = await wonder('shine', u32(0));
      const brightens = !rpc.Api.isSimulationError(shine) && !!shine.result;
      return { opens, closes, glows: Number.isInteger(glows) && glows > 0 ? Math.min(glows, STARLIGHTS) : 3, brightens };
    });
  } catch (err) { throw networkProblem(err); }
}

/** The star on one place, as { slot, addr, msg, tint, at }, or null if the place is bare (or archived). */
export async function readStar(network, place) {
  try {
    const { entries } = await ask(network, rpcServer => rpcServer.getLedgerEntries(starKey(network, place)));
    return entries && entries.length ? starFrom(entries[0]) : null;
  } catch (err) { throw networkProblem(err); }
}

// --- Charting ---

// What to offer the network for taking the transaction at all, in stroops (ten million to one XLM). This is
// apart from what the contract call itself costs, and it is a ceiling: the network charges the going rate,
// not the offer. The bare minimum of 100 is not enough when the network is busy (the main network turned
// a transaction with it down on the day the tree was planted), so the offer is twice what nine in ten
// recent contract transactions paid, never under 1,000 and never over 100,000 (0.01 XLM).
const LEAST_BID = 1000, MOST_BID = 100000;
async function inclusionBid(rpcServer) {
  try {
    const busy = Number((await rpcServer.getFeeStats()).sorobanInclusionFee.p90);
    if (Number.isFinite(busy) && busy > 0) return String(Math.min(MOST_BID, Math.max(LEAST_BID, Math.ceil(busy * 2))));
  } catch (err) {
    // A server that can't say gets a comfortable offer instead of a guess at the minimum.
  }
  return String(LEAST_BID * 10);
}

/**
 * Works out what charting this star would cost, without sending anything. The contract runs all its checks
 * here, so a greeting it would refuse, a place that has just been taken or a wallet that already has a star
 * is found out now, before the wallet is asked to sign.
 *
 * Resolves with { xdr, fee, expires }: the transaction ready for signing, its total fee in XLM, and the
 * time (ms) after which it should be worked out again. Rejects with a ChainProblem.
 */
export function quote(network, { author, place, glow, greeting }) {
  return prepare(network, author, 'chart',
    new Address(author).toScVal(), u32(place), u32(glow), nativeToScVal(greeting, { type: 'string' }));
}

/**
 * The same for brightening the star on `place` in the name of `admirer`: the contract's own checks (not your
 * own star, not twice, in season) run here, and the answer has the same shape as quote's.
 */
export function quoteBrighten(network, { admirer, place }) {
  return prepare(network, admirer, 'brighten', new Address(admirer).toScVal(), u32(place));
}

// Builds a call to the contract in the name of `source`, dry-runs it and returns it ready for signing.
async function prepare(network, source, ...call) {
  try {
    // The whole exchange goes to one server: the account's details and the dry run have to agree.
    return await ask(network, async rpcServer => {
      let account;
      try { account = await rpcServer.getAccount(source); }
      catch (err) {
        // "No such account" is an answer, and every other server would give the same one.
        if (err && (err.code === 404 || /not found/i.test(String(err.message || err)))) throw new ChainProblem('no-account', 'This wallet has no account on this network yet.');
        throw err;
      }
      const draft = new TransactionBuilder(account, { fee: await inclusionBid(rpcServer), networkPassphrase: CHAIN[network].passphrase })
        .addOperation(new Contract(CHAIN[network].contract).call(...call)).setTimeout(VALID_FOR).build();
      const simulation = await rpcServer.simulateTransaction(draft);
      if (rpc.Api.isSimulationError(simulation)) throw refusal(simulation.error);
      if (rpc.Api.isSimulationRestore(simulation)) throw new ChainProblem('asleep', 'Part of the tree needs watering first.');
      const ready = rpc.assembleTransaction(draft, simulation).build();
      // The fee on the assembled transaction is the whole of it: the base fee plus what the contract call costs.
      return { xdr: ready.toXDR(), fee: Number(ready.fee) / 1e7, expires: Date.now() + QUOTE_GOOD_FOR };
    });
  } catch (err) { throw networkProblem(err); }
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Sends a signed transaction and waits until the network has settled it, for up to about a minute.
 * Resolves with { hash, count }: the transaction's hash and the number the contract answered with (the stars
 * on the tree after charting, or how bright the star is after brightening). Rejects with a ChainProblem.
 */
export async function submit(network, signedXdr) {
  let sent;
  // If the first server is silent the same transaction goes to the next. That is safe: the network takes a
  // given signed transaction once, however many servers pass it on.
  try {
    const transaction = TransactionBuilder.fromXDR(signedXdr, CHAIN[network].passphrase);
    sent = await ask(network, rpcServer => rpcServer.sendTransaction(transaction));
  } catch (err) { throw networkProblem(err); }
  if (sent.status === 'TRY_AGAIN_LATER') throw new ChainProblem('network', 'The network is busy. Nothing was sent. Try again in a moment.');
  if (sent.status === 'ERROR') throw new ChainProblem('failed', 'The network turned the transaction down before running it. Nothing was charted.');
  // PENDING, or DUPLICATE when the same transaction was already sent: either way, wait for its result.
  for (let tries = 0; tries < 40; tries++) {
    await wait(tries < 5 ? 1000 : 1500);
    let result;
    try { result = await ask(network, rpcServer => rpcServer.getTransaction(sent.hash)); } catch (err) { continue; }
    if (result.status === 'SUCCESS') {
      let count = null;
      try { count = Number(scValToNative(result.returnValue)); } catch (err) { }
      return { hash: sent.hash, count };
    }
    if (result.status === 'FAILED') throw new ChainProblem('failed', 'The network ran the transaction and turned it down. Nothing was charted.');
  }
  // It may still go through. The caller gets the transaction's hash, so that it can be looked up.
  const unsettled = new ChainProblem('network', 'The network hasn’t confirmed it yet. Look for your star in a minute before trying again.');
  unsettled.hash = sent.hash;
  throw unsettled;
}
