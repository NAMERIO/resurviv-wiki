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

/** How a bone is moved, in the game's units: turned by `rot` radians around a point, then moved. */
export type BonePose = [pivotX: number, pivotY: number, rot: number, x: number, y: number];

/** A missing pose leaves that part where it is when standing still. */
export type BoneFrame = [time: number, left: BonePose | null, right: BonePose | null, swing: BonePose | null, weapon: BonePose | null];

export interface MeleeAnim {
    frames: BoneFrame[];
    sounds: [time: number, sound: string][];
    leftOnTop?: boolean;
}

export interface RigImage {
    src: string;
    w: number;
    h: number;
}

/** A player holding a melee, which the page puts together from sprites so that it can move. */
export interface PlayerPicture {
    /** An SVG viewBox with room for every animation. */
    box: [x: number, y: number, w: number, h: number];
    body: (RigImage & { x: number })[];
    /** `rot` is in degrees. */
    left: RigImage & { rot: number };
    right: RigImage & { rot: number };
    weapon?: RigImage & { pos: [number, number]; rot: number; scale: [number, number]; overHand?: boolean };
    swing?: RigImage & { anchor: [number, number]; pos: [number, number]; rot: number };
    leftOnTop?: boolean;
    /** Pictures of the weapon to go through while pulling it out or inspecting it. */
    flips?: string[];
    rest: BonePose[];
    /** Names in `WikiData.meleeAnims`. The game picks one at random. */
    pull: string[];
    /** Played when the melee is picked while already holding it. */
    inspect: string[];
    attack: string[];
    /** Whether either hand can attack. */
    mirror?: boolean;
    sounds: Record<string, string>;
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
    bikes?: MapImage;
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

export interface PuzzleCode {
    /** What to use, in order. */
    steps: string[];
    /** Where each step is, as percentages of the picture. */
    spots: [x: number, y: number][];
    modes: string[];
}

export interface Puzzle {
    id: string;
    name: string;
    /** The page of the building it is in. */
    building: string;
    about: string;
    notes: string[];
    image: MapImage;
    codes: PuzzleCode[];
    /** Seconds from the last press until the door opens. */
    opensAfter: number;
    /** Seconds allowed between two presses. */
    timeLimit: number;
    /** Loot tables behind the door, then other things there. */
    tiers: string[];
    inside: string[];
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
    meleeAnims: Record<string, MeleeAnim>;
    puzzles: Puzzle[];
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
