# Agent instructions

This is a Stellar smart-contract workspace (Soroban). Each contract is a workspace member under `contracts/<name>/`.

## Layout

- `Cargo.toml` — workspace root; contract crates inherit `soroban-sdk` from here
- `contracts/<name>/src/lib.rs` — contract implementation (`#![no_std]`)
- `contracts/<name>/src/test.rs` — host-side unit tests

## Build

From the workspace root:

```sh
stellar contract build
```

That compiles every `cdylib` member to WASM. Artifacts land in `target/wasm32v1-none/release/*.wasm`. Build one crate with `stellar contract build --package <name>`.

Do not substitute this with `cargo build --target wasm32v1-none`. `stellar contract build` applies the flags and metadata the network expects.

The `wasm32v1-none` Rust target must be installed (`rustup target add wasm32v1-none`). Rust 1.84 or newer is required for that target. Rust 1.82 and 1.83 cannot build contracts.

## Test

Host tests run with the normal Cargo test harness (not on-chain):

```sh
cargo test
```

A single crate: `cargo test -p <name>`.

## Deploy and invoke

On testnet, after a successful build:

```sh
stellar contract deploy \
  --wasm target/wasm32v1-none/release/<name>.wasm \
  --source-account <identity> \
  --network testnet \
  --alias <alias> \
  -- --gardener <identity> \
     --first_call 1796083200 \
     --last_call 1799280000 \
     --greeting "Merry Christmas and a happy New Year to one and all"

stellar contract invoke \
  --id <alias> \
  --network testnet \
  --source-account <identity> \
  -- chart --author <identity> --place 7 --glow 1 --greeting "Warm wishes"
```

The `arbor` contract has a constructor: `--gardener` must be the same account as `--source-account`, or the
deploy fails. `--first_call` and `--last_call` are the season, in seconds since 1970 UTC (the example is
1 December 2026 to the end of 6 January 2027; a `first_call` in the past opens the tree at once), and
`--greeting` is what the top star says. No function changes any of the four after deploying. `stellar contract invoke --id <id> -- -h` prints the generated CLI for the deployed contract.

On mainnet, add `--inclusion-fee 100000` (a ceiling of 0.01 XLM) to commands that send a transaction. The CLI's
default offer of 100 stroops is refused with `TxInsufficientFee` when the network is busy. The page makes its own
offer from the network's recent fees (`inclusionBid` in `prototype/src/chain.js`).

## The `arbor` contract

The greeting tree. One star per wallet, one star per branch, 1,000 branches.

- The constructor sets the season and hangs the deployer's star at place 0 with the greeting it is given.
  It grants no powers.
- `chart(author, place, glow, greeting)` hangs a star and returns the new count. It refuses with a `Coal` error.
  It works only during the season. The page reads the season from `rules()`; it does not hard-code it.
- `brighten(admirer, place)` is the tree's "like". Any wallet may brighten any star except its own, once per
  star, only during the season, and it can't be undone. It returns the star's new count. `shine(place)` reads
  the count and `has_brightened(admirer, place)` says whether a wallet has done so.
- `star(place)`, `stars(from, how_many)`, `star_of(author)`, `count()`, `is_open()` and `rules()` read the tree.
- `water(from, how_many)` extends the storage lifetime of the tree, its stars and their counts. Anyone may call it.
- `gardener()`, `upgrade(new_wasm_hash)` and `seal()`: see the first point below.

Things to keep as they are unless the user asks otherwise:

- The gardener (the deployer) has exactly one power: `upgrade(new_wasm_hash)` replaces the contract's code,
  and `seal()` gives that power up for good. `gardener()` says who holds it. Do not add any other power:
  no function removes or edits a greeting, changes the season, or acts for somebody else. This is deliberate.
- Brightening never touches a greeting: the count lives in its own entry (`Shelf::Shine`), with one small
  entry per wallet and star (`Shelf::Shone`) so nobody counts twice. Keep it that way, and keep it permanent
  and once-only. Like `chart`, `brighten` tops up only the entries it writes, never the contract itself.
- Because an upgrade can change anything, the page's notice (`prototype/index.html`) and the README say
  plainly that the contract can be upgraded. Keep those statements true if this ever changes.
- The limits (3 to 140 bytes, 1,000 places, six starlights in the order of `TINTS`) match `prototype/src/main.js`, and the
  error numbers of `Coal` match the `COAL` table there. Change both together.
- The sets of characters that cannot be seen or that stack (`is_invisible_ink`, `is_hushed`, `is_a_tall_hat`,
  `is_a_flag_tag`, `is_a_real_flag`) match the ones in `prototype/src/moderation.js`. Change both together.
- `moderation.js` also carries a step-for-step copy of how the contract reads a greeting into words
  (`asTheContractReads`, for `read_plainly`, `is_wordy` and `has_naughty_words`) and of its key check
  (`keyOrAddress` and `isRealSecret`, for `key_or_address` and `is_a_real_secret`). That copy is what makes
  the page refuse everything the contract refuses. Change the two together, line for line.
- The contract takes only western accents off a letter (`read_plainly`). That is deliberate: with every accent
  off, innocent words read as listed ones (Polish "spić", Czech "hůře", Slovenian "špic", Turkish "sıkık").
  A word that is rude only with another accent is listed with it on ("jebać", "amınakoyım").
- For the contract a word is made of Latin and Cyrillic letters only. Punctuation of every kind, emoji and
  letters of other alphabets end a word. Inside a longer run of capitals a secret key is recognised by its
  checksum, so shouting without spaces is not mistaken for one.
- `contracts/arbor/src/greetings.txt` is the book of test greetings. `cargo test` checks the contract against
  it, and `node tools/check-filters.mjs` checks the page against it and against the contract's own word
  lists. After touching either filter, add lines to the book and run both.
- The word lists in `lib.rs` are the cautious core of the ones in `prototype/src/moderation.js`. Changing
  the contract's list means an upgrade, and nobody can overrule the contract, so a word goes in only if it is
  innocent in no language; the page holds those plus more (marked "page only"). Change the shared words in both files.
  Before adding a word, check what it means elsewhere, and what it looks like once accents are removed and
  doubled letters are squeezed. Both files list the words that were left out and why.
- `chart` does not top up the rent of the contract itself, only of the new star. That bill can be large and
  must not land on whoever charts next. Keeping the contract alive is done with `water`.
- The word check is written the way it is because of measured cost on the network's meter, not taste. If you
  change it, measure a full 140-byte greeting against the built WASM before and after.
- The code is written in a playful voice (elves, coal, watering). Keep new code and comments in that voice.

## The web app and the contract

- `prototype/src/config.js` holds each network's contract address, its RPC servers (tried in order) and the
  WalletConnect project ID. A network with no address is a rehearsal: sample stars, and charting sends
  nothing. Any server added there must also be added to `connect-src` in `prototype/vercel.json`.
- `prototype/src/veil.js` decides whether a greeting is shown. The page and the share-preview function
  (`prototype/api/star.js`, reached through `prototype/middleware.js`) both use it. Those two files run only
  on the host, and must fall back to the ordinary page on any failure.
- `.github/workflows/test.yml` runs `cargo fmt --check`, `cargo clippy`, `cargo test`,
  `node tools/check-filters.mjs` and a build of the web app. Keep all of them passing.
- `prototype/src/wallet.js` is the only file that talks to the wallet kit. Besides the browser-extension
  wallets it offers WalletConnect (only with a project ID in `config.js`) and Ledger (over WebUSB, so only
  in Chromium browsers on a computer; it reads ten accounts for the visitor to pick from, and signs by hash).
  Trezor is deliberately left out: the kit's Trezor module cannot sign contract calls. Read the comment in
  `wallet.js` before adding it. Enabling any wallet module means running `node tools/audit-shipped.mjs`.
- The page asks each tree what it can do (`readSeason` in `chain.js`): how many starlights it takes and
  whether it knows `brighten`. A tree deployed before either existed is offered three colours and no
  brightening. Keep new contract features behind a check like that, so the page works with an older tree.
- On the page a brightened star shows its count on its card and in the lists, and grows rays on the tree
  (`draw` in `main.js`). A veiled star shows no count and can't be brightened from the page.
- `prototype/src/chain.js` is the only file that talks to the contract. It is written for
  `@stellar/stellar-sdk` 17, whose low-level `xdr` values differ from older versions.
- A greeting passes `normalize()` and then `check()` (moderation.js) before it is sent, and `clean()` before
  one written by somebody else is shown.
- `prototype/src/hidden.js` is the hide list: star numbers and wallet addresses the page will not display,
  per contract address. The page also hides any greeting its own `check()` would refuse. A hidden ("veiled")
  star keeps its place and its count but shows no words and no address, and is left out of every list and
  search. Anything new that displays a greeting (a share preview, for instance) must respect `e.veil` too.

## Further reading

- https://developers.stellar.org/docs/build/smart-contracts/overview
- https://github.com/stellar/soroban-examples
