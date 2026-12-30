# Slightly Stuck

An incremental game about one very large ship and one very small digger.

The *UNSTOPPABLE* is 400 metres long and completely stuck. You free it two metres at a time: dig away the bank, tighten the rope, heave. Alone, or with up to four people on the same site. German and English.

- 200 heaves through five parts of the ship, each with its own material and rules
- 9 gadgets, 14 helpers, a skill tree with 90 skills, 24 finds, 50 boats waiting behind you
- No resets. Everything you buy stays yours until the ship is free

## Run it

Needs Node 22 or newer.

```sh
npm install
npm run dev          # solo, with hot reload
npm run build && npm run dev:server   # the real thing with co-op, on http://localhost:8787
```

## Check it

```sh
npm run check        # types
npm test             # game rules
npm run balance      # a bot plays the whole ship and prints how long everything takes
npx tsx scripts/coop.ts    # four browsers on one site, needs dev:server
npx tsx scripts/shoot.ts   # screenshots, needs dev:server
```

## Deploy

`npm run deploy` builds the game and puts it on Cloudflare Workers. The Worker serves the files and runs one Durable Object per co-op site. No database or secrets to set up.

## Where things are

| Path | What |
| --- | --- |
| `src/sim` | All rules and numbers. No browser code, runs in the browser (solo) and on the server (co-op) |
| `src/sim/content.ts` | Texts, materials, helpers, gadgets, finds, difficulty curve |
| `src/sim/tree.ts` | The skill tree |
| `src/render` | PixiJS scene, drawings made in code, sound made in code |
| `src/ui` | Svelte interface |
| `src/net` | Solo and co-op sessions |
| `worker` | Cloudflare Worker and Durable Object |
