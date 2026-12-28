# Resurviv Wiki

The wiki for [resurviv.biz](https://resurviv.biz): buildings (roof, inside and basement), weapons,
skins and who holds them, loot tables and game modes. It is a static site hosted on GitHub Pages.

## Develop

```sh
pnpm install
pnpm dev
pnpm build
pnpm typecheck
```

`pnpm build` also writes an HTML file for every page (`/guns/ak47/`), the pictures for link previews and the
sitemap, and fails when a link or picture is broken. Use `pnpm preview` to open the result.
