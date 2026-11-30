// Rewrites the page's title and description for one star, so that a shared link to it unfurls with that
// star's greeting. Used by the share-preview function (api/star.js); it only edits text, and knows nothing
// about the network.

// A greeting is somebody else's text going into HTML. Every character that could end an attribute or start
// a tag is written as an entity.
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = text => String(text).replace(/[&<>"']/g, c => entities[c]);

/**
 * `html` is the site's index.html. `star` is { number, greeting, url, image }: the star's number as shown on
 * the page, its greeting already cleaned for display, the link being shared, and the absolute address of the
 * preview image (or '' to leave the image tag alone). Returns the HTML with its head rewritten. A tag that
 * can't be found is left as it was.
 */
export function withPreview(html, { number, greeting, url, image }) {
  const title = 'No. ' + number + ' · Arbor Stellaris';
  const description = '“' + greeting + '” A greeting charted on Arbor Stellaris, the community Christmas tree on Stellar.';
  const content = (page, tag, value) => page.replace(tag, (match, before, after) => before + escape(value) + after);
  let page = html.replace(/<title>[^<]*<\/title>/, () => '<title>' + escape(title) + '</title>');
  page = content(page, /(<meta\s+name="description"\s+content=")[^"]*(")/, description);
  page = content(page, /(<meta\s+property="og:title"\s+content=")[^"]*(")/, 'A star on Arbor Stellaris: No. ' + number);
  page = content(page, /(<meta\s+property="og:description"\s+content=")[^"]*(")/, description);
  if (image) page = content(page, /(<meta\s+property="og:image"\s+content=")[^"]*(")/, image);
  // The link itself, so a preview points back at this star and not at the bare tree: the page's own tag is
  // rewritten, or one is added if the page has none.
  const ownLink = /(<meta\s+property="og:url"\s+content=")[^"]*(")/;
  if (ownLink.test(page)) page = content(page, ownLink, url);
  else page = page.replace(/(<meta\s+property="og:type"[^>]*>)/, (match, tag) => tag + '\n  <meta property="og:url" content="' + escape(url) + '">');
  return page;
}
