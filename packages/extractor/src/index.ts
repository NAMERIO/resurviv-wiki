import fs from "node:fs";
import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import sharp from "sharp";
import type { Release, WikiData } from "@resurviv-wiki/types";
import { renderBanner } from "./banner.ts";
import { extractBuildings, reachableTypes } from "./buildings.ts";
import { copySprite, missingSprites, saveWebp } from "./draw.ts";
import { GameConfig, GameObjectDefs, gameDir, gameVersion, MapDefs, outDir } from "./game.ts";
import { renderPlayer } from "./held.ts";
import { extractBundles, extractCrates, extractItems, extractPasses, streakEffects } from "./items.ts";
import { renderMaps } from "./maps.ts";
import { missingSounds } from "./sounds.ts";
import { extractSources } from "./sources.ts";
import { titleCase } from "./names.ts";
import { extractLoot, extractModes, extractObstacles } from "./world.ts";

console.time("extract");
for (const dir of ["img", "data", "audio"]) fs.rmSync(path.join(outDir, dir), { recursive: true, force: true });

const reachable = new Map(Object.keys(MapDefs).map((map) => [map, reachableTypes(map)]));
const used = new Set([...reachable.values()].flatMap((set) => [...set]));
for (const def of Object.values(GameObjectDefs)) if (def.obstacleType) used.add(def.obstacleType);

const [items, obstacles, buildings] = await Promise.all([
    extractItems(),
    extractObstacles(used),
    extractBuildings(reachable),
]);
const modes = extractModes();

const reductions = (slot: string) => [
    0,
    ...[1, 2, 3, 4].map((level): number => GameObjectDefs[`${slot}0${level}`].damageReduction),
];

const data: WikiData = {
    gameVersion,
    passes: extractPasses(),
    maps: await renderMaps(),
    crates: extractCrates(),
    bundles: extractBundles(),
    armor: {
        vests: reductions("chest"),
        helmets: reductions("helmet"),
        helmetBodyShare: 0.3, // Written inline in the game server's Player.damage.
        headshotChance: GameConfig.player.headshotChance,
        health: GameConfig.player.health,
    },
    entries: [...items, ...buildings.entries, ...obstacles, ...modes],
    aliases: { ...buildings.aliases, ...streakEffects },
};

const names = new Set<string>();
for (const entry of data.entries) {
    if (names.has(`${entry.cat}/${entry.name}`)) {
        entry.name += ` (${titleCase(entry.id.replace(/^(outfit|emote_)/, ""))})`;
    }
    names.add(`${entry.cat}/${entry.name}`);
}

const seen = new Set<string>();
for (const entry of data.entries) {
    if (seen.has(entry.id)) throw new Error(`Duplicate page id: ${entry.id}`);
    seen.add(entry.id);
}

fs.mkdirSync(path.join(outDir, "data"), { recursive: true });
fs.writeFileSync(path.join(outDir, "data/wiki.json"), JSON.stringify(data));
fs.writeFileSync(path.join(outDir, "data/loot.json"), JSON.stringify(extractLoot()));

fs.writeFileSync(path.join(outDir, "data/sources.json"), JSON.stringify(extractSources(data.entries)));

const site = path.join(outDir, "img/site");
fs.mkdirSync(site, { recursive: true });
const pub = path.join(gameDir, "client/public");
fs.copyFileSync(path.join(pub, "img/resurviv_logo_full.png"), path.join(site, "logo.png"));
fs.copyFileSync(path.join(pub, "img/main_splash.png"), path.join(site, "splash.png"));
await sharp(path.join(outDir, "img/obstacles/tree_01.webp")).resize(64).png().toFile(path.join(outDir, "favicon.png"));
// What dead players leave behind. Another image shares its name, so it is not copied like the rest.
fs.copyFileSync(path.join(pub, "img/gui/skull.svg"), path.join(site, "corpse.svg"));
fs.copyFileSync(path.join(pub, "attribution.txt"), path.join(outDir, "attribution.txt"));
for (const weight of [400, 700]) {
    const font = `roboto-condensed-latin-${weight}-normal.woff2`;
    fs.copyFileSync(path.join(pub, "fonts", font), path.join(site, font));
}

// Icon for bundles: the skins of one, grouped with the last in front.
const group = createCanvas(256, 256);
for (const [id, x, y, size] of [["outfitSasuke", 0, 0, 150], ["outfitSakura", 106, 0, 150], ["outfitNaruto", 43, 86, 170]] as const) {
    group.getContext("2d").drawImage(await loadImage(path.join(outDir, `img/items/${id}.webp`)), x, y, size, size);
}
await saveWebp(group, "img/site/bundle.webp", 90);
await renderBanner();
await renderPlayer();

// Icons the site's own chrome and home page use.
for (const sprite of [
    "loot-weapon-m9-dual", "news", "loot-pack-02",
    "loot-medical-bandage", "loadout-outfit", "face-thinking", "star",
    "currency-potato-sack", "icon_github", "icon_kofi",
    "loadout-melee", "loot-weapon-mosin", "loadout-emote", "loadout-heal", "loadout-boost", "loadout-kill-icon", "loadout-crosshair",
]) {
    copySprite(sprite);
}

const changelog = fs.readFileSync(path.join(pub, "changelogRec.html"), "utf8");
const releases: Release[] = [...changelog.matchAll(/^## \[([\d.]+)\] - (.+)$([\s\S]*?)(?=^## |<\/pre>)/gm)].map(
    ([, version, date, body]) => ({
        version,
        date: date.trim(),
        lines: decodeEntities(body).split("\n").map((line) => line.trim()).filter(Boolean),
    }),
);
fs.writeFileSync(path.join(outDir, "data/changelog.json"), JSON.stringify(releases));

function decodeEntities(text: string) {
    return text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

const count: Record<string, number> = {};
for (const entry of data.entries) count[entry.cat] = (count[entry.cat] ?? 0) + 1;
console.log(count);
console.log("no image:", data.entries.filter((e) => !e.img).map((e) => e.id).join(" ") || "none");
console.log("missing sprites:", [...missingSprites].join(" ") || "none");
console.log("missing sounds:", [...missingSounds].join(" ") || "none");
console.timeEnd("extract");
// The game server code leaves timers running.
process.exit(0);
