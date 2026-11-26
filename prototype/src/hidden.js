// Greetings this page does not show.
//
// Nobody can remove a greeting from the tree, the gardener included. What this page can do is decline to
// display one. A star listed here keeps its place and still counts, but the page shows it as a small plain
// point with no words and no address, and leaves it out of the catalogue and the latest entries. Anyone who
// reads the contract directly, or uses a block explorer, still sees the original.
//
// The page also hides, on its own, any greeting that its filter (moderation.js) would not have let through.
// That catches greetings sent straight to the contract, and ones written before a word was added to the
// filter. If it hides one that is perfectly fine, list it under `show`.
//
// Each tree has its own entry, named by its contract address (the same one as in config.js). A rehearsal tree,
// which has no contract, is named by its network: 'testnet' or 'mainnet'. Naming by address is deliberate:
// if the tree is ever replanted the numbers start again, and an old list must not hide the new tree's stars.
//
//   hide         star numbers, exactly as the page shows them ("No. 233" is 233)
//   hideAuthors  wallet addresses: whatever star each of them charted is hidden
//   show         star numbers the filter hides by mistake and you have looked at
//
// Example:
//
//   export const HIDE = {
//     'CABC...XYZ': { hide: [233, 414], hideAuthors: ['GABC...XYZ'], show: [57] },
//     testnet: { hide: [12] },
//   };
//
// After editing, commit and redeploy the site. The change shows as soon as the new build is live.
export const HIDE = {};
