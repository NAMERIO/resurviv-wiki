import { strings } from "./game.ts";

export function titleCase(id: string) {
    return id
        .replace(/_/g, " ")
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/\b0+(\d)/g, "$1")
        .replace(/\b[a-z]/g, (c) => c.toUpperCase())
        .trim();
}

export const localized = (id: string): string | undefined =>
    strings[`game-${id}`] ?? strings[`game-hud-${id}`];

/** Map key -> display name. */
export const modeNames: Record<string, string> = {
    main: "Normal",
    br_main: "Normal (Battle Royale)",
    main_spring: "Spring",
    main_summer: "Summer",
    potato_spring: "Potato Spring",
    woods_snow: "Woods Snow",
    woods_spring: "Woods Spring",
    woods_summer: "Woods Summer",
};

export function modeName(key: string, descName: string): string {
    if (modeNames[key]) return modeNames[key];
    if (key.startsWith("br_")) {
        const base = key.slice(3);
        return `${modeNames[base] ?? (base === "snow" ? "Snow" : descName)} (Battle Royale)`;
    }
    return descName;
}

/** Building page id -> [group, name]. Ids are the game's, minus the variant suffix. */
export const buildingNames: Record<string, [group: string, name: string]> = {
    mansion_structure_01: ["Landmarks", "Mansion"],
    mansion_structure_02: ["Landmarks", "Spooky Mansion"],
    mansion_structure_03: ["Landmarks", "Beach Mansion"],
    police_01: ["Landmarks", "Police Station"],
    bank_01: ["Landmarks", "Bank"],
    club_complex_01: ["Landmarks", "The Club"],
    casino_complex_01: ["Landmarks", "Casino"],
    saloon_structure_01: ["Landmarks", "Saloon"],
    greenhouse_01: ["Landmarks", "Greenhouse"],
    greenhouse_02: ["Landmarks", "Greenhouse 2"],
    candy_store_n_basement: ["Landmarks", "Candy Store"],
    reactor_01: ["Landmarks", "Reactor"],
    radio_01: ["Landmarks", "Radio Station"],
    cafetria_01: ["Landmarks", "Cafeteria"],
    memorial_park_01: ["Landmarks", "Memorial Park"],
    statue_structure_03: ["Landmarks", "Statue"],
    statue_structure_04: ["Landmarks", "Statue 2"],

    house_red_01: ["Houses & Barns", "Red House"],
    house_red_02: ["Houses & Barns", "Red House 2"],
    barn_01: ["Houses & Barns", "Barn"],
    barn_02: ["Houses & Barns", "Barn with Basement"],
    cabin_01: ["Houses & Barns", "Cabin"],
    teahouse_01: ["Houses & Barns", "Tea House"],
    teahouse_complex_01: ["Houses & Barns", "Tea House Garden"],
    teapavilion_01: ["Houses & Barns", "Tea Pavilion"],
    hut_01: ["Houses & Barns", "Hut"],
    hut_02: ["Houses & Barns", "Hut 2"],
    hut_03: ["Houses & Barns", "Hut 3"],
    hut_04: ["Houses & Barns", "Beach Hut"],
    shack_01: ["Houses & Barns", "Shack"],
    shack_02: ["Houses & Barns", "Shack 2"],
    shack_03: ["Houses & Barns", "Fishing Shack"],
    shilo_01: ["Houses & Barns", "Shilo"],
    outhouse_01: ["Houses & Barns", "Outhouse"],
    outhouse_02: ["Houses & Barns", "Outhouse 2"],
    perch_01: ["Houses & Barns", "Perch"],

    warehouse_01: ["Warehouses & Containers", "Warehouse"],
    warehouse_02: ["Warehouses & Containers", "Military Warehouse"],
    warehouse_03: ["Warehouses & Containers", "Warehouse 3"],
    warehouse_complex_01: ["Warehouses & Containers", "Dockyard"],
    workshop_01: ["Warehouses & Containers", "Workshop"],
    workshop_complex_01: ["Warehouses & Containers", "Workshop Yard"],
    container_01: ["Warehouses & Containers", "Container"],
    container_02: ["Warehouses & Containers", "Container 2"],
    container_03: ["Warehouses & Containers", "Container 3"],
    container_04: ["Warehouses & Containers", "Open Container"],
    container_05: ["Warehouses & Containers", "Container 5"],
    container_06: ["Warehouses & Containers", "Container 6"],

    bunker_structure_01: ["Bunkers", "Egg Bunker"],
    bunker_structure_02: ["Bunkers", "Hydra Bunker"],
    bunker_structure_03: ["Bunkers", "Storm Bunker"],
    bunker_structure_04: ["Bunkers", "Conch Bunker"],
    bunker_structure_05: ["Bunkers", "Crossing Bunker"],
    bunker_structure_06: ["Bunkers", "Hatchet Bunker"],
    bunker_structure_07: ["Bunkers", "Eye Bunker"],
    bunker_structure_08: ["Bunkers", "Chrysanthemum Bunker"],
    bunker_structure_09: ["Bunkers", "Twins Bunker"],

    logging_complex_01: ["Camps & Towns", "Logging Camp"],
    logging_complex_02: ["Camps & Towns", "Logging Camp 2"],
    logging_complex_03: ["Camps & Towns", "Logging Camp 3"],
    desert_town_01: ["Camps & Towns", "Desert Town"],
    desert_town_02: ["Camps & Towns", "Desert Town 2"],
    river_town_02: ["Camps & Towns", "River Town"],
    camp_01: ["Camps & Towns", "Camp"],
    junkyard_01: ["Camps & Towns", "Junkyard"],
    ctf_town_01: ["Camps & Towns", "Capture the Flag Town"],
    mode_arena_01: ["Camps & Towns", "Bed War Arena"],

    bridge_md_structure_01: ["Bridges", "Medium Bridge"],
    bridge_lg_structure_01: ["Bridges", "Large Bridge"],
    bridge_xlg_structure_01: ["Bridges", "Extra Large Bridge"],

    cache_01: ["Caches & Cover", "Stone Cache"],
    cache_02: ["Caches & Cover", "Tree Cache"],
    cache_03: ["Caches & Cover", "Woods Cache"],
    cache_06: ["Caches & Cover", "Barrel Cache"],
    cache_07: ["Caches & Cover", "Bush Cache"],
    cache_contact: ["Caches & Cover", "Contact Cache"],
    cache_log_13: ["Caches & Cover", "Log Cache"],
    cache_pumpkin_01: ["Caches & Cover", "Pumpkin Cache"],
    cache_pumpkin_02: ["Caches & Cover", "Pumpkin Cache 2"],
    cache_pumpkin_03: ["Caches & Cover", "Pumpkin Cache 3"],
};

/** Variant suffix -> [label, map whose ground colours and tree swaps to render with]. */
export const variantSuffixes: Record<string, [label: string, map: string]> = {
    x: ["Snow", "br_snow"],
    sn: ["Snow", "snow"],
    h: ["Halloween", "br_halloween"],
    f: ["50v50", "br_faction"],
    sv: ["Savannah", "br_savannah"],
    sp: ["Spring", "br_main_spring"],
    su: ["Summer", "br_main_summer"],
    cb: ["Cobalt", "br_cobalt"],
    c: ["Cobalt", "br_cobalt"],
    ct: ["Contact", "br_contact"],
    w: ["Woods", "br_woods"],
    bh: ["Beach", "br_beach"],
    d: ["Desert", "br_desert"],
    tr: ["Turkey", "br_turkey"],
    tw: ["Normal", "main"],
    v: ["Valentine", "valentine"],
    i: ["Inferno", "inferno"],
    p: ["Perks", "perks"],
    m: ["May 4th", "br_may"],
    s: ["Potato", "br_potato"],
    a: ["Variant A", ""],
    b: ["Variant B", ""],
};

export function splitVariant(id: string): [base: string, suffix: string] {
    const match = /^(.*_\d+)([a-z]{1,2})$/.exec(id);
    return match && variantSuffixes[match[2]] ? [match[1], match[2]] : [id, ""];
}
