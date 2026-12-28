import fs from "node:fs";
import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { gameDir, outDir } from "./game.ts";

type Point = [x: number, y: number];

/** Letters as pen strokes, to match the logo's rounded handwriting. 1 is the height of a letter. */
const LETTERS: Record<string, { width: number; strokes: Point[][] }> = {
    W: { width: 1.12, strokes: [[[0, 0], [0.25, 1], [0.55, 0.25], [0.8, 1], [1.1, -0.04]]] },
    I: { width: 0.02, strokes: [[[0, 0], [0.02, 1]]] },
    K: { width: 0.68, strokes: [[[0.02, 0], [0, 1]], [[0.62, -0.02], [0.06, 0.55], [0.66, 1.02]]] },
};
const GAP = 0.36;

/** The picture chat apps such as Discord show under a link to the wiki: the game's banner with "WIKI" added. */
export async function renderBanner() {
    const art = await loadImage(path.join(gameDir, "client/public/img/github_banner.png"));
    // Only the part around the logo: the whole banner is so wide that chat apps show it as a thin strip.
    const [cropX, cropWidth] = [337, 1400];
    const scale = 1200 / cropWidth;
    const canvas = createCanvas(1200, Math.floor(art.height * scale));
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.translate(-cropX, 0);
    ctx.drawImage(art, 0, 0);

    // Below the logo, which is centered on x 1035 of the picture.
    const [center, top, height] = [1035, 482, 120];
    const word = [..."WIKI"];
    let x = center - ((word.reduce((sum, l) => sum + LETTERS[l].width, 0) + GAP * (word.length - 1)) * height) / 2;
    const strokes: Point[][] = [];
    word.forEach((letter, i) => {
        const y = top + (i % 2 ? -0.03 : 0.02) * height;
        for (const stroke of LETTERS[letter].strokes) strokes.push(stroke.map(([a, b]) => [x + a * height, y + b * height]));
        x += (LETTERS[letter].width + GAP) * height;
    });

    ctx.lineCap = ctx.lineJoin = "round";
    const draw = (color: string, width: number, offset = 0) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        for (const stroke of strokes) {
            ctx.beginPath();
            for (const [a, b] of stroke) ctx.lineTo(a + offset, b + offset);
            ctx.stroke();
        }
    };
    for (let offset = 22; offset >= 0; offset--) draw("#000", 46, offset);
    draw("#444", 46);
    draw("#fff", 30);
    fs.writeFileSync(path.join(outDir, "img/site/banner.jpg"), await canvas.encode("jpeg", 90));
}
