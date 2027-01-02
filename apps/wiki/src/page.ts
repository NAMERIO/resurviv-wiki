import type { Entry } from "@resurviv-wiki/types";
import { CATEGORIES, categoryName, find, groupBy, groupUrl, inCategory, loadLoot, slug, wiki } from "./data.ts";
import { html, Raw } from "./html.ts";
import { category, groupPage, mountCategory } from "./pages/category.ts";
import { entryPage, mountEntry } from "./pages/entry.ts";
import { changelog, howToPlay, pass } from "./pages/guides.ts";
import { codes } from "./pages/codes.ts";
import { compare, mountCompare } from "./pages/compare.ts";
import { home, mountHome } from "./pages/home.ts";
import { lootPage } from "./pages/loot.ts";
import { bundles, mountBundles, spinCrates } from "./pages/shop.ts";
import { goldenPotatoes, market, shop, vault } from "./pages/shopGuides.ts";
import { href, tiles } from "./ui.ts";

export interface Page {
    title: string;
    body: Raw;
    description?: string;
    image?: string;
    canonical?: string;
    address?: string;
    hidden?: boolean;
    mount?: (root: HTMLElement) => void | Promise<void>;
}

export const SITE_NAME = "Resurviv Wiki";
export const pageTitle = (page: Page) => (page.title ? `${page.title} | ${SITE_NAME}` : SITE_NAME);

export const pathParts = (path: string) =>
    path.split("/").filter(Boolean).map((part) => {
        try {
            return decodeURIComponent(part);
        } catch {
            return part;
        }
    });

export function search(text: string): Entry[] {
    const query = text.trim().toLowerCase();
    if (!query) return [];
    const score = (name: string) => (name === query ? 0 : name.startsWith(query) ? 1 : name.includes(` ${query}`) ? 2 : 3);
    return wiki.entries
        .filter((e) => e.name.toLowerCase().includes(query) || e.id.toLowerCase() === query)
        .sort((a, b) => score(a.name.toLowerCase()) - score(b.name.toLowerCase()) || a.name.length - b.name.length);
}
export const searchUrl = (query: string) => `/search/?q=${encodeURIComponent(query)}`;

const notFound = (what: string): Page => ({
    title: "Page not found",
    hidden: true,
    body: html`<main class="page"><h1>Page not found</h1>
        <p>There is no page for “${what}”. Search for it above or go back to the <a href="/">main page</a>.</p></main>`,
});

const plain = (text: string) =>
    text.replace(/\[\[(.+?)(?:\|(.+?))?\]\]/g, (_, id, label) => label ?? find(id)?.name ?? id);

function describe(entry: Entry): string {
    const kind = entry.group === categoryName(entry.cat) ? entry.group : `${categoryName(entry.cat)}, ${entry.group}`;
    let text = `${entry.name} in ReSurviv (${kind}).`;
    if (entry.lore) text += ` ${entry.lore}`;
    if (entry.cat === "buildings") text += " See its roof, inside and everything you can find in it.";
    const facts = entry.info.flatMap((g) => g.rows).filter(([label]) => label !== "Game ID");
    for (const [label, value] of facts) {
        const next = ` ${label}: ${plain(value)}.`;
        if (text.length + next.length > 200) break;
        text += next;
    }
    if (entry.cat !== "buildings" && !facts.length && "ownable" in entry && entry.ownable) text += " See how to get it and who holds it.";
    return text;
}

const sharePicture = (entry: Entry) => ("skin" in entry && entry.skin ? entry.skin.portrait : entry.img);

async function loot(mode?: string, tier?: string): Promise<Page | undefined> {
    try {
        const page = await lootPage(mode, tier);
        return page && {
            ...page,
            description: tier ? `What ${page.title} gives in ReSurviv, with the chance of each item.` : "The odds of every item in ReSurviv's loot tables, for each game mode.",
            image: mode && find(`mode-${mode}`)?.img,
        };
    } catch (error) {
        if (import.meta.env.SSR) throw error;
        return { title: "Loot tables", body: html`<main class="page"><h1>Loot tables</h1><p>The loot tables could not be loaded. Reload the page to try again.</p></main>` };
    }
}

async function resolve(parts: string[], query: URLSearchParams): Promise<Page | undefined> {
    const [first, second, third] = parts;
    if (!first) return { title: "", body: home(), mount: mountHome };
    if (parts.length > (first === "group" || first === "loot" ? 3 : 2)) return undefined;
    switch (first) {
        case "how-to-play":
            return second ? undefined : { title: "How to Play", body: howToPlay(), description: "The basics and default controls of ReSurviv." };
        case "codes":
            return second ? undefined : { title: "Codes and Puzzles", body: await codes(), image: wiki.puzzles[0].image.src, description: "Every bunker code and door puzzle in ReSurviv, with pictures: the Eye Bunker, Chrysanthemum Bunker, Saloon and Club." };
        case "compare":
            return second ? undefined : { title: "Compare Guns", body: compare(query), mount: mountCompare, image: find("ak47")?.img, description: "Compare any two guns in ReSurviv side by side: damage, DPS, time to kill, reload, range and spread." };
        case "changelog":
            return second ? undefined : { title: "Changelog", body: await changelog(), description: "What changed in each version of ReSurviv." };
        case "pass": {
            const body = pass(second);
            return body && {
                title: second ? `Survivr Pass Season ${second}` : "Survivr Pass", body, image: "img/game/pass-premium-badge.svg",
                description: "Every reward of the Survivr Pass in ReSurviv, level by level.",
                canonical: second === String(wiki.passes[0].season) ? "/pass/" : undefined,
            };
        }
        case "shop":
            return second ? undefined : { title: "Shop", body: shop(), image: "img/game/shop_icon.svg", description: "Everything in ReSurviv's shop: bundles, spin crates, the Vault, the market, auctions and events." };
        case "gp":
            return second ? undefined : { title: "Golden Potatoes (GP)", body: goldenPotatoes(), image: "img/game/currency-potato-sack.svg", description: "What GP is in ReSurviv, every way to earn it for free and what to spend it on." };
        case "vault":
            return second ? undefined : { title: "Vault", body: vault(), image: "img/game/vault-icon.png", description: "The Weekly Melee and the free Weekly Wheel in ReSurviv's Vault, with every item you can get." };
        case "market":
            return second ? undefined : { title: "Market and Auctions", body: market(), image: "img/game/shop_icon.svg", description: "How to buy, sell and auction cosmetics for GP in ReSurviv." };
        case "crates": {
            const crate = second ? wiki.crates.find((c) => c.id === second) : wiki.crates[0];
            const body = spinCrates(second);
            return body && crate && {
                title: second ? `${crate.name} Spin Crate` : "Spin Crates", body, image: crate.img,
                description: `Every item in ReSurviv's spin crates and the chance to get it.`,
                canonical: second === wiki.crates[0].id ? "/crates/" : undefined,
            };
        }
        case "bundles": {
            const bundle = wiki.bundles.find((b) => b.id === second);
            if (second && !bundle) return undefined;
            return {
                title: bundle ? `${bundle.name} Bundle` : "Bundles", body: bundles(), image: "img/site/bundle.webp",
                description: bundle
                    ? `${bundle.name}, a bundle for ${bundle.price} GP in ReSurviv: ${bundle.items.map((id) => find(id)?.name).filter(Boolean).join(", ")}.`
                    : "Every cosmetic bundle in ReSurviv, what is in it and what it costs.",
                canonical: bundle && "/bundles/",
                mount: (root) => mountBundles(root, second),
            };
        }
        case "search": {
            const text = query.get("q") ?? second ?? "";
            const found = search(text);
            return {
                title: text ? `Search: ${text}` : "Search", hidden: true, address: second && searchUrl(text),
                body: html`<main class="page"><h1>Search results</h1><p>${text ? html`${found.length} pages match “${text}”.` : "Type a name in the search box above."}</p>${tiles(found)}</main>`,
            };
        }
        case "random":
            return second ? undefined : { title: "Random page", hidden: true, body: html`<p class="loading">Picking a page…</p>` };
        case "loot":
            return loot(second, third);
    }
    const cat = CATEGORIES.find((c) => c.id === (first === "group" ? second : first));
    if (!cat) return undefined;
    if (first === "group") {
        const group = inCategory(cat.id).find((e) => slug(e.group) === slug(third ?? ""))?.group;
        const body = group && groupPage(cat.id, group);
        if (!body) return undefined;
        const members = inCategory(cat.id).filter((e) => e.group === group);
        return {
            title: group, body, canonical: groupUrl(cat.id, group), address: groupUrl(cat.id, group), image: members[0].img,
            description: `All ${members.length} pages about ${group} (${cat.name}) in ReSurviv: ${members.slice(0, 6).map((e) => e.name).join(", ")}${members.length > 6 ? " and more" : ""}.`,
        };
    }
    if (!second) {
        return {
            title: cat.name, body: category(cat.id), image: find(cat.icon)?.img,
            description: `${cat.name} in ReSurviv. ${cat.blurb}.`,
            mount: (root) => mountCategory(root, cat.id),
        };
    }
    const entry = find(second);
    return entry && {
        title: entry.name, body: entryPage(entry), description: describe(entry), image: sharePicture(entry),
        canonical: href(entry),
        mount: (root) => mountEntry(root, entry, second),
    };
}

export async function resolvePage(path: string, query = new URLSearchParams()): Promise<Page> {
    const parts = pathParts(path);
    return (await resolve(parts, query)) ?? notFound(parts.at(-1) ?? "");
}

export async function allPaths(): Promise<string[]> {
    const loot = await loadLoot();
    const paths = [
        "/", "/how-to-play/", "/codes/", "/compare/", "/changelog/", "/search/", "/random/", "/pass/", "/shop/", "/gp/", "/vault/", "/market/", "/crates/", "/bundles/", "/loot/",
        ...wiki.passes.map((p) => `/pass/${p.season}/`),
        ...wiki.crates.map((c) => `/crates/${c.id}/`),
        ...wiki.bundles.map((b) => `/bundles/${b.id}/`),
        ...Object.entries(loot).flatMap(([mode, tiers]) => [`/loot/${mode}/`, ...Object.keys(tiers).map((t) => `/loot/${mode}/${encodeURIComponent(t)}/`)]),
        ...CATEGORIES.flatMap(({ id }) => [`/${id}/`, ...[...groupBy(inCategory(id), (e) => e.group).keys()].map((g) => groupUrl(id, g))]),
        ...wiki.entries.map(href),
        ...Object.keys(wiki.aliases).flatMap((id) => {
            const entry = find(id);
            return entry ? [`/${entry.cat}/${encodeURIComponent(id)}/`] : [];
        }),
    ];
    return [...new Set(paths)];
}
