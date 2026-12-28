import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SITE = "https://wiki.resurviv.biz";
const dist = fileURLToPath(new URL("../dist", import.meta.url));
const files = new Set((await readdir(dist, { recursive: true })).map((file) => `/${file.split(path.sep).join("/")}`));
const pages = [...files].filter((file) => file.endsWith(".html"));

const broken = new Map();
let checked = 0;
for (const page of pages) {
    const text = await readFile(path.join(dist, page), "utf8");
    for (const [, name, value] of text.matchAll(/\s(href|src|data-sound|content)="([^"]*)"/g)) {
        let url = value.replace(/&amp;/g, "&").replace(/&#39;/g, "'");
        if (url.startsWith(`${SITE}/`)) url = url.slice(SITE.length);
        else if (name === "content" || /^(https?:|data:|#)/.test(url)) continue;
        checked++;
        const target = decodeURIComponent(url.replace(/[?#].*/, ""));
        // Case matters on GitHub Pages, so names are compared rather than looked up on disk.
        if (!files.has(target.endsWith("/") ? `${target}index.html` : target)) broken.set(url, page);
    }
}
if (!existsSync(path.join(dist, "404.html"))) broken.set("/404.html", "the build");
if (broken.size) {
    for (const [url, page] of [...broken].slice(0, 50)) console.error(`${url} is missing, linked from ${page}`);
    console.error(`${broken.size} broken links.`);
    process.exit(1);
}
console.log(`Checked ${checked} links and pictures on ${pages.length} pages. None are broken.`);
