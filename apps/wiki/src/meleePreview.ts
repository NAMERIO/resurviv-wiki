import type { BoneFrame, BonePose, Entry, MeleeAnim, PlayerPicture, RigImage } from "@resurviv-wiki/types";
import { wiki } from "./data.ts";
import { html, Raw } from "./html.ts";

type Play = "pull" | "inspect" | "attack";

const MAX_WIDTH = 276;
const MAX_HEIGHT = 300;
const PIXELS_PER_UNIT = 2.74;

const degrees = (radians: number) => Number(((radians * 180) / Math.PI).toFixed(2));
const move = (x: number, y: number) => `translate(${x} ${y})`;
const turn = (radians: number) => `rotate(${degrees(radians)})`;

/** Mirrors `updateRotation` and `updateMeleeBone` in the game client's player.ts. */
function transforms({ weapon, swing }: PlayerPicture, [left, right, swingBone, weaponBone]: BonePose[]): Record<string, string> {
    const hand = ([px, py, rot, x, y]: BonePose) => `${move(x, y)} ${turn(rot)} ${move(px, py)}`;
    const [px, py, rot, x, y] = weaponBone;
    return {
        left: hand(left),
        right: hand(right),
        ...(weapon && { weapon: `${move(-px, -py)} ${turn(weapon.rot + rot)} scale(${weapon.scale.join(" ")}) ${move(x + weapon.pos[0], y + weapon.pos[1])}` }),
        ...(swing && { swing: `${move(...swing.anchor)} ${turn(swing.rot + swingBone[2])} ${move(...swing.pos)}` }),
    };
}

const picture = ({ src, w, h }: RigImage, transform = "") =>
    html`<image href="/${src}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" ${transform && html`transform="${transform}"`} />`;

export function equippedViewer(entry: Entry, rig: PlayerPicture): Raw {
    const { box, body, left, right, weapon, swing } = rig;
    const at = transforms(rig, rig.rest);
    const scale = Math.min(PIXELS_PER_UNIT, MAX_WIDTH / box[2], MAX_HEIGHT / box[3]);
    const hand = (image: PlayerPicture["left"]) => picture(image, image.rot ? `rotate(${image.rot})` : "");
    const held = weapon && html`<g data-bone="weapon" transform="${at.weapon}">${picture(weapon)}${swing && html`<g data-bone="swing" transform="${at.swing}">${picture(swing)}</g>`}</g>`;
    const leftHand = html`<g data-bone="left" transform="${at.left}">${hand(left)}</g>`;
    const rightHand = html`<g data-bone="right" transform="${at.right}">${!weapon?.overHand && held}${hand(right)}${weapon?.overHand && held}</g>`;
    return html`<div class="held" data-melee-preview>
        <div class="held-img"><svg viewBox="${box.join(" ")}" width="${Math.round(box[2] * scale)}" height="${Math.round(box[3] * scale)}" role="img" aria-label="${entry.name} equipped by a player in the Basic Outfit">${
            body.map((b) => picture(b, b.x ? move(b.x, 0) : ""))}${rig.leftOnTop ? [rightHand, leftHand] : [leftHand, rightHand]}</svg></div>
        <div class="melee-controls">${rig.pull.length > 0 && html`<button type="button" data-play="pull">Pull out</button>`}${rig.inspect.length > 0 && html`<button type="button" data-play="inspect">Inspect</button>`}<button type="button" data-play="attack">Attack</button></div>
        <p class="caption">${entry.name} equipped by a player</p>
    </div>`;
}

function posesAt(frames: BoneFrame[], rest: BonePose[], time: number, mirror: boolean): BonePose[] {
    const next = frames.findIndex((f) => f[0] > time);
    const b = next < 0 ? frames.length - 1 : Math.max(next, 1);
    const [from, to] = [frames[b - 1], frames[b]];
    const t = Math.min((time - from[0]) / (to[0] - from[0]), 1);
    const poses = rest.map((_, i) => {
        const [p, q] = [from[i + 1], to[i + 1]] as (BonePose | null)[];
        return p && q && (p.map((v, k) => v + (q[k] - v) * t) as BonePose);
    });
    if (mirror) {
        const flip = (p: BonePose | null): BonePose | null => p && [p[0], -p[1], -p[2], p[3], -p[4]];
        [poses[0], poses[1]] = [flip(poses[1]), flip(poses[0])];
    }
    return poses.map((p, i) => p ?? rest[i]);
}

export function mountMeleePreview(root: HTMLElement, rig: PlayerPicture) {
    const viewer = root.querySelector<HTMLElement>("[data-melee-preview]");
    if (!viewer) return;
    const svg = viewer.querySelector("svg")!;
    const bones = [...svg.querySelectorAll<SVGGElement>("[data-bone]")];
    const left = bones.find((b) => b.dataset.bone === "left")!;
    const right = bones.find((b) => b.dataset.bone === "right")!;
    const weapon = svg.querySelector('[data-bone="weapon"] > image');
    // Keeps the flip pictures loaded, so that they do not blink in the first time.
    const flips = (rig.flips ?? []).map((src) => Object.assign(new Image(), { src: `/${src}` }));

    const pose = (poses: BonePose[]) => {
        const at = transforms(rig, poses);
        for (const bone of bones) bone.setAttribute("transform", at[bone.dataset.bone!]);
    };
    const show = (src: string) => {
        if (weapon && weapon.getAttribute("href") !== src) weapon.setAttribute("href", src);
    };
    const order = (leftOnTop: boolean) => svg.append(...(leftOnTop ? [right, left] : [left, right]));

    let current: Play | undefined;
    let run = 0;
    const play = (kind: Play, audible: boolean) => {
        // Like in the game, a swing has to finish before the next one or an inspect.
        if (kind !== "pull" && current === "attack") return;
        const names = rig[kind];
        const anim: MeleeAnim = wiki.meleeAnims[names[Math.floor(Math.random() * names.length)]];
        const mirror = !!rig.mirror && Math.random() < 0.5;
        const length = anim.frames.at(-1)![0];
        const sounds = audible ? [...anim.sounds] : [];
        const id = ++run;
        current = kind;
        order(!!rig.leftOnTop || (kind !== "attack" && !!anim.leftOnTop));
        if (weapon) show(`/${rig.weapon!.src}`);
        let start: number | undefined;
        const tick = (now: number) => {
            if (id !== run || !svg.isConnected) return;
            start ??= now;
            const time = (now - start) / 1000;
            while (sounds.length && sounds[0][0] <= time) {
                const src = rig.sounds[sounds.shift()![1]];
                if (src) new Audio(`/${src}`).play().catch(() => {});
            }
            if (time >= length) {
                current = undefined;
                pose(rig.rest);
                order(!!rig.leftOnTop);
                if (weapon) show(`/${rig.weapon!.src}`);
                return;
            }
            pose(posesAt(anim.frames, rig.rest, time, mirror));
            if (kind !== "attack" && flips.length) show(`/${rig.flips![Math.floor((time / length) * flips.length)]}`);
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    };

    for (const button of viewer.querySelectorAll<HTMLButtonElement>("[data-play]")) {
        button.addEventListener("click", () => play(button.dataset.play as Play, true));
    }
    svg.addEventListener("click", () => play("attack", true));
    if (rig.pull.length && !matchMedia("(prefers-reduced-motion: reduce)").matches) play("pull", false);
}
