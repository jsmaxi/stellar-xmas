# stellar-xmas

Arbor Stellaris: a community Christmas tree on the Stellar network, drawn from greetings.

The web app lives in `prototype/` and is built with Vite. Wallets connect through
[Stellar Wallets Kit](https://stellarwalletskit.dev/).

## Run it locally

```
cd prototype
npm install
npm run dev
```

For a quick look without installing anything, run `node serve.mjs` from the repo root and open
http://localhost:4173. That serves the source as-is, so the wallet picker is unavailable there.

## Deploy on Vercel

| Setting | Value |
|---|---|
| Framework Preset | Vite |
| Root Directory | `prototype` |
| Install Command | `npm install` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
