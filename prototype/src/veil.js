// Decides whether a greeting is shown.
//
// The contract has no way to remove a greeting, but nothing obliges this site to display one. A star is "veiled"
// when it is on the hide list (hidden.js), or when the page's own filter (moderation.js) would not have let
// its greeting through, which happens when somebody skips the page and talks to the contract directly.
//
// The page (main.js) and the share-preview function (api/star.js) both ask here, so a greeting hidden on the
// tree is hidden in link previews too.
import { check } from './moderation.js';
import { CHAIN } from './config.js';
import { HIDE } from './hidden.js';

const hideLists = {}, flagged = new Map();

/**
 * '' when the star's greeting may be shown; otherwise why not: 'list' (on the hide list) or 'filter' (the
 * page's filter refuses it). `star` is { slot, addr, msg }.
 */
export function veilOf(network, star) {
  // A tree's lists are found by its contract address, or by the network's name for a rehearsal tree.
  const lists = hideLists[network] || (hideLists[network] = (entry => ({
    hide: new Set(entry.hide || []), authors: new Set(entry.hideAuthors || []), show: new Set(entry.show || []),
  }))(HIDE[CHAIN[network].contract || network] || {}));
  // The lists use the numbers people see: "No. 233" is the star in slot 232.
  if (lists.hide.has(star.slot + 1) || lists.authors.has(star.addr)) return 'list';
  if (lists.show.has(star.slot + 1)) return '';
  // The filter's verdict on a given text never changes, so it is worked out once per text.
  if (!flagged.has(star.msg)) flagged.set(star.msg, check(star.msg) !== null);
  return flagged.get(star.msg) ? 'filter' : '';
}
