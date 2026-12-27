import type { InfoRow, LootData, ModeEntry, ObstacleEntry } from "@resurviv-wiki/types";
import { copySprite, renderIcon } from "./draw.ts";
import { imgPath, MapDefs, MapObjectDefs, spriteFile } from "./game.ts";
import { localized, modeName, splitVariant, titleCase, variantSuffixes } from "./names.ts";
import { extractPrivateModes } from "./privateModes.ts";
import fs from "node:fs";

const OBSTACLE_GROUPS: [RegExp, string][] = [
    [/crate|^case_|^chest_|airdrop|class_shell|deposit_box|locker|safe_/, "Crates & Containers"],
    [/^(tree|bush|brush|cactus|woodpile|potato_|pumpkin|squash|egg_|planter|pot_)/, "Plants & Nature"],
    [/^(stone|barrel|silo|propane|vat_|power_box|sandbags|bollard|tire|wheel)/, "Rocks & Barrels"],
    [/^(gun_mount|control_panel|switch|recorder|screen|statue|among_us|ctf_|plant_bomb)/, "Mounts & Mechanisms"],
];

export async function extractObstacles(used: Set<string>): Promise<ObstacleEntry[]> {
    const ids = Object.keys(MapObjectDefs).filter((id) => {
        const def = MapObjectDefs[id];
        const sprite = def.img?.sprite;
        return (
            def.type === "obstacle" && used.has(id) && !def.isWall && !def.isWindow && !def.door &&
            sprite && sprite !== "none" && spriteFile(sprite)
        );
    });
    return Promise.all(
        ids.map(async (id): Promise<ObstacleEntry> => {
            const def = MapObjectDefs[id];
            const [base, suffix] = splitVariant(id);
            const label = suffix ? ` (${variantSuffixes[suffix][0]})` : "";
            const rows: InfoRow[] = [
                ["Health", def.destructible ? String(def.health) : "Indestructible"],
                ["Blocks movement", def.collidable ? "Yes" : "No"],
                ["Reflects bullets", def.reflectBullets ? "Yes" : "No"],
            ];
            if (def.armorPlated) rows.push(["Armor plated", "Needs armor piercing melee"]);
            if (def.stonePlated) rows.push(["Stone plated", "Needs stone piercing melee"]);
            if (def.explosion) rows.push(["Explodes", "Yes"]);
            if (def.button) rows.push(["Interactive", "Yes"]);
            rows.push(["Game ID", id]);
            const img = await renderIcon(
                [{ sprite: def.img.sprite, x: 0, y: 0, rot: 0, sx: def.img.mirrorX ? -1 : 1, sy: def.img.mirrorY ? -1 : 1, tint: def.img.tint ?? 0xffffff, alpha: 1 }],
                `img/obstacles/${id}.webp`,
                192,
            );
            return {
                id,
                cat: "obstacles",
                group: OBSTACLE_GROUPS.find(([re]) => re.test(id))?.[1] ?? "Furniture & Props",
                // In-game prompts read "a barrel"; as a page title that becomes "Barrel".
                name: titleCase(localized(id)?.replace(/^(an?|the) /i, "") ?? base) + label,
                img: img ?? "",
                info: [{ title: "Stats", rows }],
                loot: def.loot.map((l: any) => ({
                    ...(l.tier ? { tier: l.tier } : { type: l.type }),
                    min: l.min ?? l.count ?? 1,
                    max: l.max ?? l.count ?? 1,
                })),
            };
        }),
    );
}

export function extractModes(): ModeEntry[] {
    const maps = Object.entries(MapDefs).map(([key, def]): ModeEntry => {
        const { gameMode, mapGen, gameConfig, desc } = def;
        const rows: InfoRow[] = [
            ["Max players", String(gameMode.maxPlayers)],
            ["Map size", `${mapGen.map.baseWidth} × ${mapGen.map.baseHeight}`],
            ["Kill leader", gameMode.killLeaderEnabled ? "Yes" : "No"],
        ];
        const planes = gameConfig.planes.timings;
        const count = (type: number) => planes.filter((p: any) => p.options.type === type).length;
        rows.push(["Scheduled airdrops", String(count(0))]);
        if (count(1)) rows.push(["Airstrikes", String(count(1))]);
        if (mapGen.places.length) {
            rows.push(["Places", mapGen.places.map((p: any) => p.name).join(", ")]);
        }
        const spawns = new Map<string, string>();
        for (const [id, n] of Object.entries<any>(mapGen.fixedSpawns[0] ?? {})) {
            const amount =
                typeof n === "number" ? `×${n}`
                : "odds" in n ? `${Math.round(n.odds * 100)}% chance`
                : n.small === n.large ? `×${n.small}` : `×${n.small}–${n.large}`;
            spawns.set(id, amount);
        }
        for (const id of Object.keys(mapGen.densitySpawns[0] ?? {})) {
            if (!spawns.has(id)) spawns.set(id, "Scattered");
        }
        const icon = desc.icon?.replace(/^img\//, "");
        const sprite = icon && fs.existsSync(imgPath(icon)) ? icon.replace(/^.*\/|\.\w+$/g, "") : "player-star";
        return {
            id: `mode-${key}`,
            cat: "modes",
            group: key.startsWith("br_") || key === "birthday" || key === "beach" ? "Battle Royale" : "Deathmatch",
            name: modeName(key, desc.name),
            img: copySprite(sprite) ?? "",
            info: [{ title: "Match", rows }],
            map: key,
            spawns: [...spawns],
            randomSpawns: mapGen.randomSpawns.map((r: any) => ({ choose: r.choose, from: r.spawns })),
        };
    });
    const lobby = extractPrivateModes(maps);
    const lobbyIds = new Set(lobby.map((m) => m.id));
    return [...maps.filter((m) => !lobbyIds.has(m.id)), ...lobby];
}

export function extractLoot(): LootData {
    return Object.fromEntries(
        Object.entries(MapDefs).map(([key, def]) => [
            key,
            Object.fromEntries(
                Object.entries<any[]>(def.lootTable).map(([tier, items]) => [
                    tier,
                    items.map((i): [string, number, number] => [i.name, i.count, i.weight]),
                ]),
            ),
        ]),
    );
}
