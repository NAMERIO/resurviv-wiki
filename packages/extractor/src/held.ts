import type { HeldImage } from "@resurviv-wiki/types";
import { renderCropped, type Sprite } from "./draw.ts";
import { GameObjectDefs, handPositions } from "./game.ts";

/** Pixels per sprite unit, about 1.5 times the size the site shows them at. */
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

/** Mirrors `Gun.setType` and `updateVisuals` in the same file, for a player facing right. */
function heldSprites(gun: any, skin?: any): Sprite[] {
    const world = gun.worldImg;
    const outfit = GameObjectDefs.outfitBase.skinImg;
    // Shown whenever there is ammo in the gun; blasters only show it once charged.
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

/** Mirrors `updateVisuals` for a player with fists out, facing up like the outfit portraits. */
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

/** The player the site's death effect previews start with. The hands are sized between a match (0.175) and the loadout menu (0.205). */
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
    if (def.type === "backpack" && !def.level) return []; // The game does not draw it.
    const list = [render(id, "Default", name, wornSprites(def), GEAR_SCALE)];
    const { baseTint, baseTintRed, baseTintBlue } = def.skinImg ?? {};
    // Modes with a red and a blue team color the plain helmets.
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
