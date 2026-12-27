/** Categories double as the first segment of a page's URL: `#/<cat>/<id>`. */
export type Category =
    | "guns"
    | "melee"
    | "throwables"
    | "healing"
    | "gear"
    | "ammo"
    | "perks"
    | "roles"
    | "skins"
    | "emotes"
    | "cosmetics"
    | "buildings"
    | "obstacles"
    | "modes";

/** `[label, value]`. Values may contain wiki links: `[[id]]` or `[[id|text]]`. */
export type InfoRow = [label: string, value: string];

export interface InfoGroup {
    title: string;
    rows: InfoRow[];
}

export interface EntryBase {
    id: string;
    cat: Category;
    /** Sub-heading used to group a category page, e.g. "Bunkers" or "Outfit". */
    group: string;
    name: string;
    /** Path relative to the site root. */
    img: string;
    rarity?: number;
    lore?: string;
    info: InfoGroup[];
}

export interface ItemEntry extends EntryBase {
    cat: Exclude<Category, "buildings" | "obstacles" | "modes">;
    /** Owned by accounts, so the page shows a holders list from the game's API. */
    ownable?: boolean;
    /** How the item is obtained outside of map loot. */
    sources?: string[];
    /** Other entries belonging together, e.g. the skins of a weapon. */
    related?: string[];
}

export interface BuildingView {
    label: string;
    src: string;
    w: number;
    h: number;
}

export interface BuildingVariant {
    id: string;
    label: string;
    views: BuildingView[];
    /** Map keys this variant can spawn in; a mode page id is `mode-<key>`. */
    modes: string[];
    /** `[id, min, max]` for obstacles, nested buildings and `tier_*` floor loot. */
    contents: [id: string, min: number, max: number][];
    info: InfoRow[];
}

export interface BuildingEntry extends EntryBase {
    cat: "buildings";
    variants: BuildingVariant[];
}

export interface ObstacleLoot {
    tier?: string;
    type?: string;
    min: number;
    max: number;
}

export interface ObstacleEntry extends EntryBase {
    cat: "obstacles";
    loot: ObstacleLoot[];
}

export interface ModeEntry extends EntryBase {
    cat: "modes";
    /** `[id, how often]` */
    spawns: [id: string, amount: string][];
    /** Groups where only some of the listed buildings are chosen per game. */
    randomSpawns: { choose: number; from: string[] }[];
}

export type Entry = ItemEntry | BuildingEntry | ObstacleEntry | ModeEntry;

export interface WikiData {
    gameVersion: string;
    entries: Entry[];
    /** Any building/variant id -> id of the page that documents it. */
    aliases: Record<string, string>;
}

/** map key -> tier -> `[item or tier ("" = nothing), count, weight]` */
export type LootData = Record<string, Record<string, [string, number, number][]>>;

/** Response of the game's `GET /api/item_holders/:type`. */
export interface ItemHoldersResponse {
    type: string;
    /** Set for default items, which every account owns. The list is empty then. */
    everyone: boolean;
    /** Number of distinct accounts holding the item. */
    total: number;
    holders: { slug: string; username: string; count: number; timeAcquired: number }[];
}
