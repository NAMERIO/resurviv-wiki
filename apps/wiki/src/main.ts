import "./style.css";
import { footer, header } from "./chrome.ts";
import { loadWiki, wiki } from "./data.ts";
import { mountDownloads } from "./download.ts";
import { html } from "./html.ts";
import { pageTitle, pathParts, resolvePage, search, searchUrl } from "./page.ts";
import { mountSounds, stopSound } from "./sound.ts";
import { mountSources } from "./sources.ts";
import { href, image } from "./ui.ts";
import { countVisit, totalVisits } from "./visits.ts";

const main = document.getElementById("main")!;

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
    for (const [id, content] of [["header", header], ["footer", footer]] as const) {
        const root = document.getElementById(id)!;
        if (!root.childElementCount) root.innerHTML = content().value;
    }
    const visits = document.querySelector<HTMLElement>("[data-visits]")!;
    totalVisits()
        .then((total) => {
            if (!total) return;
            visits.innerHTML = html`<b>${total.toLocaleString()}</b> ${total === 1 ? "visit" : "visits"}`.value;
            visits.hidden = false;
        })
        .catch(() => {});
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
        if (input.value.trim()) void navigate(searchUrl(input.value.trim()));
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

const samePage = (a: string, b: string) => pathParts(a).join("/") === pathParts(b).join("/");

let navigation = 0;

async function route() {
    const current = ++navigation;
    const { pathname, search: query } = location;
    if (pathParts(pathname)[0] === "random") {
        const entry = wiki.entries[Math.floor(Math.random() * wiki.entries.length)];
        history.replaceState(null, "", href(entry));
        return route();
    }
    const page = await resolvePage(pathname, new URLSearchParams(query));
    if (current !== navigation) return;

    // A built page is already in the document when it opens. Showing it again would make it flicker.
    const isBuilt = main.dataset.built !== undefined && samePage(main.dataset.built, pathname) && !new URLSearchParams(query).has("q");
    delete main.dataset.built;
    stopSound();
    if (page.address && page.address !== pathname + query) history.replaceState(history.state, "", page.address);
    document.title = pageTitle(page);
    if (!isBuilt) main.innerHTML = page.body.value;
    document.querySelectorAll<HTMLDetailsElement>(".menu details").forEach((menu) => (menu.open = false));
    document.querySelector<HTMLElement>(".suggestions")!.hidden = true;
    const y: number | undefined = history.state?.y;
    if (!isBuilt || y !== undefined) scrollTo(0, y ?? 0);
    try {
        await page.mount?.(main);
    } catch (error) {
        console.error(error);
        const drops = main.querySelector("[data-drops]");
        if (drops) drops.textContent = "The loot tables could not be loaded. Reload the page to try again.";
    }
}

let scrollTimer: ReturnType<typeof setTimeout> | undefined;
const saveScroll = () => {
    clearTimeout(scrollTimer);
    history.replaceState({ y: scrollY }, "");
};

function navigate(url: string) {
    saveScroll();
    if (url !== location.pathname + location.search) history.pushState(null, "", url);
    else history.replaceState(null, "");
    return route();
}

function mountRouter() {
    history.scrollRestoration = "manual";
    addEventListener("scroll", () => {
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(saveScroll, 200);
    }, { passive: true });
    addEventListener("popstate", () => {
        clearTimeout(scrollTimer);
        void route();
    });
    document.addEventListener("click", (event) => {
        if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
        if (!link || link.target || link.download || link.origin !== location.origin) return;
        if (/\.\w+$/.test(link.pathname) || link.hash) return;
        event.preventDefault();
        void navigate(link.pathname + link.search);
    });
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
    mountRouter();
    await route();
    countVisit();
} catch (error) {
    console.error(error);
    if (main.dataset.built === undefined) main.innerHTML = `<main class="page"><h1>The wiki could not be loaded</h1><p>Check your connection and reload the page.</p></main>`;
}
