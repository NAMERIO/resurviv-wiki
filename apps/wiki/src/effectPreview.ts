import type { Effect, EffectParticle, Range } from "@resurviv-wiki/types";
import { html, Raw } from "./html.ts";

/** The view of a 1920px wide screen with the 1x scope, cropped to this size. */
const WIDTH = 320;
const HEIGHT = 272;
const ZOOM = 1920 / 2 / (28 * 16);
const UNIT = 16 * ZOOM;
const GRASS = "#80af49";
const GRID = 16 * UNIT;

/** Seconds the player stands before dying, just long enough to be seen, and the pause after an effect ends. */
const DEATH_LEAD = 0.25;
const REST = 0.6;

const PLAYER = "./img/held/player.webp";
/** Pixels per sprite unit the extractor draws the player at. */
const PLAYER_SCALE = 6;
/** From the middle of the player to the front of the hands, in sprite units. */
const PLAYER_FRONT = 21.2;
const SKULL = "./img/site/corpse.svg";
const SHADES = 6;
/** Particles always move in steps of this many seconds, so going back in time gives the same picture. */
const STEP = 1 / 60;

type Picture = HTMLImageElement | HTMLCanvasElement;
interface Sprite {
    shades: Picture[];
    w: number;
    h: number;
}

export const effectPreview = (name: string, effect: Effect): Raw => html`<div class="effect-preview">
    <canvas data-effect-preview role="img" aria-label="Animation of a player ${effect.emitter ? "using an item" : "dying"} with the ${name} effect"></canvas>
    <div class="effect-controls"><input type="range" min="0" step="${STEP}" value="0" aria-label="Position in the animation" />
        <button type="button"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path class="play-icon" d="M7 4v16l13-8z" /><path class="pause-icon" d="M6 4h4v16H6zm8 0h4v16h-4z" /></svg></button></div></div>`;

const random = ([min, max]: Range) => min + Math.random() * (max - min);

function remap(v: number, [a, b]: Range, x: number, y: number) {
    const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
    return x + t * (y - x);
}

async function load(src: string) {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
}

/** Multiplies an image by a color, like the game's renderer does. Drawn at twice its size to stay sharp. */
function tint(img: HTMLImageElement, color: number): Picture {
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth * 2;
    canvas.height = img.naturalHeight * 2;
    const ctx = canvas.getContext("2d")!;
    const draw = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    draw();
    if (color !== 0xffffff) {
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = `#${color.toString(16).padStart(6, "0")}`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = "destination-in";
        draw();
    }
    return canvas;
}

function mix(a: number, b: number, t: number) {
    const channel = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t) << shift;
    return channel(16) | channel(8) | channel(0);
}

async function sprite(src: string, [dark, bright]: Range = [0xffffff, 0xffffff]): Promise<Sprite> {
    const img = await load(src);
    const count = dark === bright ? 1 : SHADES;
    const shades = Array.from({ length: count }, (_, i) => tint(img, mix(dark, bright, count > 1 ? i / (count - 1) : 0)));
    return { shades, w: img.naturalWidth, h: img.naturalHeight };
}

/** Mirrors `Particle` and `ParticleBarn.m_update` in the game client's particles.ts. */
class Particle {
    x = 0;
    y = 0;
    vx = 0;
    vy = 0;
    rot = 0;
    rotVel = 0;
    readonly first: { x: number; y: number; vx: number; vy: number; rot: number; rotVel: number };
    drag: number;
    rotDrag: number;
    life: number;
    start: number;
    end: number;
    age = 0;
    picture: Picture;

    /** `birth` is when it appears, in seconds after the effect starts. */
    constructor(readonly def: EffectParticle, readonly sprite: Sprite, readonly birth = 0, emitter?: Effect["emitter"]) {
        // Deaths throw them everywhere. Emitters place them around the player and send them up.
        const angle = emitter ? -Math.PI / 2 : Math.random() * Math.PI * 2;
        const speed = random(emitter?.speed ?? [5, 15]);
        const around = Math.random() * Math.PI * 2;
        const distance = Math.sqrt(Math.random()) * (emitter?.radius ?? 0);
        this.first = {
            x: Math.cos(around) * distance,
            y: Math.sin(around) * distance - (emitter ? 0.1 : 0),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            rot: random(emitter?.rot ?? [0, Math.PI * 2]),
            rotVel: random(def.rotVel) * (Math.random() < 0.5 ? -1 : 1),
        };
        this.life = random(def.life);
        this.drag = random(def.drag);
        this.rotDrag = random(def.drag) / 2;
        this.start = random(def.scaleStart);
        this.end = random(def.scaleEnd);
        this.picture = sprite.shades[Math.floor(Math.random() * sprite.shades.length)];
        this.reset();
    }

    reset() {
        Object.assign(this, this.first, { age: 0 });
    }

    step(dt: number) {
        this.age += dt;
        const drag = 1 / (1 + dt * this.drag);
        this.vx *= drag;
        this.vy *= drag;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.rotVel /= 1 + dt * this.rotDrag;
        this.rot += this.rotVel * dt;
    }

    draw(ctx: CanvasRenderingContext2D) {
        const t = this.age / this.life;
        if (t <= 0 || t >= 1) return;
        const { fadeIn, alphaLerp, alpha } = this.def;
        ctx.save();
        ctx.globalAlpha = fadeIn && t < fadeIn[1] ? remap(t, fadeIn, 0, alpha[0]) : remap(t, alphaLerp, alpha[0], alpha[1]);
        ctx.translate(this.x * UNIT, this.y * UNIT);
        ctx.rotate(this.rot);
        const scale = remap(t, this.def.scaleLerp, this.start, this.end) * ZOOM;
        center(ctx, this.picture, this.sprite.w * scale, this.sprite.h * scale);
        ctx.restore();
    }
}

function center(ctx: CanvasRenderingContext2D, picture: Picture, w: number, h: number) {
    ctx.drawImage(picture, -w / 2, -h / 2, w, h);
}

export async function mountEffectPreview(root: HTMLElement, effect: Effect) {
    const canvas = root.querySelector<HTMLCanvasElement>("[data-effect-preview]");
    if (!canvas) return;
    const controls = canvas.nextElementSibling!;
    const button = controls.querySelector("button")!;
    const bar = controls.querySelector("input")!;
    const ratio = 2; // Sharp on phones, and where the box is wider than this view.
    canvas.width = WIDTH * ratio;
    canvas.height = HEIGHT * ratio;
    const ctx = canvas.getContext("2d")!;

    const { particle, frames, count, emitter } = effect;
    const [player, skull, sprites, pictures] = await Promise.all([
        load(PLAYER),
        sprite(SKULL, [0x5a5a5a, 0x5a5a5a]),
        Promise.all((particle?.srcs ?? []).map((src) => sprite(`./${src}`, particle!.colors))),
        Promise.all((frames?.srcs ?? []).map((src) => sprite(`./${src}`))),
    ]);

    const lead = emitter ? 0 : DEATH_LEAD;
    const length = frames ? pictures.length / frames.fps : (emitter?.seconds ?? 0) + (particle?.life[1] ?? 0);
    const end = lead + length + REST;
    bar.max = String(end);

    let particles: Particle[] = [];
    let time = 0;
    /** Steps the particles have taken. */
    let steps = 0;
    /** A new run, with particles that fly another way. */
    const restart = () => {
        time = 0;
        steps = 0;
        if (!particle) return;
        // Images listed twice are picked twice as often.
        const pick = () => sprites[Math.floor(Math.random() * sprites.length)];
        particles = Array.from({ length: Math.floor(random(count)) }, () => new Particle(particle, pick()));
        if (!emitter) return;
        for (let at = 0; at < emitter.seconds; at += random(emitter.rate)) particles.push(new Particle(particle, pick(), at, emitter));
    };
    const moveParticles = () => {
        const target = Math.max(0, Math.floor((time - lead) / STEP));
        if (target < steps) {
            for (const p of particles) p.reset();
            steps = 0;
        }
        for (; steps < target; steps++) {
            for (const p of particles) if (p.birth <= steps * STEP) p.step(STEP);
        }
    };

    const draw = () => {
        moveParticles();
        bar.value = String(time);
        bar.style.setProperty("--played", `${(time / end) * 100}%`);
        bar.ariaValueText = `${time.toFixed(1)} of ${end.toFixed(1)} seconds`;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.fillStyle = GRASS;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.fillStyle = "#00000026";
        ctx.fillRect(WIDTH * 0.2, 0, 2, HEIGHT);
        ctx.fillRect(WIDTH * 0.2 + GRID, 0, 2, HEIGHT);
        ctx.fillRect(0, HEIGHT * 0.8, WIDTH, 2);
        ctx.translate(WIDTH / 2, HEIGHT / 2);
        const since = time - lead;
        if (since < 0 || emitter) {
            // The hands reach over the front, so the picture's middle is not the player's.
            const w = (player.naturalWidth / PLAYER_SCALE) * ZOOM;
            const h = (player.naturalHeight / PLAYER_SCALE) * ZOOM;
            ctx.drawImage(player, -w / 2, -PLAYER_FRONT * ZOOM, w, h);
        } else {
            center(ctx, skull.shades[0], skull.w * 0.4 * ZOOM, skull.h * 0.4 * ZOOM);
        }
        if (since < 0) return;
        for (const p of particles) p.draw(ctx);
        const frame = frames && pictures[Math.floor(since * frames.fps)];
        // The game draws these at a fixed size on screen, whatever the zoom.
        if (frame) center(ctx, frame.shades[0], frame.w * frames.scale, frame.h * frames.scale);
    };

    let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    let dragging = false;
    let last = 0;
    const tick = (now: number) => {
        if (!playing || !canvas.isConnected) return;
        // Long gaps, like a hidden tab, count as one slow frame.
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        if (!canvas.clientWidth) {
            // Its tab is closed, so it waits at the start for when it opens.
            if (time > 0) restart();
        } else if (!dragging) {
            time += dt;
            if (time >= end) restart();
            draw();
        }
        requestAnimationFrame(tick);
    };
    const start = () => {
        last = performance.now();
        requestAnimationFrame(tick);
    };
    const label = () => {
        button.classList.toggle("playing", playing);
        button.ariaLabel = button.title = playing ? "Pause" : "Play";
    };
    const toggle = () => {
        playing = !playing;
        label();
        if (playing) start();
    };
    button.addEventListener("click", toggle);
    canvas.addEventListener("click", toggle);
    // Holding the bar freezes the animation. Letting go carries on from there, unless it was paused.
    bar.addEventListener("input", () => {
        dragging = true;
        time = Math.min(bar.valueAsNumber, end - STEP);
        draw();
    });
    bar.addEventListener("change", () => (dragging = false));
    label();
    restart();
    draw();
    if (playing) start();
}
