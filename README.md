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
together they draw the tree.

The web app lives in `prototype/` and is built with Vite. Wallets connect through
[Stellar Wallets Kit](https://stellarwalletskit.dev/).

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
of 3 to 140 bytes on one line, until the end of 6 January 2027 (UTC). What you sign is what hangs. 

`star`, `stars`, `star_of`, `count`, `is_open` and `rules` read the tree. `water` tops up the storage rent so the
stars don't expire, and anyone may call it.

There is no admin, no owner and no upgrade. Nobody can remove or edit a greeting, the deployer included.

<p align="center">. * . + . * . + . * . + . * .</p>

## Dependency checks

`.github/workflows/audit.yml` checks dependencies for known vulnerabilities whenever a dependency file changes,
and every Monday. To run the web app's check yourself (it installs nothing):

```
node tools/audit-shipped.mjs
```

It fails only for advisories in packages the site ships or builds with. The wallet kit also depends on libraries
for wallets this site doesn't enable; advisories in those are listed for information.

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
