import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";
import { build } from "vite";

const SITE = "https://wiki.resurviv.biz";
const BANNER = { url: "/img/site/banner.jpg?v=4", width: 1200, height: 567, card: "summary_large_image" };
const SHARE_SIZE = 512;
const SHARE_BACKGROUND = "#84ae50";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = path.join(root, "dist");
const temp = path.join(root, "node_modules/.prerender");

async function write(file, content) {
    const target = path.join(dist, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
}

async function each(items, limit, work) {
    const queue = [...items];
    await Promise.all(Array.from({ length: limit }, async () => {
        while (queue.length) await work(queue.pop());
    }));
}

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function replace(text, pattern, value) {
    if (!pattern.test(text)) throw new Error(`index.html has nothing that matches ${pattern}`);
    return text.replace(pattern, () => value);
}
const meta = (text, name, value) =>
    replace(text, new RegExp(`<meta (name|property)="${name}" content="[^"]*" />`), `<meta ${/^(description|twitter)/.test(name) ? "name" : "property"}="${name}" content="${escape(value)}" />`);

// Discord shows neither SVG nor transparent pictures well, so previews get PNG copies.
const shareUrl = (image) => `/share/${image.replace(/^img\//, "").replace(/\.\w+$/, "")}.png`;
async function sharePicture(image) {
    const file = path.join(dist, image);
    const inner = SHARE_SIZE - 64;
    let options = {};
    if (image.endsWith(".svg")) {
        const { width, height } = await sharp(file).metadata();
        options = { density: Math.min(2400, Math.max(72, (72 * inner) / Math.max(width, height))) };
    }
    const picture = await sharp(file, options).resize(inner, inner, { fit: "contain", background: "#0000" }).png().toBuffer();
    await write(shareUrl(image), await sharp(picture)
        .extend({ top: 32, bottom: 32, left: 32, right: 32, background: SHARE_BACKGROUND })
        .flatten({ background: SHARE_BACKGROUND })
        .png({ palette: true })
        .toBuffer());
}

await build({
    root,
    logLevel: "warn",
    build: { ssr: "src/prerender.ts", outDir: temp, emptyOutDir: true, copyPublicDir: false, rollupOptions: { output: { entryFileNames: "prerender.js" } } },
});
const wiki = await import(pathToFileURL(path.join(temp, "prerender.js")).href);
await rm(temp, { recursive: true });
wiki.setJsonReader(async (file) => JSON.parse(await readFile(path.join(dist, "data", file), "utf8")));
await wiki.loadWiki();

const shell = await readFile(path.join(dist, "index.html"), "utf8");
const noindex = (text) => replace(text, /<meta name="theme-color"/, `<meta name="robots" content="noindex" />\n    <meta name="theme-color"`);
// GitHub Pages shows this for addresses without a file. The wiki then works out the page, or says there is none.
await write("404.html", noindex(shell));

const chromed = replace(
    replace(shell, /<header id="header"><\/header>/, `<header id="header">${wiki.header().value}</header>`),
    /<footer id="footer"><\/footer>/, `<footer id="footer">${wiki.footer().value}</footer>`,
);

const images = new Set();
const sitemap = [];
const paths = await wiki.allPaths();
await each(paths, 32, async (url) => {
    const page = await wiki.resolvePage(url);
    if (page.title === "Page not found") throw new Error(`${url} has no page`);
    const canonical = page.canonical ?? url;
    let text = replace(chromed, /<div id="main" tabindex="-1">.*?<\/div>/s, `<div id="main" tabindex="-1" data-built="${escape(url)}">${page.body.value}</div>`);
    text = meta(text, "og:url", SITE + canonical);
    if (page.title) {
        text = replace(text, /<title>.*?<\/title>/, `<title>${escape(wiki.pageTitle(page))}</title>`);
        text = meta(text, "og:title", page.title);
        text = meta(text, "og:image:alt", page.title);
    }
    if (page.description) {
        text = meta(text, "description", page.description);
        text = meta(text, "og:description", page.description);
    }
    const picture = page.image ? { url: shareUrl(page.image), width: SHARE_SIZE, height: SHARE_SIZE, card: "summary" } : BANNER;
    if (page.image) images.add(page.image);
    text = meta(text, "og:image", SITE + picture.url);
    text = meta(text, "og:image:width", String(picture.width));
    text = meta(text, "og:image:height", String(picture.height));
    text = meta(text, "twitter:card", picture.card);
    text = page.hidden ? noindex(text) : replace(text, /<\/title>/, `</title>\n    <link rel="canonical" href="${SITE}${canonical}" />`);
    await write(`${decodeURIComponent(url)}index.html`, text);
    if (!page.hidden && canonical === url && !/^\/loot\/[^/]+\/./.test(url)) sitemap.push(url);
});

const names = new Map();
for (const image of images) {
    const other = names.get(shareUrl(image));
    if (other) throw new Error(`${image} and ${other} would share one preview picture`);
    names.set(shareUrl(image), image);
}
await each(images, 8, sharePicture);

await write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.sort().map((url) => `<url><loc>${SITE}${url}</loc></url>`).join("\n")}
</urlset>
`);
await write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Wrote ${paths.length} pages, ${images.size} preview pictures and a sitemap of ${sitemap.length}.`);
