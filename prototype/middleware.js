// Runs on the host (Vercel) before a request for the home page is answered.
//
// A link to one star (…/?network=mainnet&star=233) is passed to the share-preview function (api/star.js),
// which returns the same page with that star's greeting in its title and description, so the link unfurls
// nicely when shared. Every other request, and any request where that function has trouble, goes on to the
// ordinary page untouched.
//
// It runs only on the home page ("/"), never on scripts, styles or images.
export const config = { matcher: '/' };

export default async function middleware(request) {
  const url = new URL(request.url);
  // Returning nothing lets the request carry on as if this file were not here.
  if (!url.searchParams.has('star')) return;
  try {
    const preview = await fetch(new URL('/api/star' + url.search, url.origin), { headers: { accept: 'text/html' }, redirect: 'manual' });
    const isPage = preview.status === 200 && (preview.headers.get('content-type') || '').includes('text/html');
    if (!isPage) return;
    return new Response(preview.body, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': preview.headers.get('cache-control') || 'no-store' },
    });
  } catch (err) {
    // The ordinary page will do.
  }
}
