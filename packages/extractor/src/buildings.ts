import { createCanvas } from "@napi-rs/canvas";
import type { BuildingEntry, BuildingVariant, InfoRow } from "@resurviv-wiki/types";
import { type Box, css, drawSprite, mergeBoxes, saveWebp, type Sprite, spriteBox } from "./draw.ts";
import { MapDefs, MapObjectDefs } from "./game.ts";
import { buildingNames, splitVariant, titleCase, variantSuffixes } from "./names.ts";

const PPU = 16;
const MAX_EDGE = 1100;

type Weighted = string | Record<string, number> | undefined;
interface Vec {
    x: number;
    y: number;
}

/** Options of a possibly random part, most likely first. "" means nothing spawns. */
function options(type: Weighted): string[] {
    if (!type) return [];
    if (typeof type === "string") return [type];
    return Object.entries(type)
        .filter(([, weight]) => weight > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([id]) => id);
}

const replacementsOf = (map: string): Record<string, string> =>
    MapDefs[map].mapGen.spawnReplacements[0] ?? {};

/** Everything that can spawn on a map -> set of object ids, followed through nesting. */
export function reachableTypes(map: string): Set<string> {
    const { mapGen } = MapDefs[map];
    const replacements = replacementsOf(map);
    const seen = new Set<string>();
    const visit = (type: string, keep: boolean) => {
        if (!keep) type = replacements[type] ?? type;
        const def = MapObjectDefs[type];
        if (!def || seen.has(type)) return;
        seen.add(type);
        for (const part of def.mapObjects ?? []) {
            for (const id of options(part.type)) visit(id, !!part.ignoreMapSpawnReplacement);
        }
        for (const layer of def.layers ?? []) visit(layer.type, true);
    };
    const roots = [
        ...Object.keys(mapGen.densitySpawns[0] ?? {}),
        ...Object.keys(mapGen.fixedSpawns[0] ?? {}),
        ...mapGen.randomSpawns.flatMap((r: any) => r.spawns),
        ...mapGen.customSpawnRules.placeSpawns,
        ...mapGen.customSpawnRules.locationSpawns.map((l: any) => l.type),
        ...Object.values(mapGen.bridgeTypes),
        ...mapGen.map.rivers.lakes.map((l: any) => l.centerObj),
    ];
    for (const root of roots) if (root) visit(root, false);
    return seen;
}

interface Placed extends Sprite {
    layer: number;
    ceiling: boolean;
    order: number;
}

interface Patch extends Box {
    color: number;
    order: number;
}

interface Scene {
    sprites: Placed[];
    patches: Patch[];
}

const oriToRad = (ori: number) => (ori % 4) * 0.5 * Math.PI;

function rotate(v: Vec, ori: number): Vec {
    switch (ori % 4) {
        case 1:
            return { x: -v.y, y: v.x };
        case 2:
            return { x: -v.x, y: -v.y };
        case 3:
            return { x: v.y, y: -v.x };
        default:
            return v;
    }
}
const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });

/** Mirrors the server's genAuto/genBuilding/genStructure and the client's sprite placement. */
function place(
    scene: Scene,
    type: string,
    pos: Vec,
    layer: number,
    ori: number,
    scale: number,
    replacements: Record<string, string>,
    keep = false,
) {
    if (!keep) type = replacements[type] ?? type;
    const def = MapObjectDefs[type];
    if (!def) return;

    const push = (img: any, at: Vec, extra: Partial<Placed> & { order: number }) => {
        if (!img.sprite || img.sprite === "none") return;
        const s = (img.scale ?? 1) * PPU * (1 / 16);
        scene.sprites.push({
            sprite: img.sprite,
            x: at.x * PPU,
            y: -at.y * PPU,
            rot: -oriToRad(ori) + oriToRad(img.rot ?? 0),
            sx: s * scale * (img.mirrorX ? -1 : 1),
            sy: s * scale * (img.mirrorY ? -1 : 1),
            tint: img.tint ?? 0xffffff,
            alpha: img.alpha ?? 1,
            layer,
            ceiling: false,
            ...extra,
        });
    };

    if (def.type === "structure") {
        def.layers.forEach((child: any, i: number) => {
            const at = add(pos, rotate(child.pos, ori));
            place(scene, child.type, at, i, (child.ori + ori) % 4, 1, replacements, true);
        });
    } else if (def.type === "building") {
        const zIdx = def.zIdx ?? 0;
        const at = (img: any) => add(pos, rotate(img.pos ?? { x: 0, y: 0 }, ori));
        for (const img of def.floor.imgs) push(img, at(img), { order: zIdx });
        for (const img of def.ceiling.imgs) {
            push(img, at(img), { order: 750 - zIdx, ceiling: true });
        }
        if (layer === 0) {
            for (const patch of def.mapGroundPatches ?? []) {
                const a = add(pos, rotate(patch.bound.min, ori));
                const b = add(pos, rotate(patch.bound.max, ori));
                scene.patches.push({
                    x0: Math.min(a.x, b.x) * PPU,
                    x1: Math.max(a.x, b.x) * PPU,
                    y0: -Math.max(a.y, b.y) * PPU,
                    y1: -Math.min(a.y, b.y) * PPU,
                    color: patch.color,
                    order: patch.order ?? 0,
                });
            }
        }
        for (const part of def.mapObjects ?? []) {
            const id = options(part.type)[0];
            if (!id) continue;
            place(
                scene,
                id,
                add(pos, rotate(part.pos, ori)),
                layer,
                part.inheritOri === false ? part.ori : (part.ori + ori) % 4,
                part.scale ?? 1,
                replacements,
                !!part.ignoreMapSpawnReplacement,
            );
        }
    } else if (def.type === "obstacle" || def.type === "decal") {
        push(def.img, pos, { order: def.img.zIdx ?? 0, anchor: def.door?.spriteAnchor });
        const casing = def.door?.casingImg;
        if (casing) {
            const offset = rotate(casing.pos ?? { x: 0, y: 0 }, ori + 1);
            push(casing, add(pos, offset), { order: (def.img.zIdx ?? 0) + 1 });
        }
    }
}

async function render(
    sprites: Placed[],
    patches: Patch[],
    box: Box,
    background: number,
    file: string,
) {
    const pad = PPU;
    const w = box.x1 - box.x0 + pad * 2;
    const h = box.y1 - box.y0 + pad * 2;
    const scale = Math.min(2, MAX_EDGE / Math.max(w, h));
    const canvas = createCanvas(Math.round(w * scale), Math.round(h * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = css(background);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.translate(pad - box.x0, pad - box.y0);
    for (const patch of [...patches].sort((a, b) => a.order - b.order)) {
        ctx.fillStyle = css(patch.color);
        ctx.fillRect(patch.x0, patch.y0, patch.x1 - patch.x0, patch.y1 - patch.y0);
    }
    // Stable sort keeps definition order within one z index, like the game.
    for (const s of [...sprites].sort((a, b) => a.order - b.order)) await drawSprite(ctx, s);
    await saveWebp(canvas, file);
    return { src: file, w: canvas.width, h: canvas.height };
}

/** The map a building is drawn as it looks on. */
const mapFor = (id: string, modes: string[]) =>
    variantSuffixes[splitVariant(id)[1]]?.[1] || ["br_main", "main"].find((m) => modes.includes(m)) || modes[0];

/** Every sprite in a building's pictures. */
export function buildingSprites(id: string, modes: string[]): string[] {
    const scene: Scene = { sprites: [], patches: [] };
    place(scene, id, { x: 0, y: 0 }, 0, 0, 1, replacementsOf(mapFor(id, modes)), true);
    return [...new Set(scene.sprites.map((s) => s.sprite))];
}

async function renderViews(id: string, map: string) {
    const scene: Scene = { sprites: [], patches: [] };
    place(scene, id, { x: 0, y: 0 }, 0, 0, 1, replacementsOf(map), true);
    const { colors } = MapDefs[map].biome;
    const views: BuildingVariant["views"] = [];
    const draw = async (label: string, sprites: Placed[], patches: Patch[], box: Box, bg: number) => {
        const file = `img/buildings/${id}-${label.toLowerCase()}.webp`;
        views.push({ label, ...(await render(sprites, patches, box, bg, file)) });
    };

    const ground = scene.sprites.filter((s) => s.layer === 0);
    const groundBox = mergeBoxes([...(await Promise.all(ground.map(spriteBox))), ...scene.patches]);
    if (groundBox) {
        const inside = ground.filter((s) => !s.ceiling);
        const hasRoof = inside.length !== ground.length;
        await draw(hasRoof ? "Roof" : "Overview", ground, scene.patches, groundBox, colors.grass);
        if (hasRoof && inside.length) {
            await draw("Inside", inside, scene.patches, groundBox, colors.grass);
        }
    }

    const under = scene.sprites.filter((s) => s.layer === 1 && !s.ceiling);
    const underBox = mergeBoxes(await Promise.all(under.map(spriteBox)));
    if (underBox) {
        const label = id.startsWith("bridge_") ? "Underneath" : "Basement";
        await draw(label, under, [], underBox, colors.underground);
    }
    return views;
}

function collectContents(id: string, map: string): BuildingVariant["contents"] {
    const replacements = replacementsOf(map);
    const counts = new Map<string, [number, number]>();
    const bump = (key: string, min: number, max: number) => {
        const c = counts.get(key) ?? [0, 0];
        counts.set(key, [c[0] + min, c[1] + max]);
    };
    const visit = (type: string, certain: boolean, keep: boolean) => {
        if (!keep) type = replacements[type] ?? type;
        const def = MapObjectDefs[type];
        if (!def) return;
        if (def.type === "loot_spawner") {
            for (const loot of def.loot) {
                if (loot.tier) bump(loot.tier, certain ? (loot.min ?? 1) : 0, loot.max ?? 1);
            }
        } else if (def.type === "obstacle") {
            if (!def.isWall && !def.isWindow && !def.door) bump(type, certain ? 1 : 0, 1);
        } else if (def.type === "structure") {
            for (const layer of def.layers) visit(layer.type, certain, true);
        } else if (def.type === "building") {
            for (const part of def.mapObjects ?? []) {
                const ids = options(part.type);
                for (const child of ids) {
                    if (!child) continue;
                    const sure = certain && ids.length === 1;
                    const childType = MapObjectDefs[child]?.type;
                    if (childType === "building" || childType === "structure") {
                        bump(child, sure ? 1 : 0, 1);
                    }
                    visit(child, sure, !!part.ignoreMapSpawnReplacement);
                }
            }
        }
    };
    visit(id, true, true);
    return [...counts].map(([key, [min, max]]) => [key, min, max]);
}

export async function extractBuildings(reachable: Map<string, Set<string>>) {
    const isBuilding = (id: string) => /^(building|structure)$/.test(MapObjectDefs[id].type);
    const ids = Object.keys(MapObjectDefs).filter(isBuilding);
    const aliases: Record<string, string> = {};

    const layerChildren = new Set<string>();
    for (const id of ids) {
        for (const layer of MapObjectDefs[id].layers ?? []) layerChildren.add(layer.type);
    }

    // Structures only ever placed inside a complex are documented by the complex.
    const documentedBy: Record<string, string> = {
        club_structure_01: "club_complex_01",
        casino_structure_01: "casino_complex_01",
        barn_basement_structure_01: "barn_02",
        barn_basement_structure_01d: "barn_02",
        barn_basement_structure_01x: "barn_02",
        barn_basement_floor_02: "barn_02",
        barn_basement_floor_02d: "barn_02",
    };

    const families = new Map<string, string[]>();
    for (const id of ids) {
        if (layerChildren.has(id) || documentedBy[id]) continue;
        const [base] = splitVariant(id);
        if (![...reachable.values()].some((set) => set.has(id))) continue;
        families.set(base, [...(families.get(base) ?? []), id]);
    }

    const entries: BuildingEntry[] = [];
    await Promise.all(
        [...families].map(async ([base, members]) => {
            members.sort((a, b) => a.length - b.length);
            const variants = await Promise.all(
                members.map(async (id): Promise<BuildingVariant> => {
                    const suffix = splitVariant(id)[1];
                    const modes = [...reachable].filter(([, s]) => s.has(id)).map(([m]) => m);
                    const [suffixLabel] = variantSuffixes[suffix] ?? ["Default"];
                    const map = mapFor(id, modes);
                    const def = MapObjectDefs[id];
                    const info: InfoRow[] = [["Game ID", id]];
                    const walls = def.ceiling?.destroy?.wallCount;
                    if (walls) info.push(["Roof collapses after", `${walls} walls destroyed`]);
                    if (def.ceiling?.damage) {
                        info.push(["Roof damaged after", `${def.ceiling.damage.obstacleCount} obstacle destroyed`]);
                    }
                    if (def.stairs?.length) {
                        info.push(["Stairways", String(def.stairs.filter((s: any) => !s.lootOnly).length)]);
                    }
                    return {
                        id,
                        label: suffixLabel,
                        views: await renderViews(id, map),
                        modes,
                        contents: collectContents(id, map),
                        info,
                    };
                }),
            );
            const shown = variants.filter((v) => v.views.length);
            if (!shown.length) return;
            for (const id of members) {
                aliases[id] = base;
                for (const layer of MapObjectDefs[id].layers ?? []) aliases[layer.type] ??= base;
            }
            const [group, name] = buildingNames[base] ?? ["Rooms & Extras", titleCase(base).replace(/ 1$/, "")];
            // From above a bunker is mostly grass, so its page is represented by what is below.
            const cover =
                (group === "Bunkers" && shown[0].views.find((v) => v.label === "Basement")) ||
                shown[0].views[0];
            entries.push({
                id: base,
                cat: "buildings",
                group,
                name,
                img: cover.src,
                info: [],
                variants: shown,
            });
        }),
    );
    for (const [id, page] of Object.entries(documentedBy)) {
        aliases[id] = page;
        for (const layer of MapObjectDefs[id].layers ?? []) aliases[layer.type] = page;
    }

    const order = [...new Set(Object.values(buildingNames).map(([group]) => group)), "Rooms & Extras"];
    entries.sort(
        (a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.name.localeCompare(b.name),
    );
    return { entries, aliases };
}
