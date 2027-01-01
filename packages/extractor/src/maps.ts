import path from "node:path";
import { createCanvas, GlobalFonts, type SKRSContext2D } from "@napi-rs/canvas";
import type { MapImage } from "@resurviv-wiki/types";
import { drawArenaRiders } from "./bikes.ts";
import { css, drawSprite, saveWebp } from "./draw.ts";
import { GameConfig, gameDir, generateMap, MapDefs, MapObjectDefs, mapTools, privateLobby } from "./game.ts";

const MAX_EDGE = 2048;
const PPU = 16;

GlobalFonts.registerFromPath(path.join(gameDir, "client/public/fonts/roboto-condensed-latin-700-normal.woff2"), "Map Font");

interface Vec {
    x: number;
    y: number;
}

function tracePath(ctx: SKRSContext2D, points: Vec[]) {
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
}

function minimapShapes(type: string): { collider: any; scale?: number; color?: number }[] {
    const def = MapObjectDefs[type];
    if (def.map?.shapes) return def.map.shapes;
    const collider =
        def.type === "obstacle" ? def.collision
        : (def.ceiling.zoomRegions[0]?.zoomIn ?? mapTools.mapHelpers.getBoundingCollider(type));
    return collider ? [{ collider, scale: def.map?.scale || 1, color: def.map?.color }] : [];
}

const layerOf = (type: string): number => {
    const def = MapObjectDefs[type];
    return def.type === "building" ? 750 + (def.zIdx ?? 0) : (def.img.zIdx ?? 0);
};

/** The game client paints these two arenas itself. Mirrors colorTiles.ts and deadlyTrails.ts in client/src/objects. */
function arena(key: string): { x: number; y: number; w: number; h: number; color: number }[] | undefined {
    const square = (half: number, color: number) => ({ x: -half, y: -half, w: half * 2, h: half * 2, color });
    const walled = (half: number, wall: number, floor: number) => [
        square(half + wall * 2, 0x3a3f4b), square(half + wall, 0x5b6272), square(half, floor),
    ];
    if (key === "color_tiles") {
        const { ColorTilesConfig: cfg, ColorTilesColors: colors, ColorTilesArenaHalfSize: half } = privateLobby.colorTiles;
        const tiles = Array.from({ length: cfg.gridSize ** 2 }, (_, i): number => colors[i % colors.length].color);
        const random = mapTools.util.seededRand(1);
        for (let i = tiles.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
        }
        const gap = 0.12;
        const size = cfg.tileSize - gap * 2;
        return [...walled(half, cfg.wallThickness, 0x0d0f14), ...tiles.map((color, i) => ({
            x: (i % cfg.gridSize) * cfg.tileSize - half + gap,
            y: Math.floor(i / cfg.gridSize) * cfg.tileSize - half + gap,
            w: size, h: size, color,
        }))];
    }
    if (key === "deadly_trails") {
        const { arenaHalfSize: half, wallThickness } = privateLobby.deadlyTrails.DeadlyTrailsConfig;
        const shapes = walled(half, wallThickness, 0x14171f);
        for (let at = 10 - half; at < half; at += 10) {
            shapes.push({ x: at - 0.06, y: -half, w: 0.12, h: half * 2, color: 0x232838 });
            shapes.push({ x: -half, y: at - 0.06, w: half * 2, h: 0.12, color: 0x232838 });
        }
        return shapes;
    }
    return undefined;
}

export async function renderMap(key: string): Promise<MapImage> {
    const { msg, terrain } = generateMap(key);
    const { collider, math, util, generateJaggedAabbPoints } = mapTools;
    const { width, height, seed } = msg;
    const { colors } = MapDefs[key].biome;
    const scale = MAX_EDGE / Math.max(width, height);
    const canvas = createCanvas(Math.round(width * scale), Math.round(height * scale));
    const ctx = canvas.getContext("2d");

    const fill = (color: number, trace: () => void) => {
        ctx.beginPath();
        trace();
        ctx.fillStyle = css(color);
        ctx.fill();
    };
    const patches = (order: number) => {
        for (const p of msg.groundPatches) {
            if (p.order !== order || !p.useAsMapShape) continue;
            const offset = Math.max(p.offsetDist, 0.001);
            const divisions = (size: number) => Math.round((size * p.roughness) / offset);
            const points = generateJaggedAabbPoints(
                p, divisions(p.max.x - p.min.x), divisions(p.max.y - p.min.y), offset, util.seededRand(seed),
            );
            fill(p.color, () => tracePath(ctx, points));
        }
    };

    ctx.save();
    ctx.setTransform(scale, 0, 0, -scale, 0, canvas.height);
    fill(colors.water, () => ctx.rect(0, 0, width, height));
    fill(colors.beach, () => tracePath(ctx, terrain.shore));
    fill(colors.grass, () => tracePath(ctx, terrain.grass));
    patches(0);
    for (const river of terrain.rivers) fill(colors.riverbank, () => tracePath(ctx, river.shorePoly));
    for (const river of terrain.rivers) fill(colors.water, () => tracePath(ctx, river.waterPoly));

    ctx.beginPath();
    for (let x = 0; x <= width; x += GameConfig.map.gridSize) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += GameConfig.map.gridSize) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
    }
    ctx.lineWidth = 2 / scale;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.15)";
    ctx.stroke();
    patches(1);
    for (const s of arena(key) ?? []) fill(s.color, () => ctx.rect(width / 2 + s.x, height / 2 + s.y, s.w, s.h));

    if (key === "deadly_trails") {
        ctx.save();
        ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
        await drawArenaRiders(ctx);
        ctx.restore();
    }

    const pictured = (type: string) => !!MapDefs[key].gameMode.amongUsMode && type === "cafetria_01";
    const objects = msg.objects.filter((o: any) => MapObjectDefs[o.type].type !== "structure");
    for (const obj of objects.filter((o: any) => pictured(o.type))) {
        const rot = math.oriToRad(obj.ori);
        ctx.save();
        ctx.setTransform(scale / PPU, 0, 0, scale / PPU, 0, 0);
        for (const img of MapObjectDefs[obj.type].floor.imgs) {
            const at = img.pos ?? { x: 0, y: 0 };
            await drawSprite(ctx, {
                sprite: img.sprite,
                x: (obj.pos.x + at.x * Math.cos(rot) - at.y * Math.sin(rot)) * PPU,
                y: (height - obj.pos.y - at.x * Math.sin(rot) - at.y * Math.cos(rot)) * PPU,
                rot: -rot + math.oriToRad(img.rot ?? 0),
                sx: obj.scale * img.scale * (img.mirrorX ? -1 : 1),
                sy: obj.scale * img.scale * (img.mirrorY ? -1 : 1),
                tint: img.tint,
                alpha: img.alpha,
            });
        }
        ctx.restore();
    }
    const shown = arena(key) ? [] : objects.filter((o: any) => !pictured(o.type));
    shown.sort((a: any, b: any) => layerOf(a.type) - layerOf(b.type));
    for (const obj of shown) {
        for (const shape of minimapShapes(obj.type)) {
            const col = collider.transform(shape.collider, obj.pos, math.oriToRad(obj.ori), obj.scale);
            const size = shape.scale ?? 1;
            fill(shape.color ?? 0, () => {
                if (col.type === collider.Type.Circle) {
                    ctx.arc(col.pos.x, col.pos.y, col.rad * size, 0, Math.PI * 2);
                } else {
                    const w = (col.max.x - col.min.x) * size;
                    const h = (col.max.y - col.min.y) * size;
                    ctx.rect((col.min.x + col.max.x - w) / 2, (col.min.y + col.max.y - h) / 2, w, h);
                }
            });
        }
    }
    ctx.restore();

    ctx.font = `bold ${MAX_EDGE / 48}px "Map Font"`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.globalAlpha = 0.85;
    ctx.shadowColor = "#000";
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = ctx.shadowOffsetY = 2;
    ctx.fillStyle = "#fff";
    for (const place of msg.places) {
        ctx.fillText(place.name, place.pos.x * canvas.width, place.pos.y * canvas.height);
    }
    return { src: await saveWebp(canvas, `img/maps/${key}.webp`, 88), w: canvas.width, h: canvas.height };
}

export async function renderMaps(): Promise<Record<string, MapImage>> {
    const keys = Object.keys(MapDefs);
    const images: [string, MapImage][] = [];
    for (let i = 0; i < keys.length; i += 6) {
        images.push(...(await Promise.all(keys.slice(i, i + 6).map(async (key): Promise<[string, MapImage]> => [key, await renderMap(key)]))));
    }
    return Object.fromEntries(images);
}
