// Share previews: the page for one star, with that star's greeting in its title and description.
//
// When somebody shares a link to a star (…/?network=mainnet&star=233), the chat app or social network that
// shows a preview of it fetches the page but never runs its script, so it would only ever see the site's
// general description. middleware.js sends such requests here. This function reads that one star from the
// network, and returns the site's ordinary page with its head rewritten for it.
//
// It is careful to do no harm: if anything at all goes wrong (no such star, a rehearsal tree, a greeting the
// site doesn't show, the network not answering), the visitor gets the ordinary page, exactly as before.
//
// Runs on the host (Vercel) as a serverless function. It cannot be tried with "npm run dev" or serve.mjs.
import { CHAIN, planted } from '../src/config.js';
import { clean } from '../src/moderation.js';
import { withPreview } from '../src/preview.js';
import { veilOf } from '../src/veil.js';

const PLACES = 1000;
// The ordinary page is the same for every visitor until the next deploy, so it is fetched once and kept.
let ordinaryPage = null;

export default async function handler(request, response) {
  // Only ever fetch from the address this request came in on, and only if it looks like a host name.
  const host = String(request.headers['x-forwarded-host'] || request.headers.host || '');
  if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) { response.statusCode = 400; response.end('Bad request'); return; }
  const origin = 'https://' + host;
  const asked = new URL(request.url, origin).searchParams;
  const network = asked.get('network'), number = Number(asked.get('star'));
  // Where to send the visitor if the page itself can't be had: the same link, on a path this function
  // doesn't answer, so there is no going round in circles.
  const plain = '/index.html?' + new URLSearchParams([...asked].filter(([key]) => key === 'network' || key === 'star')).toString();

  let page;
  try {
    if (!ordinaryPage) {
      const fetched = await fetch(origin + '/index.html');
      if (!fetched.ok) throw new Error('index.html: ' + fetched.status);
      ordinaryPage = await fetched.text();
    }
    page = ordinaryPage;
  } catch (err) {
    response.statusCode = 302; response.setHeader('Location', plain); response.setHeader('Cache-Control', 'no-store'); response.end();
    return;
  }

  let found = false;
  try {
    const known = Object.hasOwn(CHAIN, network) && planted(network);
    if (known && Number.isInteger(number) && number >= 1 && number <= PLACES) {
      // The Stellar SDK is large, so it is loaded only when there is a star to look up.
      const { readStar } = await import('../src/chain.js');
      const star = await readStar(network, number - 1);
      const greeting = star && !veilOf(network, star) ? clean(star.msg) : '';
      if (greeting) {
        page = withPreview(page, {
          number,
          greeting,
          url: origin + '/?network=' + network + '&star=' + number,
          image: origin + '/og-image.png',
        });
        found = true;
      }
    }
  } catch (err) {
    // The network didn't answer. The ordinary page will do.
  }

  response.statusCode = 200;
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  // A charted greeting never changes, so the host may keep the answer a while and serve it to the next
  // preview robot without asking the network again. A miss is kept only briefly: the star may be on its way.
  response.setHeader('Cache-Control', found ? 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400' : 'public, max-age=0, s-maxage=30');
  response.end(page);
}
