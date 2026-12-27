# Resurviv Wiki

The wiki for [resurviv.biz](https://resurviv.biz): buildings (roof, inside and basement), weapons,
skins and who holds them, loot tables and game modes. It is a static site hosted on GitHub Pages.

## Develop

```sh
pnpm install
pnpm dev        # local site
pnpm build      # production build in apps/wiki/dist
pnpm typecheck
```

## Layout

| Path | What it is |
| --- | --- |
| `apps/wiki` | The website (Vite and TypeScript, no framework) |
| `packages/extractor` | Reads the game's source and generates the wiki's pages and images |
| `packages/types` | Types shared by both |

## Update after a game change

The generated files in `apps/wiki/public` are committed, so the site builds without the game.
To refresh them, have the [resurviv](https://github.com/NAMERIO/resurviv) repo (with its
dependencies installed) next to this one and run:

```sh
pnpm extract
```

Set `GAME_DIR` if the game is somewhere else. Building names are in
`packages/extractor/src/names.ts`, because the game only has ids for them.

## Skin holders

Cosmetic pages call `GET https://resurviv.biz/api/item_holders/<item id>` from the browser.
Set `VITE_GAME_URL` at build time to use another game server.

## License

GPL-3.0, like the game. Artwork credits are in `apps/wiki/public/attribution.txt`.
