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

export type InfoRow = [label: string, value: string];

export interface InfoGroup {
    title: string;
    rows: InfoRow[];
}

export interface EntryBase {
    id: string;
    cat: Category;
    group: string;
    name: string;
    img: string;
    rarity?: number;
    lore?: string;
    info: InfoGroup[];
}

export interface Sound {
    src: string;
    seconds: number;
}

export interface SkinPart {
    label: string;
    raw: string;
    tint?: number;
    built: string;
}

export interface SkinDetails {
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
    obstacleDamage: number;
    falloff: number;
    speed: number;
    range: number;
    suppressed: boolean;
    skipCollision: boolean;
    onHit?: string;
    tracer: { type: string; width: number; length: number; regular?: number; saturated?: number; chambered?: number };
}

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
    dual?: string;
    single?: string;
    bullet: GunBullet;
    explosion?: string;
    projectile?: string;
    images: GunImage[];
    recoil: number;
    sounds: NamedSound[];
    soundFalloff?: number;
    links: string[];
}

export interface ArmorData {
    vests: number[];
    helmets: number[];
    helmetBodyShare: number;
    headshotChance: number;
    health: number;
}

export interface HeldImage {
    label: string;
    title: string;
    src: string;
    w: number;
    h: number;
}

/** A sprite centered on `x`, `y` and turned by `rot` degrees. */
export interface PlayerLayer {
    src: string;
    x: number;
    y: number;
    w: number;
    h: number;
    rot: number;
}

/** A player the page puts together from sprites, bottom layer first. `box` is an SVG viewBox. */
export interface PlayerPicture {
    box: [x: number, y: number, w: number, h: number];
    layers: PlayerLayer[];
}

export interface MediaImage {
    label: string;
    srcs: string[];
    tint?: number;
    tintMin?: number;
}

export interface ItemMedia {
    images: MediaImage[];
    sounds: NamedSound[];
}

export type Range = [min: number, max: number];

export interface EffectParticle {
    srcs: string[];
    colors: Range;
    life: Range;
    drag: Range;
    rotVel: Range;
    scaleStart: Range;
    scaleEnd: Range;
    scaleLerp: Range;
    alpha: [start: number, end: number];
    alphaLerp: Range;
    fadeIn?: Range;
}

export interface Effect {
    count: Range;
    particle?: EffectParticle;
    emitter?: {
        seconds: number;
        rate: Range;
        radius: number;
        speed: Range;
        rot: Range;
    };
    frames?: { srcs: string[]; fps: number; scale: number };
}

export interface ItemEntry extends EntryBase {
    cat: Exclude<Category, "buildings" | "obstacles" | "modes">;
    ownable?: boolean;
    sources?: ItemSource[];
    related?: string[];
    skin?: SkinDetails;
    held?: HeldImage[];
    equipped?: PlayerPicture;
    gun?: GunDetails;
    media?: ItemMedia;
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
    modes: string[];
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
    map?: string;
    about?: string[];
    noLoot?: boolean;
    gear?: [label: string, items: string[]][];
    spawns: [id: string, amount: string][];
    randomSpawns: { choose: number; from: string[] }[];
}

export type Entry = ItemEntry | BuildingEntry | ObstacleEntry | ModeEntry;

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
    unlockAllPrice?: number;
    overflow?: { xp: number; gp: number };
}

export interface ItemSource {
    text: string;
    url?: string;
}

export interface SpinCrate {
    id: string;
    name: string;
    img: string;
    price: number;
    ads?: number;
    pools: { rarity: number; chance: number; items: string[] }[];
}

export interface Bundle {
    id: string;
    name: string;
    price: number;
    large: boolean;
    season: boolean;
    items: string[];
}

export interface Shop {
    melee: { id: string; price: number }[];
    meleeStock: number;
    wheel: string[];
    wheelLevel: number;
    gifts: { start: number; end: number; rewards: { item?: string; gp?: number }[] };
    ticketEnd: number;
    sideQuests: { title: string; gp: number }[];
    adGp: number;
    adsPerDay: number;
    socialGp: number;
    market: {
        maxPrice: number;
        hours: number;
        startShare: number;
        values: { rarity: number; value: number }[];
    };
}

export interface MapImage {
    src: string;
    w: number;
    h: number;
}

export interface WikiData {
    maps: Record<string, MapImage>;
    crates: SpinCrate[];
    bundles: Bundle[];
    shop: Shop;
    passes: PassSeason[];
    gameVersion: string;
    entries: Entry[];
    armor: ArmorData;
    aliases: Record<string, string>;
}

export interface Release {
    version: string;
    date: string;
    lines: string[];
}

export interface SourceData {
    base: string;
    files: string[];
    pages: Record<string, number[]>;
}

export type LootData = Record<string, Record<string, [string, number, number][]>>;

export interface ItemHoldersResponse {
    type: string;
    everyone: boolean;
    total: number;
    holders: { slug: string; username: string; count: number; timeAcquired: number }[];
}
