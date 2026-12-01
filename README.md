# * . Arbor Stellaris . *

```
                +
                .
               * .
              . * .
             * . + *
            . * . * .
           * + . * . *
          . * . * + . *
         * . * . * . * .
        '---------------'
```

A community Christmas tree on the Stellar network, drawn from greetings. Every star is one greeting, and
together they draw the tree. Visitors can brighten the greetings they like, and the most brightened stars
shine the brightest.

The web app lives in `prototype/` and is built with Vite. Wallets connect through
[Stellar Wallets Kit](https://stellarwalletskit.dev/): the browser-extension wallets (Freighter, xBull, LOBSTR,
Albedo, Rabet, Hana), a Ledger plugged in by USB (Chrome, Edge, Brave or Opera on a computer; "Hash signing"
must be switched on in the Ledger's Stellar app), and wallet apps on a phone through WalletConnect once a
project ID is set.

<p align="center">. * . + . * . + . * . + . * .</p>

## Run it locally

```
cd prototype
npm install
npm run dev
```

For a quick look without installing anything, run `node serve.mjs` from the repo root and open
http://localhost:4173. That serves the source as-is, so the wallet picker is unavailable there.

<p align="center">. * . + . * . + . * . + . * .</p>

## Deploy on Vercel

| Setting | Value |
|---|---|
| Framework Preset | Vite |
| Root Directory | `prototype` |
| Install Command | `npm install` |
| Build Command | `npm run build` |
| Output Directory | `dist` |

Optional settings, as environment variables in the Vercel project (all are also in `prototype/src/config.js`):

| Variable | What it sets |
|---|---|
| `VITE_ARBOR_TESTNET`, `VITE_ARBOR_MAINNET` | The tree contract's address on each network. Without one, that network is a rehearsal with sample stars. |
| `VITE_RPC_TESTNET`, `VITE_RPC_MAINNET` | Soroban RPC servers, best first, separated by commas. The next is asked when one doesn't answer. |
| `VITE_WALLETCONNECT_ID` | A WalletConnect project ID, so that wallet apps on a phone can connect. Free from [dashboard.reown.com](https://dashboard.reown.com). Until it is set, WalletConnect is not offered. |

Two files only do anything on Vercel: `prototype/middleware.js` and `prototype/api/star.js`. Together they make
a shared link to one star unfurl with that star's greeting. If either has trouble, the ordinary page is served.

<p align="center">. * . + . * . + . * . + . * .</p>

## Contracts

The Soroban contracts live in `contracts/`, as a Cargo workspace rooted at the top-level `Cargo.toml`. They use
[soroban-sdk](https://crates.io/crates/soroban-sdk) 30, which needs Stellar CLI 30 or newer, Rust 1.91 or newer
and the `wasm32v1-none` target (`rustup target add wasm32v1-none`).

From the repo root:

```
cargo test
stellar contract build
```

Build with `stellar contract build`, not `cargo build`. The compiled contract lands in
`target/wasm32v1-none/release/arbor.wasm`.

### The tree contract

`contracts/arbor` is the tree. `chart` hangs a star: one per wallet, one per branch, 1,000 branches, a greeting
of 3 to 140 bytes on one line, during a season chosen when the contract is deployed. What you sign is what
hangs. The star at the very top goes up when the contract is deployed, in the deployer's name.

`brighten` is the tree's "like": any wallet may brighten any star but its own, once per star, during the
same season. It can't be undone. The count is kept beside the star, so the greeting itself is never rewritten.
One wallet is one brightening and wallets are cheap to make, so the count is for fun, not a fair vote.

`star`, `stars`, `star_of`, `count`, `is_open` and `rules` read the tree, and `shine` and `has_brightened`
read the brightening. `water` tops up the storage rent so the stars don't expire, and anyone may call it.

No function in the contract removes or edits a greeting, for anyone. The deployer (the "gardener") keeps one
power: `upgrade` replaces the contract's code, to fix a fault found after deploying. That is a real power,
since new code is not bound by what the old code promised. Every upgrade is announced by an event, `gardener`
says who holds the power, and `seal` gives it up for good.

### Deployed trees

| Network | Contract | Season (UTC) |
|---|---|---|
| Mainnet | [`CCSTXN2S76TSLQ5KZ3HBZCB3HFBH2AN4EWAMFUKAHTOCXIIQPR5PC4V7`](https://stellar.expert/explorer/public/contract/CCSTXN2S76TSLQ5KZ3HBZCB3HFBH2AN4EWAMFUKAHTOCXIIQPR5PC4V7) | 1 December 2026 to the end of 6 January 2027 |
| Testnet | [`CAIGLAKGLRWLA562XEMXJXN23CWEJYD4XXKTDHNEUB4H4K5U4QESBWBU`](https://stellar.expert/explorer/testnet/contract/CAIGLAKGLRWLA562XEMXJXN23CWEJYD4XXKTDHNEUB4H4K5U4QESBWBU) | Open since 29 November 2026, to the end of 6 January 2027 |

Both run the same code. The addresses the site actually uses are in
[`prototype/src/config.js`](prototype/src/config.js).

### Planting the tree

Deploy the contract. Four things are decided here, once. The contract has no function to change them:

| Argument | What it sets |
|---|---|
| `--gardener` | Whose star goes at the very top. It must be the same account that deploys. |
| `--first_call` | When charting opens, in seconds since 1970 (UTC). A time already past means "open now". |
| `--last_call` | When charting closes, in the same units. |
| `--greeting` | What the top star says. It passes the same checks as any other greeting. |

The usual season is 1 December 2026 (`1796083200`) to the end of 6 January 2027 (`1799280000`):

```
stellar contract deploy --wasm target/wasm32v1-none/release/arbor.wasm --source-account <identity> --network testnet --alias arbor -- --gardener <identity> --first_call 1796083200 --last_call 1799280000 --greeting "Merry Christmas and a happy New Year to one and all"
```

The dates are seconds, not milliseconds; the contract refuses a season that is upside down, already over, or
more than five years away. The web app reads the season from the contract, so it needs no change.

Then give the web app the contract's address: either write it into `prototype/src/config.js`, or set
`VITE_ARBOR_TESTNET` (or `VITE_ARBOR_MAINNET`) where the site is built. A network without an address stays a
rehearsal with sample stars. The contract itself needs its storage rent topped up now and then: call `water`.

### Checking the two filters agree

The web app checks greetings before the contract does. To confirm it refuses everything the contract refuses:

```
node tools/check-filters.mjs
```

Both it and `cargo test` read the same book of test greetings, `contracts/arbor/src/greetings.txt`.

<p align="center">. * . + . * . + . * . + . * .</p>

## Checks

`.github/workflows/test.yml` runs on every push and pull request: the contract's tests, formatting and lints,
the filter check above, and a build of the web app.

## Dependency checks

`.github/workflows/audit.yml` checks dependencies for known vulnerabilities whenever a dependency file changes,
and every Monday. To run the web app's check yourself (it installs nothing):

```
node tools/audit-shipped.mjs
```

It fails only for advisories in packages the site ships or builds with. The wallet kit also depends on libraries
for wallets this site doesn't enable; advisories in those are listed for information.

An advisory that has been looked at and accepted is listed in `ACCEPTED` at the top of that script, with the
reason and a date after which it must be looked at again. One is accepted today: a `zod` advisory that comes in
with WalletConnect.

The contracts' check works the same way and needs [cargo-audit](https://crates.io/crates/cargo-audit):

```
node tools/audit-shipped-crates.mjs
```

It fails only for advisories in crates the contract build uses. The Soroban test simulator that `cargo test`
runs on is not part of the contract; advisories in its crates are listed for information.

<p align="center">. * . + . * . + . * . + . * .</p>

## Contributing

Feel free to contribute by opening a PR or raising an issue.

## Disclaimer

Independent, not affiliated with the Stellar Development Foundation.

This project is experimental. The contracts and the web app have not been audited. Use at your own risk.

## License

MIT licensed. See [LICENSE](LICENSE).

<p align="center">* . + . Merry Christmas . + . *</p>
