import type { HeldImage, PlayerLayer, PlayerPicture } from "@resurviv-wiki/types";
import { copySprite, loadSprite, mergeBoxes, renderCropped, spriteBox, type Sprite } from "./draw.ts";
import { GameObjectDefs, handPositions, rotatedSprites, spriteFile } from "./game.ts";

const GUN_SCALE = 4;
const GEAR_SCALE = 6;

const sprite = (name: string, x: number, y: number, scale: number, tint = 0xffffff): Sprite => ({
    sprite: name,
    x,
    y,
    rot: 0,
    sx: scale,
    sy: scale,
    tint,
    alpha: 1,
});

/** Mirrors `selectIdlePose` in the game client's player.ts. */
function pose(gun: any) {
    if (gun.pistol) return gun.isDual ? "dualPistol" : "pistol";
    if (gun.isBullpup) return "bullpup";
    if (gun.isLauncher) return "launcher";
    return gun.isDual ? "dualRifle" : "rifle";
}

function heldSprites(gun: any, skin?: any): Sprite[] {
    const world = gun.worldImg;
    const outfit = GameObjectDefs.outfitBase.skinImg;
    const loaded = gun.fireMode === "blaster" ? undefined : world.onLoadComplete;
    const hands = handPositions(pose(gun));
    const left = {
        x: hands.left.x + (world.leftHandOffset?.x ?? 0),
        y: hands.left.y + (world.leftHandOffset?.y ?? 0),
    };

    const gunAt = (hand: { x: number; y: number }): Sprite[] => {
        const x = hand.x + (gun.isDual ? -5.95 : -4.25) + (world.gunOffset?.x ?? 0);
        const y = hand.y + (gun.isDual ? 0 : -1.75) + (world.gunOffset?.y ?? 0);
        const barrel: Sprite = {
            sprite: skin?.worldImg.sprite ?? loaded ?? world.sprite,
            x,
            y,
            rot: Math.PI / 2,
            sx: world.scale.x * 0.5,
            sy: world.scale.y * 0.5,
            tint: skin ? (skin.worldImg.tint ?? 0xffffff) : world.tint,
            alpha: 1,
            anchor: { x: 0.5, y: 1 },
        };
        const mag = world.magImg;
        if (!mag) return [barrel];
        const magazine = { ...sprite(mag.sprite, x - mag.pos.y, y + mag.pos.x, 0.25), rot: Math.PI / 2 };
        return mag.top ? [barrel, magazine] : [magazine, barrel];
    };
    const hand = (at: { x: number; y: number }) => sprite(outfit.handSprite, at.x, at.y, 0.175, outfit.handTint);

    const rightHand = world.handsBelow
        ? [hand(hands.right), ...gunAt(hands.right)]
        : [...gunAt(hands.right), hand(hands.right)];
    const leftHand = [...(gun.isDual ? gunAt(left) : []), hand(left)];
    return [
        sprite(outfit.backpackSprite, -10.25, 0, 0.215, outfit.backpackTint),
        sprite(outfit.baseSprite, 0, 0, 0.25, outfit.baseTint),
        ...(world.magImg?.top || world.handsBelow ? [...leftHand, ...rightHand] : [...rightHand, ...leftHand]),
    ];
}

/** Mirrors `updateVisuals` and `updateMeleeBone` in the game client's player.ts, standing still. */
function meleeSprites(def: any): Sprite[] {
    const outfit = GameObjectDefs.outfitBase.skinImg;
    const hands = handPositions(def.anim.idlePose);
    const hand = (name: string | undefined, at: { x: number; y: number }): Sprite => {
        if (!name) return sprite(outfit.handSprite, at.x, at.y, 0.175, outfit.handTint);
        return {
            ...sprite(name, at.x, at.y, 0.175),
            rot: ((rotatedSprites[spriteFile(name) ?? ""] ?? 0) * Math.PI) / 180,
            ...(def.galaxyEffect && { galaxy: { x: 83, y: 149, outline: 0.11 } }),
        };
    };
    const left = hand(def.handSprites?.spriteL, hands.left);
    const right = [hand(def.handSprites?.spriteR, hands.right)];

    const world = def.worldImg;
    if (world) {
        const turn = (p: { x: number; y: number }, rot: number) => ({
            x: p.x * Math.cos(rot) - p.y * Math.sin(rot),
            y: p.x * Math.sin(rot) + p.y * Math.cos(rot),
        });
        const part = (name: string, pos: { x: number; y: number }, rot: number): Sprite => {
            const at = turn({ x: pos.x * world.scale.x, y: pos.y * world.scale.y }, world.rot);
            return {
                ...sprite(name, hands.right.x + at.x, hands.right.y + at.y, world.scale.x, world.tint),
                sy: world.scale.y,
                rot,
                ...(def.galaxyEffect && { galaxy: { x: 173, y: 271, outline: 0 } }),
            };
        };
        const weapon = [part(world.sprite, world.pos, world.rot)];
        const swing = def.swingImg;
        if (swing) {
            const end = turn(swing.pos, swing.rot);
            const pos = { x: world.pos.x + swing.anchor.x + end.x, y: world.pos.y + swing.anchor.y + end.y };
            weapon.push(part(swing.sprite, pos, world.rot + swing.rot));
        }
        if (world.renderOnHand) right.push(...weapon);
        else right.unshift(...weapon);
    }
    return [
        sprite(outfit.backpackSprite, -10.25, 0, 0.215, outfit.backpackTint),
        sprite(outfit.baseSprite, 0, 0, 0.25, outfit.baseTint),
        ...(world?.leftHandOntop ? [...right, left] : [left, ...right]),
    ];
}

const parts = new Map<string, Promise<string | undefined>>();

/** The game's own file, or one shared picture for a sprite the game recolors. */
function partImage(s: Sprite): Promise<string | undefined> {
    if (s.tint === 0xffffff && !s.galaxy) return Promise.resolve(copySprite(s.sprite));
    const name = `${s.sprite.replace(/\.img$/, "")}-${s.galaxy ? "galaxy" : s.tint.toString(16).padStart(6, "0")}`;
    let image = parts.get(name);
    if (!image) {
        image = renderCropped([{ ...s, x: 0, y: 0, rot: 0 }], `img/held/parts/${name}.webp`, GEAR_SCALE).then((i) => i?.src);
        parts.set(name, image);
    }
    return image;
}

const round = (n: number) => Number(n.toFixed(2));

export async function equippedPicture(def: any): Promise<PlayerPicture | undefined> {
    if (def.type !== "melee") return undefined;
    const sprites = meleeSprites(def);
    const box = mergeBoxes(await Promise.all(sprites.map(spriteBox)));
    if (!box) return undefined;
    const layers = await Promise.all(sprites.map(async (s): Promise<PlayerLayer | undefined> => {
        const size = await loadSprite(s.sprite);
        const src = await partImage(s);
        if (!size || !src) return undefined;
        return { src, x: round(s.x), y: round(s.y), w: round(size.w * s.sx), h: round(size.h * s.sy), rot: round((s.rot * 180) / Math.PI) };
    }));
    return {
        box: [round(box.x0), round(box.y0), round(box.x1 - box.x0), round(box.y1 - box.y0)],
        layers: layers.filter((l) => l !== undefined),
    };
}

function wornSprites(def?: any, helmetTint?: number, handScale = 0.175): Sprite[] {
    const outfit = GameObjectDefs.outfitBase.skinImg;
    const hands = handPositions("fists");
    const layers = [
        sprite(outfit.baseSprite, 0, 0, 0.25, outfit.baseTint),
        sprite(outfit.handSprite, hands.left.x, hands.left.y, handScale, outfit.handTint),
        sprite(outfit.handSprite, hands.right.x, hands.right.y, handScale, outfit.handTint),
    ];
    if (def?.type === "backpack") {
        const offset = [10.25, 11.5, 12.75][Math.min(def.level, 3) - 1];
        layers.unshift(sprite(outfit.backpackSprite, -offset, 0, (0.4 + def.level * 0.03) * 0.5, outfit.backpackTint));
    } else if (def?.type === "chest") {
        layers.splice(1, 0, sprite(def.skinImg.baseSprite, 0, 0, 0.25, def.skinImg.baseTint));
    } else if (def) {
        const helmet = sprite(def.skinImg.baseSprite, -3.33, 0, def.skinImg.spriteScale ?? 0.15, helmetTint ?? def.skinImg.baseTint);
        layers.push({ ...helmet, alpha: def.baseType ? 1 : 0.45 });
    }
    return layers.map((s) => ({ ...s, x: s.y, y: -s.x, rot: -Math.PI / 2 }));
}

export const renderPlayer = () =>
    renderCropped(wornSprites(undefined, undefined, 0.19), "img/held/player.webp", GEAR_SCALE);

async function render(file: string, label: string, title: string, sprites: Sprite[], scale: number) {
    const image = await renderCropped(sprites, `img/held/${file}.webp`, scale);
    return image && { label, title, ...image };
}

function pictures(id: string, def: any, name: string) {
    if (def.type === "gun_skin") {
        return [render(`${id}-skin`, name, name, heldSprites(GameObjectDefs[def.gunType], def), GUN_SCALE)];
    }
    if (def.type === "gun") {
        const skins = Object.entries(GameObjectDefs).filter(([, s]) => s.type === "gun_skin" && s.gunType === id);
        return [
            render(id, "Default", name, heldSprites(def), GUN_SCALE),
            ...skins.map(([skinId, skin]) => render(`${id}-${skinId}`, skin.name, skin.name, heldSprites(def, skin), GUN_SCALE)),
        ];
    }
    if (def.type === "backpack" && !def.level) return [];
    const list = [render(id, "Default", name, wornSprites(def), GEAR_SCALE)];
    const { baseTint, baseTintRed, baseTintBlue } = def.skinImg ?? {};
    if (def.type === "helmet" && baseTintRed !== baseTint) {
        list.push(
            render(`${id}-red`, "Red Team", `${name} (Red Team)`, wornSprites(def, baseTintRed), GEAR_SCALE),
            render(`${id}-blue`, "Blue Team", `${name} (Blue Team)`, wornSprites(def, baseTintBlue), GEAR_SCALE),
        );
    }
    return list;
}

const TYPES = new Set(["gun", "gun_skin", "helmet", "chest", "backpack"]);

export async function heldImages(id: string, def: any, name: string): Promise<HeldImage[] | undefined> {
    if (!TYPES.has(def.type)) return undefined;
    const images = (await Promise.all(pictures(id, def, name))).filter((i) => i !== undefined);
    return images.length ? images : undefined;
}
