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

let started = false;
function start() {
  if (started) return;
  StellarWalletsKit.init({ modules: wallets(), network });
  started = true;
}

/** Points the kit at 'testnet' or 'mainnet'. Wallets that take the network from the app sign for this one. */
export function setNetwork(name) {
  network = KIT_NETWORKS[name] || Networks.TESTNET;
  if (started) StellarWalletsKit.setNetwork(network);
}

/** The address the kit already remembers from an earlier visit, or null. */
export async function currentAddress() {
  start();
  try {
    const { address } = await StellarWalletsKit.getAddress();
    return address || null;
  } catch {
    return null;
  }
}

/** The wallets to offer: [{ id, name, type, icon, url, isAvailable, isPlatformWrapper }]. Takes up to a second. */
export async function listWallets() {
  start();
  return StellarWalletsKit.refreshSupportedWallets();
}

/** Asks the chosen wallet for its address (this is what makes the wallet's own approval window appear). */
export async function connectWith(walletId) {
  start();
  StellarWalletsKit.setWallet(walletId);
  const { address } = await StellarWalletsKit.fetchAddress();
  return address;
}

export async function disconnect() {
  start();
  await StellarWalletsKit.disconnect();
}

/** Calls back with the address (or null) whenever the kit's state changes. Returns an unsubscribe function. */
export function onAddressChange(callback) {
  start();
  return StellarWalletsKit.on(KitEventType.STATE_UPDATED, event => callback(event.payload.address || null));
}
