/** Categories double as the first segment of a page's URL: `#/<cat>/<id>`. */
export type Category =
    | "guns"
    | "melee"
    | "throwables"
    | "healing"
    | "gear"
    | "ammo"
    | "perks"
    | "streaks"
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

export interface Sound {
    src: string;
    seconds: number;
}

/** One sprite of an outfit: the plain image, its colour, and both combined. */
export interface SkinPart {
    label: string;
    raw: string;
    /** Absent when the part has no colour of its own. */
    tint?: number;
    built: string;
}

export interface SkinDetails {
    /** The outfit on a player, facing up. */
    portrait: string;
    parts: SkinPart[];
    sound?: Sound;
    camo: boolean;
    noDrop: boolean;
    noDropOnDeath: boolean;
    obstacle?: string;
    scale: number;
}

export interface NamedSound {
    label: string;
    /** Absent when the gun has no such sound. */
    sound?: Sound;
}

export interface GunImage {
    label: string;
    src?: string;
    tint?: number;
}

export interface GunBullet {
    id: string;
    damage: number;
    /** Multiplier against obstacles. */
    obstacleDamage: number;
    falloff: number;
    speed: number;
    range: number;
    suppressed: boolean;
    skipCollision: boolean;
    onHit?: string;
    tracer: { type: string; width: number; length: number; regular?: number; saturated?: number; chambered?: number };
}

/** Times are in seconds, spreads in degrees. Pairs are `[normal, with the Firepower perk]`. */
export interface GunDetails {
    fireMode: string;
    ammo: string;
    ammoSpawn: number;
    shell?: string;
    ammoInfinite: boolean;
    clip: [number, number];
    reload: [number, number];
    reloadTime: number;
    reloadTimeAlt?: number;
    switchDelay: number;
    fireDelay: number;
    burst?: { count: number; delay: number };
    shotSpread: number;
    moveSpread: number;
    bulletCount: number;
    equipSpeed: number;
    fireSpeed: number;
    recoilTime: number;
    barrelLength: number;
    headshotMult: number;
    quality?: number;
    /** Page of the dual or single version. */
    dual?: string;
    single?: string;
    bullet: GunBullet;
    explosion?: string;
    projectile?: string;
    images: GunImage[];
    recoil: number;
    sounds: NamedSound[];
    soundFalloff?: number;
    /** Image paths on the game's own site. */
    links: string[];
}

/** Damage reductions by armor level, starting with none. */
export interface ArmorData {
    vests: number[];
    helmets: number[];
    /** Share of a helmet's reduction that applies to body shots. */
    helmetBodyShare: number;
    headshotChance: number;
    health: number;
}

/** A player in the Basic Outfit with an item in hand or worn, as seen in a match. */
export interface HeldImage {
    /** Short name for its tab. */
    label: string;
    /** What the player has on. */
    title: string;
    src: string;
    w: number;
    h: number;
}

/** One image of a cosmetic, or several that are used the same way. */
export interface MediaImage {
    label: string;
    srcs: string[];
    tint?: number;
    /** Set when each one gets a random shade: the darkest, with `tint` the brightest. */
    tintMin?: number;
}

export interface ItemMedia {
    images: MediaImage[];
    sounds: NamedSound[];
}

export type Range = [min: number, max: number];

/** How the game moves and fades one kind of particle. `Lerp` is the part of its life a change happens in. */
export interface EffectParticle {
    /** Picked from at random. Images the game picks more often are repeated. */
    srcs: string[];
    /** Darkest and brightest. */
    colors: Range;
    life: Range;
    drag: Range;
    rotVel: Range;
    scaleStart: Range;
    scaleEnd: Range;
    scaleLerp: Range;
    alpha: [start: number, end: number];
    alphaLerp: Range;
    /** Fades in during this part of its life. */
    fadeIn?: Range;
}

/** What a death, heal or adrenaline effect does in the game: throw particles, play frames or show nothing. */
export interface Effect {
    /** Particles thrown at once. */
    count: Range;
    particle?: EffectParticle;
    /** Set when particles keep appearing around a player who uses an item, and rise. */
    emitter?: {
        /** How long the item takes to use. */
        seconds: number;
        /** Seconds between particles. */
        rate: Range;
        radius: number;
        speed: Range;
        /** Rotation they start with. */
        rot: Range;
    };
    frames?: { srcs: string[]; fps: number; scale: number };
}

export interface ItemEntry extends EntryBase {
    cat: Exclude<Category, "buildings" | "obstacles" | "modes">;
    /** Owned by accounts, so the page shows a holders list from the game's API. */
    ownable?: boolean;
    /** How the item is obtained outside of map loot. */
    sources?: ItemSource[];
    /** Other entries belonging together, e.g. the skins of a weapon. */
    related?: string[];
    /** Set for outfits. */
    skin?: SkinDetails;
    /** Set for guns (the plain gun first, then each skin), gun skins, helmets, vests and backpacks. */
    held?: HeldImage[];
    /** Set for guns. */
    gun?: GunDetails;
    /** Set for melee weapons, emotes and cosmetics. */
    media?: ItemMedia;
    /** Set for death, heal and adrenaline effects. */
    effect?: Effect;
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
    /** Map whose layout and loot it uses. Missing when the host of the lobby picks one. */
    map?: string;
    /** How it is played, one paragraph per line. Only for private lobby modes. */
    about?: string[];
    /** `[label, item ids]` players start with or work through. */
    gear?: [label: string, items: string[]][];
    /** `[id, how often]` */
    spawns: [id: string, amount: string][];
    /** Groups where only some of the listed buildings are chosen per game. */
    randomSpawns: { choose: number; from: string[] }[];
}

export type Entry = ItemEntry | BuildingEntry | ObstacleEntry | ModeEntry;

/** One pass reward: an item, GP or both. */
export interface PassReward {
    level: number;
    item?: string;
    gp?: number;
}

export interface PassSeason {
    season: number;
    current: boolean;
    normal: PassReward[];
    premium: PassReward[];
    premiumPrice?: number;
    /** GP to unlock every reward of both tracks at once. */
    unlockAllPrice?: number;
    /** Repeating reward after the last level. */
    overflow?: { xp: number; gp: number };
}

export interface ItemSource {
    text: string;
    /** Wiki page that shows it, as a hash route. */
    url?: string;
}

/** A crate from the shop that gives one random cosmetic. */
export interface SpinCrate {
    id: string;
    name: string;
    img: string;
    price: number;
    /** Ads to watch to open it, for the crate that costs no GP. */
    ads?: number;
    /** What it picks from first, then evenly among the items. Chances add up to 1. */
    pools: { rarity: number; chance: number; items: string[] }[];
}

export interface Bundle {
    id: string;
    name: string;
    price: number;
    large: boolean;
    /** Only sold for part of the year. */
    season: boolean;
    items: string[];
}

export interface MapImage {
    src: string;
    w: number;
    h: number;
}

export interface WikiData {
    /** Map key -> picture of an example of that map. */
    maps: Record<string, MapImage>;
    crates: SpinCrate[];
    bundles: Bundle[];
    /** Newest season first. */
    passes: PassSeason[];
    gameVersion: string;
    entries: Entry[];
    armor: ArmorData;
    /** Id without a page of its own (building variants, streak effects) -> id of the page that documents it. */
    aliases: Record<string, string>;
}

/** One changelog version. Lines keep their markdown markers (`- `, `### `). */
export interface Release {
    version: string;
    date: string;
    lines: string[];
}

/** The game's files behind each page, as links into its repo. */
export interface SourceData {
    /** Goes before each file. */
    base: string;
    /** Paths in the repo. Code ends in the line of the definition, e.g. `#L12`. */
    files: string[];
    /** Page or building variant id -> indexes into `files`. */
    pages: Record<string, number[]>;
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
