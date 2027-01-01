import fs from "node:fs";
import path from "node:path";
import { type Canvas, createCanvas, type Image, loadImage, type SKRSContext2D } from "@napi-rs/canvas";
import sharp from "sharp";
import { imgPath, outDir, scaledSprites, spriteFile } from "./game.ts";

export interface Sprite {
    sprite: string;
    x: number;
    y: number;
    rot: number;
    sx: number;
    sy: number;
    tint: number;
    alpha: number;
    anchor?: { x: number; y: number };
    /** Fill the sprite's shape with the galaxy texture, with a dark edge this wide (share of its size). */
    galaxy?: { x: number; y: number; outline: number };
}

interface Loaded {
    img: Image;
    w: number;
    h: number;
}

const MAX_RASTER = 1600;
const loaded = new Map<string, Promise<Loaded | undefined>>();
const tinted = new Map<string, Canvas>();
export const missingSprites = new Set<string>();

export function loadSprite(sprite: string): Promise<Loaded | undefined> {
    let promise = loaded.get(sprite);
    if (!promise) {
        promise = (async () => {
            const file = spriteFile(sprite);
            if (!file) {
                missingSprites.add(sprite);
                return undefined;
            }
            const source = fs.readFileSync(imgPath(file));
            const meta = await sharp(source).metadata();
            const scale = scaledSprites[file] ?? 1;
            const raster = Math.min(1, MAX_RASTER / Math.max(meta.width, meta.height));
            const png = await sharp(source)
                .resize(Math.max(1, Math.round(meta.width * raster)))
                .png({ compressionLevel: 1 })
                .toBuffer();
            return { img: await loadImage(png), w: meta.width * scale, h: meta.height * scale };
        })();
        loaded.set(sprite, promise);
    }
    return promise;
}

function tint(sprite: string, img: Image, color: number): Image | Canvas {
    if (color === 0xffffff) return img;
    const key = `${sprite}:${color}`;
    let canvas = tinted.get(key);
    if (!canvas) {
        canvas = createCanvas(img.width, img.height);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = css(color);
        ctx.fillRect(0, 0, img.width, img.height);
        ctx.globalCompositeOperation = "destination-in";
        ctx.drawImage(img, 0, 0);
        tinted.set(key, canvas);
    }
    return canvas;
}

/** Mirrors `galaxyFragmentShader` in the game client's player.ts, at its first frame. */
async function galaxyFill(img: Image, { x, y, outline }: NonNullable<Sprite["galaxy"]>, scale: number) {
    const texture = (await loadSprite("galaxy-outfit-texture"))!.img;
    const { width: w, height: h } = img;
    const fill = createCanvas(w, h);
    const ctx = fill.getContext("2d");
    ctx.scale(1 / scale, 1 / scale);
    ctx.drawImage(texture, -x, -y);
    ctx.resetTransform();
    ctx.globalCompositeOperation = "destination-in";
    for (let i = 0; i < (outline ? 8 : 1); i++) {
        const angle = (i * Math.PI) / 4;
        ctx.drawImage(img, Math.cos(angle) * outline * w, Math.sin(angle) * outline * h);
    }
    const canvas = createCanvas(w, h);
    const out = canvas.getContext("2d");
    out.drawImage(img, 0, 0);
    out.globalCompositeOperation = "source-in";
    out.fillRect(0, 0, w, h);
    out.globalCompositeOperation = "source-atop";
    out.drawImage(fill, 0, 0);
    return canvas;
}

export const css = (color: number) => `#${color.toString(16).padStart(6, "0")}`;

export async function drawSprite(ctx: SKRSContext2D, s: Sprite) {
    const sprite = await loadSprite(s.sprite);
    if (!sprite) return;
    const anchor = s.anchor ?? { x: 0.5, y: 0.5 };
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.scale(s.sx, s.sy);
    ctx.globalAlpha = s.alpha;
    ctx.drawImage(
        s.galaxy ? await galaxyFill(sprite.img, s.galaxy, s.sx) : tint(s.sprite, sprite.img, s.tint),
        -anchor.x * sprite.w,
        -anchor.y * sprite.h,
        sprite.w,
        sprite.h,
    );
    ctx.restore();
}

export interface Box {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

export async function spriteBox(s: Sprite): Promise<Box | undefined> {
    const sprite = await loadSprite(s.sprite);
    if (!sprite) return undefined;
    const a = s.anchor ?? { x: 0.5, y: 0.5 };
    const cos = Math.cos(s.rot);
    const sin = Math.sin(s.rot);
    const xs: number[] = [];
    const ys: number[] = [];
    for (const u of [-a.x, 1 - a.x]) {
        for (const v of [-a.y, 1 - a.y]) {
            const px = u * sprite.w * s.sx;
            const py = v * sprite.h * s.sy;
            xs.push(s.x + px * cos - py * sin);
            ys.push(s.y + px * sin + py * cos);
        }
    }
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

export function mergeBoxes(boxes: (Box | undefined)[]): Box | undefined {
    const valid = boxes.filter((b) => b !== undefined);
    if (!valid.length) return undefined;
    return {
        x0: Math.min(...valid.map((b) => b.x0)),
        y0: Math.min(...valid.map((b) => b.y0)),
        x1: Math.max(...valid.map((b) => b.x1)),
        y1: Math.max(...valid.map((b) => b.y1)),
    };
}

export async function saveWebp(canvas: Canvas, file: string, quality = 82) {
    const out = path.join(outDir, file);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, await canvas.encode("webp", quality));
    return file;
}

const copied = new Set<string>();

export function copySprite(sprite: string): string | undefined {
    const file = spriteFile(sprite);
    if (!file) {
        missingSprites.add(sprite);
        return undefined;
    }
    const out = `img/game/${path.basename(file)}`;
    if (!copied.has(out)) {
        copied.add(out);
        fs.mkdirSync(path.join(outDir, "img/game"), { recursive: true });
        fs.copyFileSync(imgPath(file), path.join(outDir, out));
    }
    return out;
}

export async function renderCropped(sprites: Sprite[], file: string, scale: number) {
    const box = mergeBoxes(await Promise.all(sprites.map(spriteBox)));
    if (!box) return undefined;
    const w = Math.ceil((box.x1 - box.x0) * scale);
    const h = Math.ceil((box.y1 - box.y0) * scale);
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.translate(-box.x0, -box.y0);
    for (const s of sprites) await drawSprite(ctx, s);
    return { src: await saveWebp(canvas, file, 90), w, h };
}

export async function renderIcon(sprites: Sprite[], file: string, size = 256, minSpan = 0) {
    const box = mergeBoxes(await Promise.all(sprites.map(spriteBox)));
    if (!box) return undefined;
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext("2d");
    const span = Math.max(minSpan, box.x1 - box.x0, box.y1 - box.y0);
    ctx.translate(size / 2, size / 2);
    ctx.scale(size / span, size / span);
    ctx.translate(-(box.x0 + box.x1) / 2, -(box.y0 + box.y1) / 2);
    for (const s of sprites) await drawSprite(ctx, s);
    return saveWebp(canvas, file, 90);
}
