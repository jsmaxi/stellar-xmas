// Wallet connection through Creit Tech's Stellar Wallets Kit (JSR package, v2 API).
// main.js loads this file on demand, so the tree appears before any wallet code is fetched.
// Only the kit's connection logic is used here. The picker people see is ours (picker.js), not the kit's popup.
import { StellarWalletsKit } from '@creit-tech/stellar-wallets-kit/sdk';
import { KitEventType, Networks } from '@creit-tech/stellar-wallets-kit/types';
import { activeAddress } from '@creit-tech/stellar-wallets-kit/state';
import { AlbedoModule } from '@creit-tech/stellar-wallets-kit/modules/albedo';
import { VarialModule } from '@creit-tech/stellar-wallets-kit/modules/freighter';
import { HanaModule } from '@creit-tech/stellar-wallets-kit/modules/hana';
import { LobstrModule } from '@creit-tech/stellar-wallets-kit/modules/lobstr';
import { RabetModule } from '@creit-tech/stellar-wallets-kit/modules/rabet';
import { xBullModule } from '@creit-tech/stellar-wallets-kit/modules/xbull';
import { WALLETCONNECT_ID } from './config.js';

// Varial is Freighter's new name. Order here is the order shown in the picker.
const wallets = () => [
  new VarialModule(),
  new xBullModule(),
  new LobstrModule(),
  new AlbedoModule(),
  new RabetModule(),
  new HanaModule(),
];

// The page's network names mapped to the kit's. main.js calls setNetwork() on load and on every switch.
const KIT_NETWORKS = { testnet: Networks.TESTNET, mainnet: Networks.PUBLIC };
let network = Networks.TESTNET;

// --- WalletConnect ---
// The wallets above are browser extensions, which phones don't have. WalletConnect reaches wallet apps on a
// phone instead: it shows a QR code on a computer and a list of installed wallet apps on a phone. It is
// offered only when a project ID has been set (config.js), and its code, which is large, is fetched only then.
//
// A WalletConnect session is agreed for one network. So this module is built for the network the page is on
// when the wallet code starts, and remembers which that was: see setNetwork().
const WALLET_CONNECT = 'wallet_connect';
let walletConnectNetwork = null;
async function walletConnect() {
  if (!WALLETCONNECT_ID) return null;
  try {
    const { WalletConnectModule, WalletConnectTargetChain } = await import('@creit-tech/stellar-wallets-kit/modules/wallet-connect');
    const metadata = {
      name: 'Arbor Stellaris',
      description: 'A community Christmas tree on the Stellar network, charted by its greetings.',
      url: location.origin,
      icons: [location.origin + '/apple-touch-icon.png'],
    };
    const built = new WalletConnectModule({
      projectId: WALLETCONNECT_ID,
      metadata,
      allowedChains: [network === Networks.PUBLIC ? WalletConnectTargetChain.PUBLIC : WalletConnectTargetChain.TESTNET],
      // The same details again for the window WalletConnect itself shows.
      appKitOptions: { metadata },
    });
    walletConnectNetwork = network;
    return built;
  } catch (err) {
    // Without it the extension wallets still work. Say why in the console, so a missing WalletConnect
    // entry in the picker can be explained.
    console.warn('Arbor Stellaris: WalletConnect could not start, so only browser wallets are offered.', err);
    return null;
  }
}

// --- Trezor: not here, on purpose ---
// The kit has a Trezor module too, but it can't sign what this site sends. Charting a star is a smart
// contract call, and the kit's Trezor code (version 2.8.0) leaves the contract part of the transaction out
// when it hands it to the device. A visitor could connect a Trezor and would then fail at the last step,
// every time. It also opens a connection to a local program as soon as it is created. Until the kit handles
// contract calls for Trezor, offering it would only waste people's time. (Trezor owners can still take part
// through a browser wallet that supports their device.)

// --- Ledger ---
// A Ledger is a hardware wallet: the keys stay on the device, which is plugged in by USB. A web page can
// only reach it through WebUSB, which Chrome, Edge, Brave and Opera have on a computer and no other browser
// has; elsewhere the picker shows it as "Not in this browser". Its code needs "Buffer", a piece of Node that
// browsers lack, so that is supplied first. Both are fetched only when the wallet code starts.
//
// Two things about a Ledger differ from the other wallets, and the code below deals with both:
//   - It holds many accounts. The first ten are read off the device and the visitor picks one.
//   - It signs a contract call "blind": the device shows a hash, not the details, and only if "Hash
//     signing" has been switched on in the Stellar app's settings on the device.
const LEDGER = 'LEDGER';
async function ledger() {
  try {
    if (typeof globalThis.Buffer === 'undefined') globalThis.Buffer = (await import('buffer/')).Buffer;
    const { LedgerModule } = await import('@creit-tech/stellar-wallets-kit/modules/ledger');
    return new LedgerModule();
  } catch (err) {
    // Without it the other wallets still work.
    console.warn('Arbor Stellaris: Ledger support could not start, so it is not offered.', err);
    return null;
  }
}
const usingLedger = () => { try { return StellarWalletsKit.selectedModule.productId === LEDGER; } catch { return false; } };
// What a Ledger's terse errors mean, in words somebody can act on.
function ledgerProblem(err) {
  const said = String((err && err.message) || err || '');
  const meaning =
    /hash signing/i.test(said) ? 'Your Ledger will only sign this with “Hash signing” switched on. Open the Stellar app on the device, go to its settings, switch hash signing on, and try again'
      : /no device selected|user gesture|NotFoundError/i.test(said) ? 'No Ledger was chosen. Plug it in, unlock it, open the Stellar app on it, and try again'
        : /0x6985|rejected|denied by the user/i.test(said) ? 'The request was declined on the Ledger'
          : /unable to claim interface|already open|access denied/i.test(said) ? 'Another program is using the Ledger, perhaps Ledger Live or another browser tab. Close it and try again'
            : /0x6511|0x6e0[01]|0x6d0[02]|0x5515|locked|not_supported|unknown_apdu/i.test(said) ? 'Unlock your Ledger and open the Stellar app on it, then try again'
              : /can not be used with this device/i.test(said) ? 'This browser can’t reach a Ledger. Use Chrome, Edge, Brave or Opera on a computer'
                : '';
  return new Error(meaning || 'The Ledger said: ' + (said.replace(/[.\s]+$/, '') || 'nothing useful'));
}

// The kit is started once, the first time anything here is used.
let starting = null, started = false;
function start() {
  if (!starting) {
    starting = (async () => {
      const modules = wallets(), [device, phone] = await Promise.all([ledger(), walletConnect()]);
      if (device) modules.push(device);
      if (phone) modules.push(phone);
      StellarWalletsKit.init({ modules, network });
      started = true;
    })();
  }
  return starting;
}

// WalletConnect was set up on this visit, and for the other network than the page is on now.
const walletConnectIsStale = () => walletConnectNetwork !== null && walletConnectNetwork !== network;
// The visitor is connected right now, and through WalletConnect.
function usingWalletConnect() {
  try { return Boolean(activeAddress.value) && StellarWalletsKit.selectedModule.productId === WALLET_CONNECT; } catch { return false; }
}

/**
 * Points the kit at 'testnet' or 'mainnet'. Wallets that take the network from the app sign for this one.
 * Returns true if the page has to be reloaded for the change to take hold. That is only so for a visitor who
 * is connected through WalletConnect: their phone wallet agreed to one network, and a new agreement takes a
 * fresh start. Everybody else switches without a reload. (If somebody switches and only then chooses
 * WalletConnect, connectWith() asks them to reload at that point.)
 */
export function setNetwork(name) {
  network = KIT_NETWORKS[name] || Networks.TESTNET;
  if (started) StellarWalletsKit.setNetwork(network);
  return walletConnectIsStale() && usingWalletConnect();
}

/** The address the kit already remembers from an earlier visit, or null. */
export async function currentAddress() {
  await start();
  try {
    const { address } = await StellarWalletsKit.getAddress();
    return address || null;
  } catch {
    return null;
  }
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/** The wallets to offer: [{ id, name, type, icon, url, isAvailable, isPlatformWrapper }]. Takes a second or so. */
export async function listWallets() {
  await start();
  let list = await StellarWalletsKit.refreshSupportedWallets();
  // WalletConnect needs a moment to reach its relay before it can be offered. Give it a few seconds, then
  // show the list as it is.
  for (let tries = 0; tries < 8 && list.some(wallet => wallet.id === WALLET_CONNECT && !wallet.isAvailable); tries++) {
    await wait(500);
    list = await StellarWalletsKit.refreshSupportedWallets();
  }
  return list;
}

// Keeps an eye on WalletConnect's own window (the element <w3m-modal>, which carries the class "open" while it
// is on screen). `closed` resolves with null once the window has been open and is shut again. A wallet that has
// just approved shuts it too, a moment before its answer arrives, so the window is given a second and a half
// to prove that is what happened. If the element is ever renamed, `closed` simply never resolves, and
// connecting works as it did before.
function watchWalletConnectWindow() {
  let wasOpen = false, timer = 0, settle = null;
  const closed = new Promise(resolve => { settle = resolve; });
  const look = () => {
    const itsWindow = document.querySelector('w3m-modal');
    if (itsWindow && itsWindow.classList.contains('open')) { wasOpen = true; clearTimeout(timer); timer = 0; }
    else if (wasOpen && !timer) timer = setTimeout(() => settle(null), 1500);
  };
  const watcher = new MutationObserver(look);
  watcher.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  look();
  return { closed, stop() { watcher.disconnect(); clearTimeout(timer); } };
}

/**
 * Asks the chosen wallet for its address (this is what makes the wallet's own approval window appear).
 *
 * A Ledger holds many accounts, so for it `chooseAccount` is called with a promise of the first ten,
 * [{ address, index }], and must resolve with the address the visitor picks, or null. Resolves with the
 * address in use, or null if no account was picked or the wallet's own window was closed without connecting.
 */
export async function connectWith(walletId, chooseAccount) {
  await start();
  // WalletConnect can only be set up once per visit, for one network. After a switch it needs a fresh page.
  if (walletId === WALLET_CONNECT && walletConnectIsStale()) throw new Error('WalletConnect was set up for the other network on this visit. Reload the page, then connect again');
  StellarWalletsKit.setWallet(walletId);
  if (walletId !== LEDGER) {
    const asking = StellarWalletsKit.fetchAddress();
    if (walletId !== WALLET_CONNECT) return (await asking).address;
    // WalletConnect shows a window of its own, with a QR code. If the visitor closes it without connecting,
    // the kit goes on waiting for a wallet that will never answer, and the page would wait with it.
    const itsWindow = watchWalletConnectWindow();
    // Should the answer turn up after the wait was called off, it is simply not needed any more.
    asking.catch(() => { });
    try {
      const answer = await Promise.race([asking, itsWindow.closed]);
      return answer ? answer.address : null;
    } finally { itsWindow.stop(); }
  }
  try {
    const device = StellarWalletsKit.selectedModule;
    // Start from a fresh connection to the device, as the kit's own account step does.
    try { await device.disconnect(); } catch { }
    const reading = device.getAddresses().then(found => found.map(({ publicKey, index }) => ({ address: publicKey, index })));
    const picked = chooseAccount ? await chooseAccount(reading) : (await reading)[0].address;
    if (!picked) return null;
    // The kit remembers which account is in use. Signing finds the account's place on the device from it.
    activeAddress.value = picked;
    return picked;
  } catch (err) { throw ledgerProblem(err); }
}

export async function disconnect() {
  await start();
  await StellarWalletsKit.disconnect();
}

/**
 * The network the wallet itself is set to, as a network passphrase, or null when the wallet can't say.
 * Only some wallets can (Freighter does); for the others the page has to trust the wallet to sign for the
 * network it is asked to.
 */
export async function walletNetwork() {
  await start();
  try {
    const { networkPassphrase } = await StellarWalletsKit.getNetwork();
    return networkPassphrase || null;
  } catch {
    return null;
  }
}

/** Asks the wallet to sign a transaction (this opens the wallet's approval window). Resolves with it, signed. */
export async function sign(xdr, networkPassphrase, address) {
  await start();
  let signedTxXdr;
  try { ({ signedTxXdr } = await StellarWalletsKit.signTransaction(xdr, { networkPassphrase, address })); }
  catch (err) { throw usingLedger() ? ledgerProblem(err) : err; }
  if (!signedTxXdr) throw new Error('The wallet didn’t return a signed transaction.');
  return signedTxXdr;
}

/** What to tell the visitor while a signature is awaited, for a wallet that needs more than "approve it". */
export function approvalHint() {
  return usingLedger() ? 'Approve it on your Ledger. The device shows a hash, not the details, and needs “Hash signing” switched on in the Stellar app’s settings.' : '';
}

/** Calls back with the address (or null) whenever the kit's state changes. */
export async function onAddressChange(callback) {
  await start();
  StellarWalletsKit.on(KitEventType.STATE_UPDATED, event => callback(event.payload.address || null));
}
