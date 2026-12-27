import type { Category } from "@resurviv-wiki/types";
import "./style.css";
import { CATEGORIES, find, loadWiki, wiki } from "./data.ts";
import { html, Raw } from "./html.ts";
import { category, mountCategory } from "./pages/category.ts";
import { entryPage, mountEntry } from "./pages/entry.ts";
import { home } from "./pages/home.ts";
import { lootPage } from "./pages/loot.ts";
import { href, image, tiles } from "./ui.ts";

const main = document.getElementById("main")!;

const MENUS: [string, Category[]][] = [
    ["World", ["buildings", "obstacles", "modes"]],
    ["Weapons", ["guns", "melee", "throwables", "ammo"]],
    ["Items", ["healing", "gear", "perks", "roles"]],
    ["Cosmetics", ["skins", "emotes", "cosmetics"]],
];

function renderChrome() {
    const link = (id: Category) => {
        const c = CATEGORIES.find((c) => c.id === id)!;
        return html`<a href="#/${c.id}">${c.name}</a>`;
    };
    document.getElementById("header")!.innerHTML = html`<div class="header-inner">
        <a class="logo" href="#/" aria-label="Resurviv Wiki home"><img src="./img/site/logo.png" alt="" width="182" height="56" /><span>Wiki</span></a>
        <nav class="menu" aria-label="Main">${MENUS.map(
            ([name, ids]) => html`<details name="menu"><summary>${name}</summary><div>${ids.map(link)}${name === "World" && html`<a href="#/loot">Loot Tables</a>`}</div></details>`,
        )}<a href="#/random">Random page</a></nav>
        <form class="search" role="search"><input type="search" name="q" placeholder="Search the wiki" aria-label="Search the wiki" autocomplete="off" />
            <div class="suggestions" hidden></div></form>
    </div>`.value;
    document.getElementById("footer")!.innerHTML = html`<p>Made from the files of <a href="https://github.com/NAMERIO/resurviv">resurviv</a> ${wiki.gameVersion}, licensed GPL-3.0.
        <a href="./attribution.txt">Artwork credits</a>. <a href="https://github.com/NAMERIO/resurviv-wiki">Wiki source</a>.</p>`.value;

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

document.querySelector(".skip")!.addEventListener("click", (event) => {
    event.preventDefault();
    main.focus();
});

try {
    await loadWiki();
    renderChrome();
    addEventListener("hashchange", route);
    await route();
} catch (error) {
    console.error(error);
    main.innerHTML = `<main class="page"><h1>The wiki could not be loaded</h1><p>Check your connection and reload the page.</p></main>`;
}
