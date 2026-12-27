import fs from "node:fs";
import path from "node:path";
import type { Sound } from "@resurviv-wiki/types";
import { MPEGDecoder } from "mpg123-decoder";
import { gameDir, outDir, soundPaths } from "./game.ts";

/**
 * The game's sounds are recorded at very different levels, and some (picking up clothes)
 * are barely audible on their own. Those are amplified to a common level.
 */
const TARGET_RMS = 0.13;
const MAX_GAIN = 8;

export const missingSounds = new Set<string>();
const copied = new Map<string, Promise<Sound>>();

function wav(samples: Float32Array, rate: number): Buffer {
    const out = Buffer.alloc(44 + samples.length * 2);
    out.write("RIFF", 0);
    out.writeUInt32LE(out.length - 8, 4);
    out.write("WAVEfmt ", 8);
    out.writeUInt32LE(16, 16);
    out.writeUInt16LE(1, 20); // PCM
    out.writeUInt16LE(1, 22); // Mono
    out.writeUInt32LE(rate, 24);
    out.writeUInt32LE(rate * 2, 28);
    out.writeUInt16LE(2, 32);
    out.writeUInt16LE(16, 34);
    out.write("data", 36);
    out.writeUInt32LE(samples.length * 2, 40);
    samples.forEach((x, i) => out.writeInt16LE(Math.round(x * 32767), 44 + i * 2));
    return out;
}

/** Copies a game sound by the name defs use for it. */
export async function copySound(name: string | undefined): Promise<Sound | undefined> {
    if (!name) return undefined;
    const file = soundPaths[name];
    const source = file && path.join(gameDir, "client/public", file);
    if (!source || !fs.existsSync(source)) {
        missingSounds.add(name);
        return undefined;
    }
    let sound = copied.get(file);
    if (!sound) {
        sound = convert(file, source);
        copied.set(file, sound);
    }
    return sound;
}

async function convert(file: string, source: string): Promise<Sound> {
    const decoder = new MPEGDecoder();
    await decoder.ready;
    const { channelData, samplesDecoded, sampleRate } = decoder.decode(fs.readFileSync(source));
    decoder.free();
    if (!samplesDecoded) throw new Error(`Could not decode ${file}`);
    const mono = channelData[0].map((_, i) => channelData.reduce((sum, c) => sum + c[i], 0) / channelData.length);
    // Silence around the sound would otherwise make it look quieter than it is.
    const loud = mono.filter((x) => Math.abs(x) > 0.005);
    const rms = Math.sqrt(loud.reduce((sum, x) => sum + x * x, 0) / (loud.length || 1));
    const gain = rms ? Math.min(MAX_GAIN, TARGET_RMS / rms) : 1;
    const boost = gain > 1.2;

    const src = boost ? file.replace(/\.\w+$/, ".wav") : file;
    const out = path.join(outDir, src);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    // tanh rounds off the peaks the gain pushes past full scale instead of letting them crackle.
    if (boost) fs.writeFileSync(out, wav(mono.map((x) => Math.tanh(x * gain)), sampleRate));
    else fs.copyFileSync(source, out);
    return { src, seconds: Number((samplesDecoded / sampleRate).toFixed(2)) };
}
