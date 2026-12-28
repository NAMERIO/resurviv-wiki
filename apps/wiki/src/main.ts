import type { Category } from "@resurviv-wiki/types";
import "./style.css";
import { CATEGORIES, COSMETICS, cosmeticUrl, find, loadWiki, PRIVATE_LOBBY, wiki } from "./data.ts";
import { html, Raw } from "./html.ts";
import { mountDownloads } from "./download.ts";
import { DISCORD_URL, GAME_REPO_URL, GAME_URL, WIKI_REPO_URL } from "./holders.ts";
import { category, groupPage, mountCategory } from "./pages/category.ts";
import { entryPage, mountEntry } from "./pages/entry.ts";
import { changelog, howToPlay, pass } from "./pages/guides.ts";
import { home, mountHome } from "./pages/home.ts";
import { lootPage } from "./pages/loot.ts";
import { bundles, mountBundles, spinCrates } from "./pages/shop.ts";
import { mountSounds } from "./sound.ts";
import { mountSources } from "./sources.ts";
import { href, image, tiles } from "./ui.ts";
import { countVisit, totalVisits } from "./visits.ts";

const main = document.getElementById("main")!;

const groupLink = (cat: Category, group: string, label = group): [string, string] => [
    label,
    `#/group/${cat}/${encodeURIComponent(group)}`,
];

const MENUS: [string, [label: string, url: string][]][] = [
    ["Explore", [["Main Page", "#/"], ["Obstacles", "#/obstacles"], ["Changelog", "#/changelog"], ["Random Page", "#/random"]]],
    ["Buildings", [["All Buildings", "#/buildings"], ...["Landmarks", "Houses & Barns", "Warehouses & Containers", "Bunkers", "Camps & Towns", "Bridges", "Caches & Cover", "Rooms & Extras"].map((g) => groupLink("buildings", g))]],
    ["Main Weapons", [["All Guns", "#/guns"], groupLink("guns", "9mm"), groupLink("guns", "5.56mm"), groupLink("guns", "7.62mm"), groupLink("guns", "12 Gauge"), groupLink("guns", ".45 ACP"), ["Ammo", "#/ammo"]]],
    ["Other Weapons", [groupLink("melee", "Weapons", "Melee Weapons"), ["Throwables", "#/throwables"]]],
    ["Gameplay", [["How to Play", "#/how-to-play"], ["Game Modes", "#/modes"], groupLink("modes", PRIVATE_LOBBY, "Private Lobby Modes"), ["Loot Tables", "#/loot"], ["Equipment", "#/gear"], ["Consumables", "#/healing"], ["Perks", "#/perks"], ["Streak Perks", "#/streaks"], ["Roles", "#/roles"]]],
    ["Cosmetics", [["All Cosmetics", "#/cosmetics"], ...COSMETICS.map((c): [string, string] => [c.name, cosmeticUrl(c)]), ["Spin Crates", "#/crates"], ["Bundles", "#/bundles"], ["Survivr Pass", "#/pass"]]],
    ["Community", [["Play Resurviv", GAME_URL], ["Player Leaderboard", `${GAME_URL}/stats/?type=rank&t=daily`], ["Discord", DISCORD_URL], ["Wiki Source", WIKI_REPO_URL]]],
];

const ICONS = {
    shuffle: "M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5",
    moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z",
    expand: "M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5",
    search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 21 21",
};
const icon = (name: keyof typeof ICONS) =>
    html`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${ICONS[name]}" /></svg>`;

/** Toggles a class on <html> and remembers it. */
function bindToggle(selector: string, name: string) {
    const button = document.querySelector<HTMLButtonElement>(selector)!;
    const root = document.documentElement;
    const apply = (on: boolean) => {
        root.classList.toggle(name, on);
        button.ariaPressed = String(on);
    };
    try {
        apply(localStorage.getItem(`wiki-${name}`) === "1");
    } catch {}
    button.addEventListener("click", () => {
        const on = !root.classList.contains(name);
        apply(on);
        try {
            localStorage.setItem(`wiki-${name}`, on ? "1" : "0");
        } catch {}
    });
}

function renderChrome() {
    document.getElementById("header")!.innerHTML = html`<div class="topbar">
        <a class="topbar-brand" href="#/"><img src="./img/obstacles/tree_01.webp" alt="" width="32" height="32" /><b>Resurviv Wiki</b></a>
        <form class="search" role="search">${icon("search")}<input type="search" name="q" placeholder="Search" aria-label="Search the wiki" autocomplete="off" />
            <div class="suggestions" hidden></div></form>
        <a class="play" href="${GAME_URL}">Play</a>
    </div>
    <div class="community">
        <a href="#/" aria-label="Main page"><img class="community-logo" src="./img/obstacles/tree_01.webp" alt="" width="100" height="100" /></a>
        <div class="community-main"><a class="community-name" href="#/">Resurviv Wiki</a>
            <nav class="menu" aria-label="Main">${MENUS.map(
                ([name, links]) => html`<details name="menu"><summary>${name}</summary><div>${links.map(([label, url]) => html`<a href="${url}">${label}</a>`)}</div></details>`,
            )}</nav></div>
        <div class="community-tools"><p><b>${wiki.entries.length.toLocaleString()}</b> pages</p><p data-visits hidden></p>
            <div><a href="#/random" title="Random page" aria-label="Random page">${icon("shuffle")}</a><button type="button" data-dark title="Dark theme" aria-label="Dark theme">${icon("moon")}</button><button type="button" data-wide title="Full width" aria-label="Full width">${icon("expand")}</button></div>
        </div>
    </div>`.value;
    document.getElementById("footer")!.innerHTML = html`<p>Made from the files of <a href="${GAME_REPO_URL}">resurviv</a> ${wiki.gameVersion}, licensed GPL-3.0.
        <a href="./attribution.txt">Artwork credits</a>. <a href="${GAME_URL}/privacy.html">Privacy policy</a>. <a href="${WIKI_REPO_URL}">Wiki source</a>.</p>`.value;
    const visits = document.querySelector<HTMLElement>("[data-visits]")!;
    totalVisits()
        .then((total) => {
            if (!total) return;
            visits.innerHTML = html`<b>${total.toLocaleString()}</b> ${total === 1 ? "visit" : "visits"}`.value;
            visits.hidden = false;
        })
        .catch(() => {}); // Stays hidden without a number.
    bindToggle("[data-dark]", "dark");
    bindToggle("[data-wide]", "wide");

    const form = document.querySelector<HTMLFormElement>(".search")!;
    const input = form.querySelector("input")!;
    const box = form.querySelector<HTMLElement>(".suggestions")!;
    const close = () => (box.hidden = true);
    input.addEventListener("input", () => {
        const found = search(input.value).slice(0, 8);
        box.hidden = !found.length;
        box.innerHTML = html`${found.map((e) => html`<a href="${href(e)}">${image(e, 28)}<span>${e.name}</span><small>${e.group}</small></a>`)}`.value;
    });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        close();
        if (input.value.trim()) location.hash = `#/search/${encodeURIComponent(input.value.trim())}`;
    });
    form.addEventListener("focusout", (event) => {
        if (!form.contains(event.relatedTarget as Node | null)) close();
    });
    form.addEventListener("keydown", (event) => event.key === "Escape" && close());
    // Keeps focus in the form while a suggestion is pressed, so its click still lands.
    box.addEventListener("mousedown", (event) => event.preventDefault());
    document.addEventListener("click", (event) => {
        document.querySelectorAll<HTMLDetailsElement>(".menu details[open]").forEach((menu) => {
            if (!menu.contains(event.target as Node)) menu.open = false;
        });
    });
}

function search(text: string) {
    const query = text.trim().toLowerCase();
    if (!query) return [];
    const score = (name: string) => (name === query ? 0 : name.startsWith(query) ? 1 : name.includes(` ${query}`) ? 2 : 3);
    return wiki.entries
        .filter((e) => e.name.toLowerCase().includes(query) || e.id.toLowerCase() === query)
        .sort((a, b) => score(a.name.toLowerCase()) - score(b.name.toLowerCase()) || a.name.length - b.name.length);
}

const notFound = (what: string) => html`<main class="page"><h1>Page not found</h1>
    <p>There is no page for “${what}”. Search for it above or go back to the <a href="#/">main page</a>.</p></main>`;

let navigation = 0;

async function route() {
    const current = ++navigation;
    const parts = location.hash.replace(/^#\/?/, "").split("/").map((part) => {
        try {
            return decodeURIComponent(part);
        } catch {
            return part;
        }
    });
    const [first, second, third] = parts;
    let title = "";
    let body: Raw;
    let mount: (() => void | Promise<void>) | undefined;

    if (first === "random") {
        const entry = wiki.entries[Math.floor(Math.random() * wiki.entries.length)];
        location.replace(href(entry));
        return;
    }
    if (!first) {
        body = home();
        mount = () => mountHome(main);
    } else if (first === "how-to-play") {
        title = "How to Play";
        body = howToPlay();
    } else if (first === "pass") {
        const page = pass(second);
        title = page ? "Survivr Pass" : "Page not found";
        body = page ?? notFound(parts.join("/"));
    } else if (first === "crates") {
        const page = spinCrates(second);
        title = page ? "Spin Crates" : "Page not found";
        body = page ?? notFound(parts.join("/"));
    } else if (first === "bundles") {
        title = "Bundles";
        body = bundles();
        mount = () => mountBundles(main, second);
    } else if (first === "changelog") {
        title = "Changelog";
        body = await changelog();
    } else if (first === "group") {
        const cat = CATEGORIES.find((c) => c.id === second);
        const page = cat && groupPage(cat.id, third ?? "");
        title = page ? third : "Page not found";
        body = page ?? notFound(third ?? "");
    } else if (first === "search") {
        const found = search(second ?? "");
        title = `Search: ${second ?? ""}`;
        body = html`<main class="page"><h1>Search results</h1><p>${found.length} pages match “${second ?? ""}”.</p>${tiles(found)}</main>`;
    } else if (first === "loot") {
        let page: Awaited<ReturnType<typeof lootPage>>;
        try {
            page = await lootPage(second, third);
        } catch {
            page = { title: "Loot tables", body: html`<main class="page"><h1>Loot tables</h1><p>The loot tables could not be loaded. Reload the page to try again.</p></main>` };
        }
        title = page?.title ?? "Page not found";
        body = page?.body ?? notFound(parts.join("/"));
    } else {
        const cat = CATEGORIES.find((c) => c.id === first);
        const entry = second ? find(second) : undefined;
        if (cat && entry) {
            title = entry.name;
            body = entryPage(entry);
            mount = () => mountEntry(main, entry, second);
        } else if (cat && !second) {
            title = cat.name;
            body = category(cat.id);
            mount = () => mountCategory(main, cat.id);
        } else {
            title = "Page not found";
            body = notFound(second ?? first);
        }
    }
    if (current !== navigation) return;

    document.title = title ? `${title} | Resurviv Wiki` : "Resurviv Wiki";
    main.innerHTML = body.value;
    document.querySelectorAll<HTMLDetailsElement>(".menu details").forEach((menu) => (menu.open = false));
    document.querySelector<HTMLElement>(".suggestions")!.hidden = true;
    scrollTo(0, 0);
    try {
        await mount?.();
    } catch (error) {
        console.error(error);
        const drops = main.querySelector("[data-drops]");
        if (drops) drops.textContent = "The loot tables could not be loaded. Reload the page to try again.";
    }
}

// Links that leave the wiki open in a new tab. Set on click so it also covers content added later.
document.addEventListener(
    "click",
    (event) => {
        const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
        if (link && link.origin !== location.origin) {
            link.target = "_blank";
            link.rel = "noopener";
        }
    },
    true,
);

document.querySelector(".skip")!.addEventListener("click", (event) => {
    event.preventDefault();
    main.focus();
});

try {
    await loadWiki();
    renderChrome();
    mountSounds();
    mountDownloads(main);
    mountSources(main);
    addEventListener("hashchange", route);
    await route();
    countVisit();
} catch (error) {
    console.error(error);
    main.innerHTML = `<main class="page"><h1>The wiki could not be loaded</h1><p>Check your connection and reload the page.</p></main>`;
}
