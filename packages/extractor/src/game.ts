import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const repoRoot = path.resolve(import.meta.dirname, "../../..");
export const gameDir = path.resolve(process.env.GAME_DIR ?? path.join(repoRoot, "../resurviv"));
export const outDir = path.join(repoRoot, "apps/wiki/public");

if (!fs.existsSync(path.join(gameDir, "shared/defs/mapObjectDefs.ts"))) {
    throw new Error(`No resurviv checkout at ${gameDir}. Set GAME_DIR to its path.`);
}

const load = (file: string) => import(pathToFileURL(path.join(gameDir, file)).href);

// The game rolls and remembers some building sizes as it loads. Seeding that keeps the example maps
// the same on every run.
Math.random = (await load("shared/utils/util.ts")).util.seededRand(1);

// The game's defs live in another repo, so their types are not available here.
type Defs = Record<string, any>;

export const MapObjectDefs: Defs = (await load("shared/defs/mapObjectDefs.ts")).MapObjectDefs;
export const GameObjectDefs: Defs = (await load("shared/defs/gameObjectDefs.ts")).GameObjectDefs;
export const MapDefs: Defs = Object.fromEntries(
    Object.entries((await load("shared/defs/mapDefs.ts")).MapDefs as Defs).filter(
        ([key]) => !key.startsWith("test_"),
    ),
);
export const bundleDefs: Defs = (await load("shared/defs/gameObjects/featuredBundleDefs.ts")).FeaturedBundleDefs;
export const lootBoxDefs: Defs = (await load("shared/defs/gameObjects/lootBoxDefs.ts")).lootBoxDefs;

const lobby = await load("shared/defs/miniGame.ts");
const gunGame = await load("shared/deathmatch/gunGame.ts");
const lobbyServer = await load("server/src/game/privateLobbyMiniGames.ts");
export const privateLobby = {
    defs: lobby.PrivateLobbyMiniGameDefs as Defs,
    settings: lobbyServer as Defs,
    mapName: lobbyServer.getPrivateLobbyMiniGameMapName as (id: string) => string | undefined,
    gunGameWeapons: [...gunGame.GunGameWeapons] as string[],
    gunGameRespawn: gunGame.GunGameRespawnSeconds as number,
    firstTo: (await load("shared/deathmatch/rounds.ts")).DeathmatchFirstToOptions as number[],
    lobby: {
        freeForAll: lobby.FreeForAllLobbyCapacity as number,
        maxTeams: lobby.MaxDeathmatchTeamCount as number,
        maxZoneTeams: lobby.MaxZoneDeathmatchTeamCount as number,
        impostors: lobby.AmongUsImpostorCounts as number[],
        dominationPoints: MapDefs.capture_the_flag.gameMode.captureTheFlag.dominationLocations.length as number,
    },
};
export const currentPass: string = (await load("shared/defs/gameObjects/passDefs.ts")).CurrentPassType;

export const streaks: Defs = await load("shared/defs/gameObjects/damageStreakDefs.ts");

export const GameConfig: Defs = (await load("shared/gameConfig.ts")).GameConfig;

export const mapTools: Defs = {
    collider: (await load("shared/utils/collider.ts")).collider,
    mapHelpers: (await load("shared/utils/mapHelpers.ts")).mapHelpers,
    math: (await load("shared/utils/math.ts")).math,
    util: (await load("shared/utils/util.ts")).util,
    generateJaggedAabbPoints: (await load("shared/utils/terrainGen.ts")).generateJaggedAabbPoints,
};

const { Config } = await load("server/src/config.ts");
// The server posts every map it generates to this Discord webhook.
if (Config.webhooks) Config.webhooks.mapGeneration = "";
Object.assign(Config.logging, { debugLogs: false, infoLogs: false });
const { Game } = await load("server/src/game/game.ts");

/** Runs the game server's map generator. `failed` counts the objects it found no room for. */
function generateSeed(mapName: string, seed: number) {
    const { random } = Math;
    const { log } = console;
    let failed = 0;
    Math.random = mapTools.util.seededRand(seed);
    console.log = () => failed++;
    try {
        const game = new Game("wiki", { mapName, teamMode: 1 }, () => {}, () => {});
        game.logger.warn = (message: string) => {
            if (message === "Failed to spawn") failed++;
        };
        game.map.init(seed);
        return { msg: game.map.msg, terrain: game.map.terrain, failed };
    } finally {
        Math.random = random;
        console.log = log;
    }
}

const MAP_SEEDS = 6;
/** Generates an example of a map, picking the seed that left the fewest objects out. */
export function generateMap(mapName: string): { msg: any; terrain: any; failed: number } {
    let best = generateSeed(mapName, 1);
    for (let seed = 2; seed <= MAP_SEEDS && best.failed; seed++) {
        const next = generateSeed(mapName, seed);
        if (next.failed < best.failed) best = next;
    }
    return best;
}

const anim = await load("client/src/animData.ts");
type Point = { x: number; y: number };
/** Where a player's hands are in each pose, relative to the body and facing right. */
export const handPositions = (pose: string): { left: Point; right: Point } => {
    const bones = anim.IdlePoses[pose];
    return { left: bones[anim.Bones.HandL].pivot, right: bones[anim.Bones.HandR].pivot };
};

const { Sounds } = (await load("client/src/soundDefs.ts")).default as { Sounds: Record<string, Defs> };
/** Sound name used by defs -> file under `client/public`. */
export const soundPaths: Record<string, string> = Object.fromEntries(
    Object.values(Sounds).flatMap((list) => Object.entries(list).map(([name, def]) => [name, def.path])),
);

const atlas = await load("client/atlas-builder/atlasDefs.ts");
/** Scale the game's atlas builder bakes into a sprite, by path under `img/`. */
export const scaledSprites: Record<string, number> = atlas.scaledSprites;

export const strings: Record<string, string> = JSON.parse(
    fs.readFileSync(path.join(gameDir, "client/src/en.json"), "utf8"),
);
export const gameVersion: string = JSON.parse(
    fs.readFileSync(path.join(gameDir, "package.json"), "utf8"),
).version;

const imgDir = path.join(gameDir, "client/public/img");
const spriteFiles = new Map<string, string>();
for (const file of fs.readdirSync(imgDir, { recursive: true, encoding: "utf8" })) {
    if (/\.(svg|png)$/.test(file)) {
        const name = path.basename(file).replace(/\.\w+$/, "");
        if (!spriteFiles.has(name) || file.endsWith(".svg")) {
            spriteFiles.set(name, file.replaceAll("\\", "/"));
        }
    }
}

/** `foo.img` -> `map/foo.svg`, or undefined when the game has no such file. */
export function spriteFile(sprite: string) {
    return spriteFiles.get(sprite.replace(/\.img$/, ""));
}

export const imgPath = (file: string) => path.join(imgDir, file);
