// Wallet connection through Creit Tech's Stellar Wallets Kit (JSR package, v2 API).
// main.js loads this file on demand, so the tree appears before any wallet code is fetched.
// Only the kit's connection logic is used here. The picker people see is ours (picker.js), not the kit's popup.
import { StellarWalletsKit } from '@creit-tech/stellar-wallets-kit/sdk';
import { KitEventType, Networks } from '@creit-tech/stellar-wallets-kit/types';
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

// The kit is started once, the first time anything here is used.
let starting = null, started = false;
function start() {
  if (!starting) {
    starting = (async () => {
      const modules = wallets(), phone = await walletConnect();
      if (phone) modules.push(phone);
      StellarWalletsKit.init({ modules, network });
      started = true;
    })();
  }
  return starting;
}

/**
 * Points the kit at 'testnet' or 'mainnet'. Wallets that take the network from the app sign for this one.
 * Returns true if the page has to be reloaded for the change to take hold, which is the case when
 * WalletConnect was already set up for the other network.
 */
export function setNetwork(name) {
  network = KIT_NETWORKS[name] || Networks.TESTNET;
  if (started) StellarWalletsKit.setNetwork(network);
  return walletConnectNetwork !== null && walletConnectNetwork !== network;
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

/** Asks the chosen wallet for its address (this is what makes the wallet's own approval window appear). */
export async function connectWith(walletId) {
  await start();
  StellarWalletsKit.setWallet(walletId);
  const { address } = await StellarWalletsKit.fetchAddress();
  return address;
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
  const { signedTxXdr } = await StellarWalletsKit.signTransaction(xdr, { networkPassphrase, address });
  if (!signedTxXdr) throw new Error('The wallet didn’t return a signed transaction.');
  return signedTxXdr;
}

/** Calls back with the address (or null) whenever the kit's state changes. */
export async function onAddressChange(callback) {
  await start();
  StellarWalletsKit.on(KitEventType.STATE_UPDATED, event => callback(event.payload.address || null));
}
