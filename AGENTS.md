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
  --alias <alias>

stellar contract invoke \
  --id <alias> \
  --network testnet \
  --source-account <identity> \
  -- chart --author <identity> --place 7 --glow 1 --greeting "Warm wishes"
```

`stellar contract invoke --id <id> -- -h` prints the generated CLI for the deployed contract.

## The `arbor` contract

The greeting tree. One star per wallet, one star per branch, 1,000 branches.

- `chart(author, place, glow, greeting)` hangs a star and returns the new count. It refuses with a `Coal` error.
- `star(place)`, `stars(from, how_many)`, `star_of(author)`, `count()`, `is_open()` and `rules()` read the tree.
- `water(from, how_many)` extends the storage lifetime of the tree and its stars. Anyone may call it.

Things to keep as they are unless the user asks otherwise:

- No admin, no owner, no upgrade and no way to remove a greeting. This is deliberate.
- The limits (3 to 140 bytes, 1,000 places, closing time) match `prototype/src/main.js`. Change both together.
- The word lists in `lib.rs` are the cautious core of the ones in `prototype/src/moderation.js`. The contract
  can never be changed once deployed and nobody can overrule it, so a word goes in only if it is innocent in
  no language; the page holds those plus more (marked "page only"). Change the shared words in both files.
  Before adding a word, check what it means elsewhere, and what it looks like once accents are removed and
  doubled letters are squeezed. Both files list the words that were left out and why.
- `chart` does not top up the rent of the contract itself, only of the new star. That bill can be large and
  must not land on whoever charts next. Keeping the contract alive is done with `water`.
- The word check is written the way it is because of measured cost on the network's meter, not taste. If you
  change it, measure a full 140-byte greeting against the built WASM before and after.
- The code is written in a playful voice (elves, coal, watering). Keep new code and comments in that voice.

## Further reading

- https://developers.stellar.org/docs/build/smart-contracts/overview
- https://github.com/stellar/soroban-examples
