import type { InfoGroup, InfoRow, ItemEntry } from "@resurviv-wiki/types";
import { copySprite, loadSprite, renderIcon, type Sprite } from "./draw.ts";
import { GameObjectDefs, lootBoxDefs, MapDefs, MapObjectDefs, spriteFile } from "./game.ts";
import { localized, titleCase } from "./names.ts";

const round = (n: number, digits = 2) => String(Number(n.toFixed(digits)));
const pct = (n: number) => `${round(n * 100, 1)}%`;
const secs = (n: number) => `${round(n)}s`;
const link = (id: string) => `[[${id}]]`;

/** Everything a player can get during a match. */
const lootIds = new Set<string>();
for (const map of Object.values(MapDefs)) {
    for (const tier of Object.values(map.lootTable) as any[]) {
        for (const item of tier) if (item.name) lootIds.add(item.name);
    }
}

for (const def of Object.values(GameObjectDefs)) {
    if (def.type !== "role") continue;
    for (const weapon of def.defaultItems?.weapons ?? []) if (weapon?.type) lootIds.add(weapon.type);
}

const sources = new Map<string, string[]>();
const addSource = (id: string, text: string) =>
    sources.set(id, [...new Set([...(sources.get(id) ?? []), text])]);
for (const [id, def] of Object.entries(GameObjectDefs)) {
    if (def.type === "pass") {
        const season = id.replace("pass_survivr", "");
        for (const item of def.items) addSource(item.item, `Season ${season} pass, level ${item.level}`);
    }
}
for (const id of GameObjectDefs.unlock_default.unlocks) addSource(id, "Unlocked by default");
for (const box of Object.values(lootBoxDefs)) {
    for (const pool of Object.values(box.itemPools) as string[][]) {
        for (const id of pool) addSource(id, box.name);
    }
}

function explosionRows(id: string | undefined): InfoRow[] {
    const def = id ? GameObjectDefs[id] : undefined;
    if (!def) return [];
    const rows: InfoRow[] = [];
    if (def.damage) rows.push(["Explosion damage", round(def.damage)]);
    if (def.rad?.max) rows.push(["Explosion radius", `${round(def.rad.min)} – ${round(def.rad.max)}`]);
    if (def.shrapnelCount) rows.push(["Shrapnel", String(def.shrapnelCount)]);
    return rows;
}

function gunInfo(def: any): InfoGroup[] {
    const bullet = GameObjectDefs[def.bulletType];
    const projectile = def.projType ? GameObjectDefs[def.projType] : undefined;
    const damage: InfoRow[] = [];
    if (bullet && !def.projType) {
        const shots = def.fireMode === "burst" ? (def.burstCount ?? 1) : 1;
        const perShot = bullet.damage * def.bulletCount;
        damage.push(
            ["Damage", def.bulletCount > 1 ? `${round(bullet.damage)} × ${def.bulletCount}` : round(bullet.damage)],
            ["Headshot multiplier", `×${round(def.headshotMult)}`],
            ["Obstacle multiplier", `×${round(bullet.obstacleDamage)}`],
            ["Max damage per second", round((perShot * shots) / def.fireDelay, 1)],
            ["Range", round(bullet.distance)],
            ["Bullet speed", round(bullet.speed)],
            ["Falloff", round(bullet.falloff)],
        );
        damage.push(...explosionRows(bullet.onHit));
    }
    damage.push(...explosionRows(projectile?.explosionType));
    return [
        {
            title: "General",
            rows: [
                ["Fire mode", titleCase(def.fireMode)],
                ["Ammo", GameObjectDefs[def.ammo] ? link(def.ammo) : def.ammo],
                ["Magazine", def.ammoInfinite ? "Infinite" : String(def.maxClip)],
                ["Extended magazine", String(def.extendedClip)],
            ],
        },
        { title: "Damage", rows: damage },
        {
            title: "Handling",
            rows: [
                ["Fire delay", secs(def.fireDelay)],
                ["Reload time", secs(def.reloadTime)],
                ["Switch delay", secs(def.switchDelay)],
                ["Spread (still)", `${round(def.shotSpread)}°`],
                ["Spread (moving)", `${round(def.shotSpread + def.moveSpread)}°`],
                ["Speed when equipped", signed(def.speed.equip)],
                ["Speed when firing", signed(def.speed.attack)],
            ],
        },
    ];
}
const signed = (n: number) => (n > 0 ? `+${round(n)}` : round(n));

function meleeInfo(def: any): InfoGroup[] {
    const rows: InfoRow[] = [
        ["Damage", def.attack.damageTimes.length > 1 ? `${round(def.damage)} × ${def.attack.damageTimes.length}` : round(def.damage)],
        ["Obstacle multiplier", `×${round(def.obstacleDamage)}`],
        ["Attack cooldown", secs(def.attack.cooldownTime)],
        ["Reach", round(def.attack.offset.x + def.attack.rad)],
        ["Auto attack", def.autoAttack ? "Yes" : "No"],
        ["Speed when equipped", signed(def.speed.equip)],
    ];
    if (def.cleave) rows.push(["Cleave", "Hits several targets"]);
    if (def.armorPiercing) rows.push(["Armor piercing", "Breaks metal"]);
    if (def.stonePiercing) rows.push(["Stone piercing", "Breaks stone"]);
    if (def.reflectSurface) rows.push(["Deflects bullets", "Yes"]);
    return [{ title: "Combat", rows }];
}

const FULL = 0xffffff;
const at = (sprite: string, x: number, y: number, scale: number, tint = FULL): Sprite => ({
    sprite,
    x,
    y,
    rot: 0,
    sx: scale,
    sy: scale,
    tint,
    alpha: 1,
});

/** The player as the loadout menu shows it, facing down. */
function outfitSprites(def: any): Sprite[] {
    const img = def.skinImg;
    const hands = [
        at(img.handSprite, 14, -12.25, 0.205, img.handTint),
        at(img.handSprite, 14, 12.25, 0.205, img.handTint),
    ];
    const front = img.frontSprite
        ? [at(img.frontSprite, img.frontSpritePos?.x ?? 0, img.frontSpritePos?.y ?? 0, 0.27)]
        : [];
    const backpack = at(img.backpackSprite, -10.25, 0, 0.215, img.backpackTint);
    const base = at(img.baseSprite, 0, 0, 0.25, img.baseTint);
    const layers = img.handsBelowBody
        ? [backpack, ...hands, base, ...front]
        : [backpack, base, ...(img.aboveHand ? [...hands, ...front] : [...front, ...hands])];
    return layers.map((s) => ({ ...s, x: -s.y, y: s.x + 3, rot: Math.PI / 2 }));
}

async function fistSprites(def: any): Promise<Sprite[]> {
    const rot = -Math.PI / 2 + (def.lootImg.rot ?? 0);
    const place = async (sprite: string, x: number): Promise<Sprite> => {
        const loaded = await loadSprite(sprite);
        const scale = 72 / Math.max(loaded?.w ?? 72, loaded?.h ?? 72);
        return { ...at(sprite, x, 0, scale), rot };
    };
    return [await place(def.handSprites.spriteL, -31), await place(def.handSprites.spriteR, 31)];
}

async function icon(id: string, def: any): Promise<string | undefined> {
    const file = `img/items/${id}.webp`;
    if (def.type === "outfit") {
        const prop = def.obstacleType && MapObjectDefs[def.obstacleType]?.img;
        if (prop?.sprite) return renderIcon([at(prop.sprite, 0, 0, 1, prop.tint)], file);
        return renderIcon(outfitSprites(def), file, 256, 72);
    }
    if (def.type === "melee" && def.lootImg.skinLootImg && def.handSprites) {
        return renderIcon(await fistSprites(def), file);
    }
    if (def.type === "ammo") return renderIcon([at(def.lootImg.sprite, 0, 0, 1, def.lootImg.tint)], file, 128);
    if (def.type === "gun_skin") return copySprite(def.worldImg.sprite);
    if (def.type === "role") {
        const helmet = def.defaultItems?.helmet;
        const sprite = [
            def.mapIcon?.alive,
            def.guiImg?.replace(/^.*\/|\.\w+$/g, ""),
            `role-${id}`,
            typeof helmet === "string" ? GameObjectDefs[helmet]?.lootImg?.sprite : undefined,
            "player-star",
        ].find((s) => s && spriteFile(s));
        return copySprite(sprite);
    }
    const sprite = def.lootImg?.sprite ?? def.texture;
    return sprite && sprite !== "none" ? copySprite(sprite) : undefined;
}

type Place = Pick<ItemEntry, "cat" | "group"> & { info: InfoGroup[]; ownable?: boolean };

const AMMO_GROUPS: Record<string, string> = {
    "9mm": "9mm",
    "762mm": "7.62mm",
    "556mm": "5.56mm",
    "12gauge": "12 Gauge",
    "50AE": ".50 AE",
    "308sub": ".308 Subsonic",
    "45acp": ".45 ACP",
};

function roleInfo(def: any): InfoGroup[] {
    const items = def.defaultItems ?? {};
    const rows: InfoRow[] = [];
    const known = (id: unknown): id is string => typeof id === "string" && !!GameObjectDefs[id];
    const perks = (def.perks ?? []).filter(known);
    if (perks.length) rows.push(["Perks", perks.map(link).join(", ")]);
    const weapons = (items.weapons ?? [])
        .map((w: any) => (typeof w === "function" ? undefined : w?.type))
        .filter(known);
    if (weapons.length) rows.push(["Weapons", weapons.map(link).join(", ")]);
    for (const slot of ["helmet", "chest", "backpack", "outfit"]) {
        if (known(items[slot])) rows.push([titleCase(slot), link(items[slot])]);
    }
    return rows.length ? [{ title: "Loadout", rows }] : [];
}

function classify(id: string, def: any): Place | undefined {
    const rows = (title: string, list: InfoRow[]): InfoGroup[] => [{ title, rows: list }];
    switch (def.type) {
        case "gun":
            if (id === "mod_abuse") return undefined; // Admin tool, not part of the game.
            return { cat: "guns", group: AMMO_GROUPS[def.ammo] ?? "Special", info: gunInfo(def) };
        case "melee": {
            const skin = def.rarity !== undefined;
            if (!skin && !lootIds.has(id)) return undefined;
            return { cat: "melee", group: skin ? "Melee Skins" : "Weapons", info: meleeInfo(def), ownable: skin };
        }
        case "throwable":
            if (!lootIds.has(id)) return undefined;
            return {
                cat: "throwables",
                group: "Throwables",
                info: rows("Stats", [
                    ["Fuse time", def.fuseTime > 100 ? "None" : secs(def.fuseTime)],
                    ["Cookable", def.cookable ? "Yes" : "No"],
                    ["Explodes on impact", def.explodeOnImpact ? "Yes" : "No"],
                    ["Throw speed", round(def.throwPhysics.speed)],
                    ...explosionRows(def.explosionType),
                ]),
            };
        case "heal":
            return {
                cat: "healing",
                group: "Healing",
                info: rows("Stats", [
                    ["Heals", round(def.heal)],
                    ["Heals up to", round(def.maxHeal)],
                    ["Use time", secs(def.useTime)],
                ]),
            };
        case "boost":
            return {
                cat: "healing",
                group: "Adrenaline",
                info: rows("Stats", [
                    ["Adrenaline", round(def.boost)],
                    ["Use time", secs(def.useTime)],
                ]),
            };
        case "helmet":
        case "chest": {
            const list: InfoRow[] = [
                ["Level", String(def.level)],
                ["Damage reduction", pct(def.damageReduction)],
            ];
            if (def.perk) list.push(["Perk", link(def.perk)]);
            return { cat: "gear", group: def.type === "helmet" ? "Helmets" : "Vests", info: rows("Stats", list) };
        }
        case "backpack":
            return { cat: "gear", group: "Backpacks", info: rows("Stats", [["Level", String(def.level)]]) };
        case "scope":
            return { cat: "gear", group: "Scopes", info: rows("Stats", [["Zoom", `${def.level}x`]]) };
        case "ammo":
            return { cat: "ammo", group: "Ammo", info: rows("Stats", [["Smallest stack", String(def.minStackSize)]]) };
        case "perk":
            return { cat: "perks", group: "Perks", info: [] };
        case "role":
            return { cat: "roles", group: "Roles", info: roleInfo(def) };
        case "outfit": {
            const list: InfoRow[] = [["Dropped on death", def.noDropOnDeath || def.noDrop ? "No" : "Yes"]];
            if (def.obstacleType) list.push(["Disguise", link(def.obstacleType)]);
            if (def.progressive) {
                list.push(["Stage", String(def.progressive.stage)], ["Kills needed", String(def.progressive.requiredKills)]);
            }
            return {
                cat: "skins",
                group: def.obstacleType || def.ghillie ? "Disguises" : "Outfits",
                info: rows("Details", list),
                ownable: true,
            };
        }
        case "gun_skin":
            return {
                cat: "cosmetics",
                group: "Gun Skins",
                info: rows("Details", [["Weapon", link(def.gunType)]]),
                ownable: true,
            };
        case "emote":
            if (def.noCustom || def.teamOnly) return undefined;
            return { cat: "emotes", group: "Emotes", info: [], ownable: true };
        case "crosshair":
            return { cat: "cosmetics", group: "Crosshairs", info: [], ownable: true };
        case "death_effect":
            return { cat: "cosmetics", group: "Death Effects", info: [], ownable: true };
        case "heal_effect":
        case "boost_effect":
            return { cat: "cosmetics", group: "Heal & Boost Effects", info: [], ownable: true };
        default:
            return undefined;
    }
}

export async function extractItems(): Promise<ItemEntry[]> {
    const entries = await Promise.all(
        Object.entries(GameObjectDefs).map(async ([id, def]): Promise<ItemEntry | undefined> => {
            const place = classify(id, def);
            if (!place) return undefined;
            const img = (await icon(id, def)) ?? "";
            // An emote is its picture; without one there is nothing to document.
            if (def.type === "emote" && !img) return undefined;
            const name = def.name || localized(id) || titleCase(id.replace(/^(emote|outfit)_?/, ""));
            const stage = def.progressive?.stage > 1 ? ` (Stage ${def.progressive.stage})` : "";
            const related =
                def.type === "gun"
                    ? Object.keys(GameObjectDefs).filter((k) => GameObjectDefs[k].gunType === id)
                    : [];
            if (def.dualWieldType) related.unshift(def.dualWieldType);
            return {
                id,
                name: name + stage,
                img,
                ...place,
                ...(def.rarity !== undefined && { rarity: def.rarity }),
                ...(def.lore && { lore: def.lore }),
                ...(sources.has(id) && { sources: sources.get(id) }),
                ...(related.length && { related }),
            };
        }),
    );
    return entries.filter((e) => e !== undefined);
}
