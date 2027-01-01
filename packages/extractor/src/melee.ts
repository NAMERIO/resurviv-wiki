import type { BoneFrame, BonePose, MeleeAnim, PlayerPicture, RigImage } from "@resurviv-wiki/types";
import { copySprite, loadSprite, renderCropped, type Sprite } from "./draw.ts";
import { animations, Bones, GameObjectDefs, idlePoses, rotatedSprites, spriteFile } from "./game.ts";
import { copySound } from "./sounds.ts";

const PART_SCALE = 6;
/** The order of the poses in a `BoneFrame`. */
const BONES: number[] = [Bones.HandL, Bones.HandR, Bones.MeleeL, Bones.MeleeR];
const EASED_STEPS = 8;

const round = (n: number, digits = 2) => Number(n.toFixed(digits));
const toPose = (p: any): BonePose => [round(p.pivot.x), round(p.pivot.y), round(p.rot, 4), round(p.pos.x), round(p.pos.y)];
const lerp = (a: BonePose, b: BonePose, t: number) => a.map((v, i) => round(v + (b[i] - v) * t, 4)) as BonePose;

/** Every animation a melee uses, so that weapons can share them. */
export const meleeAnims: Record<string, MeleeAnim> = {};

function addAnim(name: string): MeleeAnim {
    if (meleeAnims[name]) return meleeAnims[name];
    const def = animations[name];
    const frames: BoneFrame[] = [];
    for (const key of def.keyframes) {
        const next: BoneFrame = [round(key.time, 4), ...BONES.map((b) => (key.bones[b] ? toPose(key.bones[b]) : null))] as BoneFrame;
        const last = frames.at(-1);
        // The page only moves in straight lines, so curves become short steps.
        for (let i = 1; last && key.easing && i < EASED_STEPS; i++) {
            const t = i / EASED_STEPS;
            const pose = (at: 1 | 2 | 3 | 4) => {
                const [a, b] = [last[at], next[at]];
                return a && b && lerp(a, b, key.easing(t));
            };
            frames.push([round(last[0] + (next[0] - last[0]) * t, 4), pose(1), pose(2), pose(3), pose(4)]);
        }
        frames.push(next);
    }
    const sounds = def.effects.filter((e: any) => e.fn === "animPlaySound").map((e: any): [number, string] => [round(e.time, 4), e.args.sound]);
    return (meleeAnims[name] = { frames, sounds, ...(def.leftHandOntop && { leftOnTop: true }) });
}

const parts = new Map<string, Promise<string | undefined>>();

/** The game's own file, or one shared picture for a sprite the game recolors. */
function partFile(sprite: string, scale: number, tint: number, galaxy?: Sprite["galaxy"]): Promise<string | undefined> {
    if (tint === 0xffffff && !galaxy) return Promise.resolve(copySprite(sprite));
    const name = `${sprite.replace(/\.img$/, "")}-${galaxy ? "galaxy" : tint.toString(16).padStart(6, "0")}`;
    let image = parts.get(name);
    if (!image) {
        const s: Sprite = { sprite, x: 0, y: 0, rot: 0, sx: scale, sy: scale, tint, alpha: 1, ...(galaxy && { galaxy }) };
        image = renderCropped([s], `img/held/parts/${name}.webp`, PART_SCALE).then((i) => i?.src);
        parts.set(name, image);
    }
    return image;
}

/** `size` is how big the page draws it, and `scale` how big the game does. They differ for parts inside a scaled weapon. */
async function part(sprite: string, scale: number, tint = 0xffffff, galaxy?: Sprite["galaxy"], size = scale): Promise<RigImage> {
    const [image, src] = await Promise.all([loadSprite(sprite), partFile(sprite, scale, tint, galaxy)]);
    if (!image || !src) throw new Error(`No picture for ${sprite}`);
    return { src, w: round(image.w * size), h: round(image.h * size) };
}

type Matrix = [a: number, b: number, c: number, d: number, e: number, f: number];
const multiply = ([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix => [
    a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f,
];
const place = (x: number, y: number, rot = 0, sx = 1, sy = 1): Matrix => [
    Math.cos(rot) * sx, Math.sin(rot) * sx, -Math.sin(rot) * sy, Math.cos(rot) * sy, x, y,
];

function at(anim: MeleeAnim, rest: BonePose[], time: number): BonePose[] {
    const b = Math.max(1, anim.frames.findIndex((f) => f[0] >= time));
    const [from, to] = [anim.frames[b - 1], anim.frames[b]];
    const t = Math.min((time - from[0]) / (to[0] - from[0]), 1);
    return rest.map((idle, i) => {
        const [p, q] = [from[i + 1], to[i + 1]] as (BonePose | null)[];
        return p && q ? lerp(p, q, t) : idle;
    });
}

/** How much room the player needs, including everywhere the weapon swings. */
function bounds(rig: Omit<PlayerPicture, "box">): PlayerPicture["box"] {
    const xs: number[] = [];
    const ys: number[] = [];
    const add = (m: Matrix, { w, h }: RigImage) => {
        for (const x of [-w / 2, w / 2]) {
            for (const y of [-h / 2, h / 2]) {
                xs.push(m[0] * x + m[2] * y + m[4]);
                ys.push(m[1] * x + m[3] * y + m[5]);
            }
        }
    };
    const pose = ([left, right, swingBone, weaponBone]: BonePose[]) => {
        const hand = ([px, py, rot, x, y]: BonePose) => multiply(place(x, y, rot), place(px, py));
        add(multiply(hand(left), place(0, 0, (rig.left.rot * Math.PI) / 180)), rig.left);
        add(multiply(hand(right), place(0, 0, (rig.right.rot * Math.PI) / 180)), rig.right);
        const { weapon, swing } = rig;
        if (!weapon) return;
        const [px, py, rot, x, y] = weaponBone;
        const held = multiply(hand(right), multiply(place(-px, -py, weapon.rot + rot, ...weapon.scale), place(x + weapon.pos[0], y + weapon.pos[1])));
        add(held, weapon);
        if (swing) add(multiply(held, multiply(place(...swing.anchor, swing.rot + swingBone[2]), place(...swing.pos))), swing);
    };
    for (const image of rig.body) add(place(image.x, 0), image);
    pose(rig.rest);
    for (const name of [...rig.pull, ...rig.inspect, ...rig.attack]) {
        const anim = meleeAnims[name];
        const times = anim.frames.map((f) => f[0]);
        const end = times.at(-1)!;
        for (let time = 0; time < end; time += 1 / 60) times.push(time);
        for (const time of times) {
            const bones = at(anim, rig.rest, time);
            pose(bones);
            if (rig.mirror) pose(mirrored(bones));
        }
    }
    const [x, y] = [Math.min(...xs) - 1, Math.min(...ys) - 1];
    return [round(x), round(y), round(Math.max(...xs) + 1 - x), round(Math.max(...ys) + 1 - y)];
}

const mirrored = ([left, right, ...weapon]: BonePose[]): BonePose[] => {
    const flip = ([px, py, rot, x, y]: BonePose): BonePose => [px, -py, -rot, x, -y];
    return [flip(right), flip(left), ...weapon];
};

/** Mirrors `updateVisuals`, `updateMeleeBone` and `selectAnim` in the game client's player.ts. */
export async function equippedPicture(def: any): Promise<PlayerPicture | undefined> {
    if (def.type !== "melee") return undefined;
    const outfit = GameObjectDefs.outfitBase.skinImg;
    const galaxy = (x: number, y: number, outline: number) => (def.galaxyEffect ? { x, y, outline } : undefined);
    const hand = async (sprite: string | undefined) => ({
        ...(sprite ? await part(sprite, 0.175, 0xffffff, galaxy(83, 149, 0.11)) : await part(outfit.handSprite, 0.175, outfit.handTint)),
        rot: (sprite && rotatedSprites[spriteFile(sprite) ?? ""]) || 0,
    });
    const [backpack, base, left, right] = await Promise.all([
        part(outfit.backpackSprite, 0.215, outfit.backpackTint),
        part(outfit.baseSprite, 0.25, outfit.baseTint),
        hand(def.handSprites?.spriteL),
        hand(def.handSprites?.spriteR),
    ]);

    const world = def.worldImg;
    const xy = (p: { x: number; y: number }): [number, number] => [p.x, p.y];
    const weapon = world && {
        ...(await part(world.sprite, world.scale.x, world.tint, galaxy(173, 271, 0), 1)),
        pos: xy(world.pos),
        rot: round(world.rot, 4),
        scale: xy(world.scale),
        ...(world.renderOnHand && { overHand: true }),
    };
    const swing = world && def.swingImg && {
        ...(await part(def.swingImg.sprite, world.scale.x, world.tint, undefined, 1)),
        anchor: xy(def.swingImg.anchor),
        pos: xy(def.swingImg.pos),
        rot: round(def.swingImg.rot, 4),
    };

    const pull: string[] = [...new Set<string>(def.anim.deployAnims ?? [])];
    const inspect: string[] = [...new Set<string>(def.anim.idleAnims ?? [])];
    const attack: string[] = [...new Set<string>(def.anim.attackAnims)];
    for (const name of [...pull, ...inspect, ...attack]) addAnim(name);
    const idle = idlePoses[def.anim.idlePose];
    const still: BonePose = [0, 0, 0, 0, 0];
    const sounds = Object.fromEntries(
        (await Promise.all(["deploy", "swing", "idle"].map(async (key) => [key, (await copySound(def.sound[key]))?.src]))).filter(([, src]) => src),
    );
    const flips = (world?.deployFrames ?? []).map((sprite: string) => copySprite(sprite)).filter(Boolean);
    const rig = {
        body: [{ ...backpack, x: -10.25 }, { ...base, x: 0 }],
        left,
        right,
        ...(weapon && { weapon }),
        ...(swing && { swing }),
        ...(world?.leftHandOntop && { leftOnTop: true }),
        ...(flips.length && { flips }),
        rest: [toPose(idle[Bones.HandL]), toPose(idle[Bones.HandR]), still, still],
        pull,
        inspect,
        attack,
        ...(def.anim.attackAnims.length === 1 && attack[0] === "fists" && { mirror: true }),
        sounds,
    };
    return { box: bounds(rig), ...rig };
}
