// Where each network's tree is planted, and the outside services the site talks to.
//
// A network with no contract address is a rehearsal: the page shows sample stars there and charting sends
// nothing. To go live on a network, deploy the contract (see AGENTS.md) and give the page its address in one
// of two ways:
//
//   1. Write it into PLANTED below and commit, or
//   2. Set an environment variable where the site is built, which wins over this file. On Vercel that is
//      Project Settings > Environment Variables; locally, a file called .env.local next to package.json.
//
//        VITE_ARBOR_TESTNET, VITE_ARBOR_MAINNET   the contract's address (starts with C) on each network
//        VITE_RPC_TESTNET,   VITE_RPC_MAINNET     Soroban RPC servers, best first, separated by commas
//        VITE_WALLETCONNECT_ID                    a WalletConnect project ID (see below)
//
// If the tree is ever replanted (a new contract), changing the address here is all the page needs.

// testnet: planted on 29 November 2026 by the "xmas" identity (GCOV5FCZ…TMFP), open from that day until the
// end of 6 January 2027. This tree takes six starlights, can be brightened, and can be upgraded by its gardener.
// (Two earlier testnet trees are left behind: CAG5MWVD…MCYP, with three starlights, no brightening and no
// upgrades, and CCFMHSUU…TWAS, which opened only on 1 December.)
//
// mainnet: planted on 1 December 2026 by the "arbor-main" identity (GDWN7CUQ…UHTB), with the same code as the
// testnet tree. Open from 1 December 2026 until the end of 6 January 2027 (UTC).
const PLANTED = {
  testnet: 'CAIGLAKGLRWLA562XEMXJXN23CWEJYD4XXKTDHNEUB4H4K5U4QESBWBU',
  mainnet: 'CCSTXN2S76TSLQ5KZ3HBZCB3HFBH2AN4EWAMFUKAHTOCXIIQPR5PC4V7',
};

// The Soroban RPC servers the page reads from and sends through. They are tried in order: if the first
// doesn't answer, the next one is asked. All of them are public servers that need no key.
// If you change this list, change connect-src in vercel.json to match.
// They come from the Stellar developer docs' list of publicly accessible RPC servers.
const RPC = {
  testnet: ['https://soroban-testnet.stellar.org', 'https://soroban-rpc.testnet.stellar.gateway.fm'],
  mainnet: ['https://mainnet.sorobanrpc.com', 'https://soroban-rpc.mainnet.stellar.gateway.fm', 'https://rpc.lightsail.network'],
};

// WalletConnect lets phone wallets connect, which the browser-extension wallets can't. It needs a project
// ID, which is free: sign up at https://dashboard.reown.com, create a project, add this site's address to
// its allowed domains, and paste the 32-character ID here (or set VITE_WALLETCONNECT_ID). While this is still
// the placeholder, WalletConnect is simply not offered.
const WALLETCONNECT_PROJECT_ID = 'YOUR_WALLETCONNECT_PROJECT_ID';

// Vite fills import.meta.env in when it builds the site. The share-preview function runs on the server
// instead, where the same settings arrive as ordinary environment variables. Opened without Vite
// (node serve.mjs) there are neither.
const env = import.meta.env || (typeof process !== 'undefined' && process.env) || {};
// Anything that is not shaped like a contract address counts as "not planted", so a typo can't half-work.
const contract = value => /^C[A-Z2-7]{55}$/.test(value || '') ? value : '';
const servers = (value, fallback) => {
  const listed = String(value || '').split(',').map(url => url.trim()).filter(url => /^https:\/\//.test(url));
  return listed.length ? listed : fallback;
};
const projectId = value => /^[0-9a-f]{32}$/.test(value || '') ? value : '';

export const CHAIN = {
  testnet: {
    contract: contract(env.VITE_ARBOR_TESTNET || PLANTED.testnet),
    rpc: servers(env.VITE_RPC_TESTNET, RPC.testnet),
    passphrase: 'Test SDF Network ; September 2015',
  },
  mainnet: {
    contract: contract(env.VITE_ARBOR_MAINNET || PLANTED.mainnet),
    rpc: servers(env.VITE_RPC_MAINNET, RPC.mainnet),
    passphrase: 'Public Global Stellar Network ; September 2015',
  },
};

/** True when the tree on this network is a real contract, false when it is a rehearsal with sample stars. */
export const planted = network => CHAIN[network].contract !== '';

/** The WalletConnect project ID, or '' while none has been set. */
const givenId = String(env.VITE_WALLETCONNECT_ID || WALLETCONNECT_PROJECT_ID || '').trim();
export const WALLETCONNECT_ID = projectId(givenId);
// An ID that was set but isn't shaped like one would otherwise switch WalletConnect off without a word.
if (!WALLETCONNECT_ID && givenId && givenId !== 'YOUR_WALLETCONNECT_PROJECT_ID' && typeof console !== 'undefined') {
  console.warn('Arbor Stellaris: the WalletConnect project ID should be 32 characters of 0-9 and a-f. The one that was set is not, so WalletConnect is switched off.');
}
