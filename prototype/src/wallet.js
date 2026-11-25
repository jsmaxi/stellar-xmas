// Wallet connection through Creit Tech's Stellar Wallets Kit (JSR package, v2 API).
// main.js loads this file on demand, so the tree appears before any wallet code is fetched.
import { StellarWalletsKit } from '@creit-tech/stellar-wallets-kit/sdk';
import { KitEventType, Networks, SwkAppDarkTheme } from '@creit-tech/stellar-wallets-kit/types';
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

// Testnet for now. Switch to Networks.PUBLIC for mainnet.
export const NETWORK = Networks.TESTNET;

// The kit's dark theme, recoloured to match the star atlas.
const THEME = {
  ...SwkAppDarkTheme,
  background: '#0C111F',
  'background-secondary': '#111A30',
  'foreground-strong': '#F1E8D4',
  foreground: '#F1E8D4',
  'foreground-secondary': '#A8A08C',
  primary: '#E3B866',
  'primary-foreground': '#0A0E1A',
  border: 'rgba(241, 232, 212, 0.22)',
  'border-radius': '0px',
  'font-family': "'IBM Plex Mono', ui-monospace, Menlo, Consolas, monospace",
};

let started = false;
function start() {
  if (started) return;
  StellarWalletsKit.init({ modules: wallets(), network: NETWORK, theme: THEME });
  started = true;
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

/** Returns the connected address, opening the kit's wallet picker if nobody is connected yet. */
export async function connect() {
  const known = await currentAddress();
  if (known) return known;
  const { address } = await StellarWalletsKit.authModal();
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
