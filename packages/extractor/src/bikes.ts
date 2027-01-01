import { createCanvas, type SKRSContext2D } from "@napi-rs/canvas";
import type { MapImage } from "@resurviv-wiki/types";
import { css, drawSprite, saveWebp, type Sprite } from "./draw.ts";
import { GameObjectDefs, handPositions, privateLobby, vehicles } from "./game.ts";

const PPU = 16;
const { DeadlyTrailsConfig: cfg, DeadlyTrailsColors: colors } = privateLobby.deadlyTrails;

interface Vec {
    x: number;
    y: number;
}

/** Where a bike came from: it starts at `x`, `y` facing `angle`, then drives each `[distance, turn]` in order. */
interface Ride {
    x: number;
    y: number;
    angle: number;
    path: [distance: number, turn: number][];
    color: number;
}

const ahead = (p: Vec, angle: number, distance: number): Vec => ({
    x: p.x + Math.cos(angle) * distance,
    y: p.y + Math.sin(angle) * distance,
});

const STEP = 0.5;

function drive({ x, y, angle, path }: Ride) {
    let pos: Vec = { x, y };
    const trail = [pos];
    for (const [distance, turn] of path) {
        const steps = Math.round(distance / STEP);
        for (let i = 0; i < steps; i++) {
            angle += turn / steps;
            pos = ahead(pos, angle, STEP);
            trail.push(pos);
        }
    }
    const [distance, turn] = path.at(-1)!;
    const { wheelBase } = vehicles[cfg.vehicle].handling;
    return { trail, angle, steer: Math.atan((turn / distance) * wheelBase), bike: ahead(pos, angle, cfg.trailTailOffset) };
}

/** Mirrors `renderTrails` in the game client's deadlyTrails.ts. */
function drawTrail(ctx: SKRSContext2D, trail: Vec[], color: number) {
    const bands = 16;
    const width = cfg.trailHalfWidth * 2;
    ctx.save();
    ctx.lineJoin = "round";
    for (const [lineWidth, lineColor, opacity] of [[width * 2.6, color, 0.25], [width, color, 1], [width * 0.35, 0xffffff, 0.8]]) {
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = css(lineColor);
        for (let band = 0; band < bands; band++) {
            const at = (b: number) => Math.round(((trail.length - 1) * (bands - b)) / bands);
            ctx.globalAlpha = opacity * (1 - (band / bands) * 0.8);
            ctx.beginPath();
            for (let i = at(band + 1); i <= at(band); i++) ctx.lineTo(trail[i].x, trail[i].y);
            ctx.stroke();
        }
    }
    ctx.restore();
}

/** Mirrors how the game client's npc.ts and player.ts draw a bike with its rider. */
function bikeSprites(bike: Vec, angle: number, steer: number, color: number): Sprite[] {
    const { sprite, scale, steeringImg, paint, rider } = vehicles[cfg.vehicle];
    const outfit = GameObjectDefs.outfitBase.skinImg;
    const place = (name: string, at: Vec, size: number, rot: number, tint: number, anchor?: Vec): Sprite => ({
        sprite: name, x: at.x, y: at.y, rot, sx: size / PPU, sy: size / PPU, tint, alpha: 1, ...(anchor && { anchor }),
    });
    const up = angle + Math.PI / 2;
    const fork = ahead(bike, angle, steeringImg.pivotOffset);
    const seat = ahead(bike, angle, rider.seatOffset);
    const hand = (bone: Vec) => {
        const x = bone.x / PPU - (steeringImg.pivotOffset - rider.seatOffset);
        const at = ahead(ahead(fork, angle + steer, x), angle + steer + Math.PI / 2, bone.y / PPU);
        return place(outfit.handSprite, at, 0.175, angle + steer, outfit.handTint);
    };
    const hands = handPositions("motorcycle");
    return [
        place(steeringImg.sprite, fork, scale, up + steer, 0xffffff, steeringImg.anchor),
        place(paint.steeringSprite, fork, scale, up + steer, color, steeringImg.anchor),
        place(sprite, bike, scale, up, 0xffffff),
        place(paint.sprite, bike, scale, up, color),
        place(outfit.backpackSprite, ahead(seat, angle, -10.25 / PPU), 0.215, angle, outfit.backpackTint),
        place(outfit.baseSprite, seat, 0.25, angle, outfit.baseTint),
        hand(hands.left),
        hand(hands.right),
    ];
}

async function drawRides(ctx: SKRSContext2D, rides: Ride[]) {
    const driven = rides.map((ride) => ({ ...drive(ride), color: colors[ride.color].color as number }));
    for (const { trail, color } of driven) drawTrail(ctx, trail, color);
    for (const { bike, angle, steer, color } of driven) {
        for (const s of bikeSprites(bike, angle, steer, color)) await drawSprite(ctx, s);
    }
}

/** Riders partway into a round, with the middle of the arena at 0, 0. */
export async function drawArenaRiders(ctx: SKRSContext2D) {
    const count = 8;
    await drawRides(ctx, Array.from({ length: count }, (_, i): Ride => {
        const angle = (i / count) * Math.PI * 2;
        const start = ahead({ x: 0, y: 0 }, angle, cfg.spawnRadius);
        return { ...start, angle: angle + Math.PI, path: [[i % 2 ? 6 : 18, 0], [14, -0.8], [10, 1]], color: i };
    }));
}

export async function renderBikes(): Promise<MapImage> {
    const [w, h, scale] = [44, 24, 32];
    const canvas = createCanvas(w * scale, h * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.fillStyle = css(0x14171f);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = css(0x232838);
    for (let at = 2; at < w; at += 10) ctx.fillRect(at - 0.06, 0, 0.12, h);
    for (let at = 2; at < h; at += 10) ctx.fillRect(0, at - 0.06, w, 0.12);
    await drawRides(ctx, [
        { x: -4, y: 5, angle: 0.1, path: [[16, 0], [18, -0.15]], color: 0 },
        { x: -4, y: 9, angle: 0.1, path: [[14, 0], [10, 0.5], [12, -0.75]], color: 1 },
        { x: 48, y: 20, angle: Math.PI, path: [[18, 0], [16, 0.3]], color: 2 },
    ]);
    return { src: await saveWebp(canvas, "img/maps/deadly_trails-bikes.webp", 90), w: canvas.width, h: canvas.height };
}
