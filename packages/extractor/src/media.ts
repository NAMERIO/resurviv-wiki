import fs from "node:fs";
import path from "node:path";
import type { Effect, EffectParticle, ItemMedia, MediaImage, NamedSound, Range } from "@resurviv-wiki/types";
import { copySprite } from "./draw.ts";
import { GameObjectDefs, gameDir, mapTools, spriteFile } from "./game.ts";
import { copySound } from "./sounds.ts";

interface Particle {
    sprites: string[];
    /** Darkest and brightest color. The same when it is fixed. */
    colors: [number, number];
}

/** The game keeps particles beside code that needs a browser to load, so they are read from its text. */
const source = fs.readFileSync(path.join(gameDir, "client/src/objects/particles.ts"), "utf8").replaceAll("\r\n", "\n");

function parse(body: string): Partial<Particle> {
    const list = /^ +image: \[([^\]]*)\]/m.exec(body)?.[1];
    const sprites = list && [...new Set([...list.matchAll(/"([^"]+)"/g)].map((m) => m[1]))];
    const fixed = /color: function \(\) \{\s*return (0x[\da-f]+);/.exec(body);
    const shade = /color: function \(\) \{\s*return util\.rgbToInt\(util\.hsvToRgb\(([\d.]+), ([\d.]+), util\.random\(([\d.]+), ([\d.]+)\)\)\);/.exec(body) ?? undefined;
    const { util } = mapTools;
    const colors: [number, number] | undefined = fixed
        ? [Number(fixed[1]), Number(fixed[1])]
        : shade && [shade[3], shade[4]].map((v) => util.rgbToInt(util.hsvToRgb(+shade[1], +shade[2], +v))) as [number, number];
    return { ...(sprites && { sprites }), ...(colors && { colors }) };
}

function definition(name: string): RegExpExecArray {
    const def = new RegExp(`^ {4}${name}: (\\w*)\\(?\\{(?:\\}\\),$|[\\s\\S]*?^ {4}\\}\\)?,$)`, "m").exec(source);
    if (!def) throw new Error(`Particle ${name} not found in the game's particles.ts`);
    return def;
}

function particle(name: string): Particle {
    const def = definition(name);
    const base = def[1] && new RegExp(`^function ${def[1]}\\([\\s\\S]*?^\\}$`, "m").exec(source)?.[0];
    const { sprites, colors } = { ...(base && parse(base)), ...parse(def[0]) };
    if (!sprites || !colors) throw new Error(`Could not read the images and color of particle ${name}`);
    return { sprites, colors };
}

function images(label: string, sprites: (string | undefined)[], tint?: number, tintMin = tint): MediaImage[] {
    const srcs = sprites.map((s) => (s && spriteFile(s) ? copySprite(s) : undefined)).filter((s) => s !== undefined);
    if (!srcs.length) return [];
    return [{ label, srcs, ...(tint !== undefined && { tint }), ...(tintMin !== tint && { tintMin }) }];
}

const particles = (name: string) => {
    const { sprites, colors } = particle(name);
    return images("Particle", sprites, colors[1], colors[0]);
};

/** Reads a number or `new Range(a, b)`, where numbers may be multiples of Math.PI. */
function range(body: string, key: string): Range {
    const value = new RegExp(`\\b${key}: (?:new Range\\(([^,]+), ([^)]+)\\)|([^,\\n]+)),`).exec(body);
    const number = (text: string) => text.split("*").reduce((n, part) => n * (part.trim() === "Math.PI" ? Math.PI : Number(part)), 1);
    const result: Range = value ? [number(value[1] ?? value[3]), number(value[2] ?? value[3])] : [NaN, NaN];
    if (result.some(Number.isNaN)) throw new Error(`Could not read ${key} of a particle`);
    return result;
}

const helper = (name: string) => new RegExp(`^function ${name}\\([\\s\\S]*?^\\}$`, "m").exec(source)?.[0] ?? "";
/** The first of these texts that has the key. Definitions come before the helpers they override. */
const having = (bodies: string[], key: string) => bodies.find((body) => new RegExp(`\\b${key}: `).test(body)) ?? "";
const files = (sprites: string[]) => sprites.flatMap((s) => (spriteFile(s) ? [copySprite(s)!] : []));

function motion(name: string): EffectParticle {
    const def = definition(name);
    const bodies = [def[0], ...(def[1] ? [helper(def[1])] : [])];
    const block = (key: string) => new RegExp(`\\b${key}: \\{[\\s\\S]*?\\n {8}\\}`).exec(having(bodies, key))?.[0] ?? "";
    const [scale, alpha, alphaIn] = [block("scale"), block("alpha"), block("alphaIn")];
    const read = (key: string) => range(having(bodies, key), key);
    return {
        srcs: files([...having(bodies, "image").matchAll(/"([^"]+\.img)"/g)].map((m) => m[1])),
        colors: particle(name).colors,
        life: read("life"),
        drag: read("drag"),
        rotVel: read("rotVel"),
        scaleStart: range(scale, "start"),
        scaleEnd: range(scale, "end"),
        scaleLerp: range(scale, "lerp"),
        alpha: [range(alpha, "start")[0], range(alpha, "end")[0]],
        alphaLerp: range(alpha, "lerp"),
        ...(alphaIn && { fadeIn: range(alphaIn, "lerp") }),
    };
}

/** Values of the emitters heal and adrenaline effects use. */
function emitter(name: string, seconds: number): Effect["emitter"] {
    const def = new RegExp(`^ {4}${name}: (create(?:Heal|Boost)Emitter)\\(\\{[\\s\\S]*?\\}\\),$`, "m").exec(source);
    if (!def) throw new Error(`Emitter ${name} not found in the game's particles.ts`);
    // The adrenaline helper builds on the healing one.
    const bodies = [def[0], helper(def[1]), helper("createHealEmitter")];
    const read = (key: string) => range(having(bodies, key), key);
    return { seconds, rate: read("rate"), radius: read("radius")[0], speed: read("speed"), rot: read("rot") };
}

/** What the client does with an effect: `addDeathEffect` and the item emitter in player.ts. */
export function itemEffect(def: any): Effect | undefined {
    if (def.type === "heal_effect" || def.type === "boost_effect") {
        const { useTime } = GameObjectDefs[def.type === "heal_effect" ? "bandage" : "soda"];
        return { count: [0, 0], particle: motion(def.emitter), emitter: emitter(def.emitter, useTime) };
    }
    if (def.type !== "death_effect") return undefined;
    if (def.isParticle === false && def.sprites?.length) {
        // The game advances this many frames per 60th of a second.
        return { count: [0, 0], frames: { srcs: files(def.sprites), fps: (def.animationSpeed ?? 0.15) * 60, scale: def.animationScale ?? 1 } };
    }
    if (def.particleCount === 0) return { count: [0, 0] };
    return { count: [def.minParticles ?? 30, def.maxParticles ?? 35], particle: motion(def.particle) };
}

const MELEE_SOUNDS: [key: string, label: string][] = [
    ["pickup", "Pickup Sound"],
    ["deploy", "Deploy Sound"],
    ["swing", "Swing Sound"],
    ["playerHit", "Hit Sound"],
    ["playerHit2", "Alternate Hit Sound"],
    ["idle", "Idle Sound"],
];

function pictures(def: any): MediaImage[] {
    switch (def.type) {
        case "melee":
            return [
                ...images("Loot", [def.lootImg.sprite], def.lootImg.tint),
                ...images("Dropped Border", [def.lootImg.border], def.lootImg.borderTint),
                ...images("World", [def.worldImg?.sprite], def.worldImg?.tint),
                ...images("Swing", [def.swingImg?.sprite], def.swingImg?.tint),
                ...images("On Hip", [def.hipImg?.sprite], def.hipImg?.tint),
                ...images("Left Fist", [def.handSprites?.spriteL]),
                ...images("Right Fist", [def.handSprites?.spriteR]),
            ];
        case "gun_skin":
            return images("World", [def.worldImg.sprite], def.worldImg.tint);
        case "death_effect":
            return [
                ...images("Icon", [def.texture]),
                // Mirrors the client: these play their frames instead of throwing particles.
                ...(def.isParticle === false && def.sprites?.length ? images("Frame", def.sprites)
                    : def.particleCount === 0 ? []
                    : particles(def.particle)),
            ];
        case "heal_effect":
        case "boost_effect":
            // Emitters are named after the particle they throw.
            return particles(def.emitter);
        case "crosshair":
            return images("Crosshair", [def.texture]);
        case "emote":
            return images("Emote", [def.texture]);
        default:
            return [];
    }
}

/** Every image, color and sound of melee weapons and cosmetics. Outfits and guns have their own, fuller lists. */
export async function itemMedia(def: any): Promise<ItemMedia | undefined> {
    const list = pictures(def);
    if (!list.length) return undefined;
    const named: [string, string | undefined][] =
        def.type === "melee" ? MELEE_SOUNDS.map(([key, label]) => [label, def.sound[key]])
        : def.type === "emote" ? [["Sound", def.sound]]
        : def.type === "death_effect" ? [["Sound", def.sound]]
        : [];
    const sounds = await Promise.all(
        named.filter(([, name]) => name).map(async ([label, name]): Promise<NamedSound> => ({ label, sound: await copySound(name) })),
    );
    return { images: list, sounds };
}
