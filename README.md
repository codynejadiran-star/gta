# Halcyon Heat: your own website

The whole game as a Cloudflare Workers project, set up like Rune Sketch. Deploying it gives you a free address like
`https://halcyon-heat.YOUR-NAME.workers.dev` that anyone can open in a browser, no Claude account needed.
Everyone who opens it is in the same city: they see each other, can shoot, chat, and their progress is saved.

```
public/index.html     the game
public/js/            the game's scripts
public/mp-bridge.js   connects the game to this website's multiplayer and saves (must load before the game's scripts)
src/worker.js         the server: serves the game, runs the city (multiplayer + saves)
wrangler.toml         Cloudflare settings
```

## Deploy from GitHub (recommended)
1. Cloudflare dashboard → **Workers & Pages → Create → Import a repository**, pick this repository, deploy.
2. Every change pushed to GitHub goes live automatically after that.

## Or deploy from your computer
```
npm install
npx wrangler login
npx wrangler deploy
```

## Updating the game
Open the game on claude.ai, type `export` in the admin console, unzip, and copy the zip's `public/index.html` and `public/js/`
over the ones here. Keep `<script src="mp-bridge.js"></script>` as the first script in `index.html` (export adds it for you).

## Good to know
- Players are anonymous: each browser gets a random id; others see the in-game character name.
- Progress is saved on the server and in the player's own browser.
