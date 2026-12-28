import fs from "node:fs";
import path from "node:path";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { gameDir, outDir } from "./game.ts";

const W = 1200;
const H = 630;

/** The picture chat apps such as Discord show under a link to the wiki. */
export async function renderBanner() {
    GlobalFonts.registerFromPath(path.join(gameDir, "client/public/fonts/roboto-condensed-latin-700-normal.woff2"), "Banner Font");
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");
    const splash = await loadImage(path.join(gameDir, "client/public/img/main_splash.png"));
    const scale = Math.max(W / splash.width, H / splash.height);
    ctx.drawImage(splash, 0, 0, splash.width * scale, splash.height * scale);
    ctx.fillStyle = "rgba(8, 18, 4, 0.6)";
    ctx.fillRect(0, 0, W, H);

    ctx.shadowColor = "#000";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = ctx.shadowOffsetY = 6;
    ctx.textBaseline = "middle";

    // The title in the colors of the game's logo.
    ctx.font = '700 150px "Banner Font"';
    const title: [string, string][] = [["RE", "#ffe600"], ["SURVIV", "#ffffff"], [" WIKI", "#1dfc1d"]];
    let x = (W - title.reduce((sum, [text]) => sum + ctx.measureText(text).width, 0)) / 2;
    const [left, width] = [x - 40, W - 2 * (x - 40)];
    for (const [text, color] of title) {
        ctx.fillStyle = color;
        ctx.fillText(text, x, 281);
        x += ctx.measureText(text).width;
    }
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 10;
    ctx.strokeRect(left, 175, width, 180);

    ctx.font = '700 48px "Banner Font"';
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.fillText("Skins  •  Guns  •  Maps  •  Crates  •  Loot Tables", W / 2, 440);
    fs.writeFileSync(path.join(outDir, "img/site/banner.jpg"), await canvas.encode("jpeg", 88));
}
