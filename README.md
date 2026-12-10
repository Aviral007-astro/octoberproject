<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/57c25283-0018-4416-9f2a-f2e0c1882b61

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`


## October Island

The Island tab uses the same October server for the game, API and WebSocket. The server expects an authorized checkout of the island project at `.october-island` in the app root. Keep this directory in the runtime deployment alongside the main app.

```sh
git clone https://github.com/Aviral007-astro/ocotberisland.git .october-island
git -C .october-island checkout 8ff691423646353596f7c051b1f3462d85b0bcfc
npm --prefix .october-island install
npm --prefix .october-island run build
```

Set `OCTOBER_ISLAND_ALLOWED_ORIGIN` to the main app origin (for example, `http://localhost:3000` for local development or the production HTTPS origin). Configure the island server variables from its `.env.example` in the main app environment. Run October using its normal server entry point (`npm run dev` locally, or build October and run `npm start` in production).
