import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { Entry, SourceData } from "@resurviv-wiki/types";
import { buildingSprites } from "./buildings.ts";
import { GameObjectDefs, gameDir, MapObjectDefs, soundPaths, spriteFile } from "./game.ts";

const REPO = "https://github.com/NAMERIO/resurviv";
const PUBLIC = "client/public";

const git = (...args: string[]) => execFileSync("git", ["-C", gameDir, ...args], { encoding: "utf8", maxBuffer: 1 << 26 }).trim();
const read = (file: string) => fs.readFileSync(path.join(gameDir, file), "utf8");
/** Only files in the repo can be linked to. */
const tracked = new Set(git("ls-files", "client/public", "shared", "server").split("\n"));

/** Top level keys of a file's definitions -> link to their line. */
function definitions(...files: string[]): Map<string, string> {
    const found = new Map<string, string>();
    for (const file of files) {
        read(file).split(/\r?\n/).forEach((line, i) => {
            const id = /^ {4}"?([\w-]+)"?: *(?:[\w.]*(?:<.*>)?\(|\{|$)/.exec(line)?.[1];
            if (id && !found.has(id)) found.set(id, `${file}#L${i + 1}`);
        });
    }
    return found;
}

const itemDir = "shared/defs/gameObjects";
const itemCode = definitions(
    ...["gun", "gunSkin", "melee", "throwable", "gear", "outfit", "emote", "perk", "role", "damageStreak", "crosshair", "deathEffect", "healEffect"]
        .map((name) => `${itemDir}/${name}Defs.ts`),
);
const objectCode = definitions("shared/defs/mapObjectDefs.ts");
const lobbyCode = definitions("shared/defs/miniGame.ts");

/** Map key -> the file that defines it, read from the imports of mapDefs.ts. */
const mapCode = new Map<string, string>();
{
    const source = read("shared/defs/mapDefs.ts");
    const imports = new Map<string, string>();
    for (const [, names, from] of source.matchAll(/import \{([^}]+)\} from "([^"]+)"/g)) {
        const file = `${path.posix.join("shared/defs", from)}.ts`;
        for (const name of names.split(",")) imports.set(name.trim().split(" as ").at(-1)!, file);
    }
    for (const [, key, name] of source.matchAll(/^ {4}(\w+): (\w+),$/gm)) {
        const file = imports.get(name);
        if (file) mapCode.set(key, file);
    }
}

function strings(value: unknown, seen = new Set<unknown>()): string[] {
    if (typeof value === "string") return [value];
    if (!value || typeof value !== "object" || seen.has(value)) return [];
    seen.add(value);
    return Object.values(value).flatMap((v) => strings(v, seen));
}

const imageFile = (sprite: string) => {
    const file = spriteFile(sprite);
    return file && `${PUBLIC}/img/${file}`;
};

/** Images and sounds a definition names. */
const defFiles = (def: any) => [
    ...strings(def).filter((s) => s.endsWith(".img")).map(imageFile),
    ...strings(def?.sound).map((s) => soundPaths[s] && `${PUBLIC}/${soundPaths[s]}`),
];

/** Game files the wiki shows unchanged, or for sounds maybe louder and as WAV. */
const copiedFiles = (entry: Entry) =>
    strings(entry).map((s) => {
        if (s.startsWith("img/game/")) return imageFile(path.basename(s).replace(/\.\w+$/, ""));
        if (s.startsWith("audio/")) return `${PUBLIC}/${s.replace(/\.wav$/, ".mp3")}`;
    });

/** Links to the game's own files behind each page. Building variants each have their own list. */
export function extractSources(entries: Entry[]): SourceData {
    const files: string[] = [];
    const index = new Map<string, number>();
    const pages: SourceData["pages"] = {};
    const add = (id: string, list: (string | undefined)[]) => {
        const known = [...new Set(list)].filter((f) => f !== undefined && tracked.has(f.replace(/#.*$/, ""))) as string[];
        if (!known.length) return;
        pages[id] = known.sort().map((file) => {
            if (!index.has(file)) index.set(file, files.push(file) - 1);
            return index.get(file)!;
        });
    };
    for (const entry of entries) {
        if (entry.cat === "buildings") {
            for (const v of entry.variants) {
                const layers = (MapObjectDefs[v.id].layers ?? []).map((l: any) => objectCode.get(l.type));
                add(v.id, [objectCode.get(v.id), ...layers, ...buildingSprites(v.id, v.modes).map(imageFile)]);
            }
        } else if (entry.cat === "obstacles") {
            add(entry.id, [objectCode.get(entry.id), ...defFiles(MapObjectDefs[entry.id])]);
        } else if (entry.cat === "modes") {
            const key = entry.id.replace(/^mode-/, "");
            add(entry.id, [entry.about && lobbyCode.get(key), entry.map && mapCode.get(entry.map), ...copiedFiles(entry)]);
        } else {
            const def = GameObjectDefs[entry.id];
            const prop = def.obstacleType && MapObjectDefs[def.obstacleType];
            // The Ascendant outfits are made in a loop, so they have no line of their own.
            const code = itemCode.get(entry.id) ?? (def.type === "outfit" ? `${itemDir}/outfitDefs.ts` : undefined);
            add(entry.id, [code, ...defFiles(def), ...(prop ? defFiles({ img: prop.img }) : []), ...copiedFiles(entry)]);
        }
    }
    // A commit GitHub has, so links and line numbers keep working as the game changes.
    const commit = git("merge-base", "HEAD", "origin/HEAD");
    return { base: `${REPO}/blob/${commit}/`, files, pages };
}
