import type {
    BuildingEntry,
    Category,
    Entry,
    LootData,
    MapImage,
    ModeEntry,
    ObstacleEntry,
    SourceData,
    WikiData,
} from "@resurviv-wiki/types";

export const CATEGORIES: { id: Category; name: string; blurb: string; icon: string }[] = [
    { id: "buildings", name: "Buildings", blurb: "Roofs, interiors and basements", icon: "mansion_structure_01" },
    { id: "skins", name: "Skins", blurb: "Every outfit and who holds it", icon: "outfitArchmage" },
    { id: "guns", name: "Guns", blurb: "Damage, reload and spread", icon: "ak47" },
    { id: "melee", name: "Melee", blurb: "Weapons and their skins", icon: "katana" },
    { id: "throwables", name: "Throwables", blurb: "Grenades and other things to throw", icon: "frag" },
    { id: "healing", name: "Healing", blurb: "Medical items and adrenaline", icon: "healthkit" },
    { id: "gear", name: "Gear", blurb: "Helmets, vests, packs and scopes", icon: "helmet03" },
    { id: "ammo", name: "Ammo", blurb: "Every ammunition type", icon: "762mm" },
    { id: "perks", name: "Perks", blurb: "What each perk does", icon: "leadership" },
    { id: "streaks", name: "Streak Perks", blurb: "Pick one in your loadout and deal damage to charge it, then activate it. They do not work in battle royale modes or Gun Game", icon: "streak_rapid_fire" },
    { id: "roles", name: "Roles", blurb: "Special roles and their loadouts", icon: "medic" },
    { id: "obstacles", name: "Obstacles", blurb: "Crates, trees, furniture and drops", icon: "crate_01" },
    { id: "emotes", name: "Emotes", blurb: "The full emote collection", icon: "emote_happyface" },
    { id: "cosmetics", name: "Cosmetics", blurb: "Everything that changes how you look. Pick a type to see them all", icon: "mosin_gilded" },
    { id: "modes", name: "Game Modes", blurb: "Maps, spawns and loot tables", icon: "mode-br_main" },
];

export const RARITIES = ["Stock", "Common", "Uncommon", "Rare", "Epic", "Mythic", "Legendary"];

export let wiki: WikiData;
const byId = new Map<string, Entry>();

export async function loadWiki() {
    const res = await fetch("./data/wiki.json");
    if (!res.ok) throw new Error(`wiki.json: ${res.status}`);
    wiki = await res.json();
    for (const entry of wiki.entries) byId.set(entry.id, entry);
}

let lootPromise: Promise<LootData> | undefined;
export function loadLoot(): Promise<LootData> {
    lootPromise ??= fetch("./data/loot.json").then((res) => {
        if (!res.ok) throw new Error(`loot.json: ${res.status}`);
        return res.json();
    });
    lootPromise.catch(() => (lootPromise = undefined));
    return lootPromise;
}

let sourcesPromise: Promise<SourceData> | undefined;
export function loadSources(): Promise<SourceData> {
    sourcesPromise ??= fetch("./data/sources.json").then((res) => {
        if (!res.ok) throw new Error(`sources.json: ${res.status}`);
        return res.json();
    });
    sourcesPromise.catch(() => (sourcesPromise = undefined));
    return sourcesPromise;
}

/** Finds a page by its own id or by the id of anything it documents. */
export const find = (id: string): Entry | undefined => byId.get(id) ?? byId.get(wiki.aliases[id]);

export const mapImage = (key: string): MapImage | undefined => wiki.maps[key];

export const inCategory = <T extends Entry = Entry>(cat: Category) =>
    wiki.entries.filter((e) => e.cat === cat) as T[];

export const categoryName = (cat: Category) => CATEGORIES.find((c) => c.id === cat)!.name;

export function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
    const groups = new Map<string, T[]>();
    for (const item of items) {
        const k = key(item);
        const list = groups.get(k);
        if (list) list.push(item);
        else groups.set(k, [item]);
    }
    return groups;
}

export const modeKey = (mode: ModeEntry) => mode.id.slice("mode-".length);
export const modes = () => inCategory<ModeEntry>("modes");
export const PRIVATE_LOBBY = "Private Lobby";

export interface CosmeticKind {
    name: string;
    cat: Category;
    /** Group within the category. Missing when it covers the whole category. */
    group?: string;
    /** The game's own loadout or market icon for it, under `img/game`. */
    icon: string;
}
export const COSMETICS: CosmeticKind[] = [
    { name: "Skins", cat: "skins", icon: "loadout-outfit" },
    { name: "Melee Skins", cat: "melee", group: "Melee Skins", icon: "loadout-melee" },
    { name: "Gun Skins", cat: "cosmetics", group: "Gun Skins", icon: "loot-weapon-mosin" },
    { name: "Emotes", cat: "emotes", icon: "loadout-emote" },
    { name: "Heal Effects", cat: "cosmetics", group: "Heal Effects", icon: "loadout-heal" },
    { name: "Adrenaline Effects", cat: "cosmetics", group: "Adrenaline Effects", icon: "loadout-boost" },
    { name: "Death Effects", cat: "cosmetics", group: "Death Effects", icon: "loadout-kill-icon" },
    { name: "Crosshairs", cat: "cosmetics", group: "Crosshairs", icon: "loadout-crosshair" },
];
export const cosmeticUrl = ({ cat, group }: CosmeticKind) =>
    group ? `#/group/${cat}/${encodeURIComponent(group)}` : `#/${cat}`;
export const cosmeticEntries = ({ cat, group }: CosmeticKind) =>
    inCategory(cat).filter((e) => !group || e.group === group);

/** Modes with loot tables of their own, rather than another map's or the host's choice. */
export const lootModes = () => modes().filter((m) => m.map === modeKey(m));

/** Buildings whose contents include any of the given ids. */
export function buildingsWith(ids: Set<string>): BuildingEntry[] {
    return inCategory<BuildingEntry>("buildings").filter((b) =>
        b.variants.some((v) => v.contents.some(([id]) => ids.has(id))),
    );
}

export const obstaclesWithTier = (tiers: Set<string>) =>
    inCategory<ObstacleEntry>("obstacles").filter((o) => o.loot.some((l) => l.tier && tiers.has(l.tier)));

/** Chance that one roll of a tier ends up as each item, with nested tiers resolved. */
export function flattenTier(
    table: LootData[string],
    tier: string,
    depth = 0,
): Map<string, number> {
    const chances = new Map<string, number>();
    const rows = table[tier] ?? [];
    const total = rows.reduce((sum, [, , weight]) => sum + weight, 0);
    if (!total || depth > 6) return chances;
    for (const [id, , weight] of rows) {
        const p = weight / total;
        const parts = table[id] ? flattenTier(table, id, depth + 1) : new Map([[id, 1]]);
        for (const [item, chance] of parts) chances.set(item, (chances.get(item) ?? 0) + chance * p);
    }
    return chances;
}
