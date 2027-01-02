import { mountAds, sideAds } from "../ads.ts";
import { find, groupBy, groupUrl, inCategory, wiki } from "../data.ts";
import diceIcon from "../assets/dice.svg";
import traprushIcon from "../assets/traprush.png";
import { DISCORD_URL, GAME_REPO_URL, GAME_URL, KOFI_URL, TRAPRUSH_URL, WIKI_REPO_URL, YOUTUBE_URL } from "../holders.ts";
import { html, Raw } from "../html.ts";
import { href, panel, tiles } from "../ui.ts";
import { loadReleases, releaseNotes } from "./guides.ts";

const game = (file: string) => `/img/game/${file}`;
const crates = groupUrl("obstacles", "Crates & Containers");

const cards = (): [string, string, string][] => [
    ["Cosmetics", "/cosmetics/", game("loadout-outfit.svg")],
    ["Maps & Modes", "/modes/", game("star.svg")],
    ["Equipment", "/gear/", game("loot-pack-02.svg")],
    ["Crates", crates, "/img/obstacles/crate_01.webp"],
    ["Buildings", "/buildings/", "/img/buildings/house_red_01-roof.webp"],
    ["Loot Tables", "/loot/", diceIcon],
    ["Codes and Puzzles", "/codes/", "/img/obstacles/control_panel_02b.webp"],
    ["Consumables", "/healing/", game("loot-medical-bandage.svg")],
    ["Perks", "/perks/", `/${find("endless_ammo")?.img ?? "img/game/star.svg"}`],
    ["Streak Perks", "/streaks/", `/${find("streak_invigorated")!.img}`],
    ["Roles", "/roles/", "/img/items/outfitMedic.webp"],
    ["Obstacles", "/obstacles/", "/img/obstacles/bush_01.webp"],
    ["Compare Guns", "/compare/", game("loot-weapon-ak.svg")],
    ["Shop", "/shop/", game("shop_icon.svg")],
    ["Spin Crates", "/crates/", `/${wiki.crates[0].img}`],
    ["Bundles", "/bundles/", "/img/site/bundle.webp"],
    ["Survivr Pass", "/pass/", game("pass-premium-badge.svg")],
    ["Changelog", "/changelog/", game("news.svg")],
    ["How to Play", "/how-to-play/", "/img/items/outfitBase.webp"],
];

const card = ([label, url, src]: [string, string, string]) =>
    html`<a class="card" href="${url}"><img src="${src}" alt="" width="100" height="100" /><b>${label}</b></a>`;

const FEATURED = [
    "mansion_structure_01", "club_complex_01", "bank_01", "police_01",
    "bunker_structure_02", "casino_complex_01", "greenhouse_01", "saloon_structure_01",
];

const DISCORD_ICON =
    "M20.3 4.4A19.8 19.8 0 0 0 15.4 2.9l-.6 1.3a18.3 18.3 0 0 0-5.6 0l-.6-1.3a19.7 19.7 0 0 0-4.9 1.5C.5 9.1-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.3-2a13 13 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4a13 13 0 0 1-2 1l1.3 2a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.7ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z";

export function home(): Raw {
    const images = wiki.entries.reduce(
        (sum, e) => sum + (e.cat === "buildings" ? e.variants.reduce((n, v) => n + v.views.length, 0) : 1),
        0,
    );
    return html`<main class="page">
        <h1 class="plain">Home</h1>
        <p class="notice">Resurviv is a community recreation of surviv.io, which shut down in 2023. Play it at <a href="${GAME_URL}">${GAME_URL}</a></p>
        <div class="home">
            <div>
                ${panel("Welcome to the Resurviv Wiki!", html`<div class="green">
                    <p><a href="${GAME_URL}">ReSurviv</a> is a free-to-play clone of the original Surviv.io, bringing back the classic 2D shooter experience with new game modes, competitive clans, seasonal events, and exclusive cosmetics.</p>
                    <ul>
                        <li><b>Battle Royale</b> – Loot weapons, gather supplies, and fight to be the last one standing.</li>
                        <li><b>Deathmatch</b> – Choose your weapons and equipment from your loadout and jump straight into the action. No looting required.</li>
                    </ul>
                    <p>Play solo or with friends, climb the leaderboards, and compete in clan wars.</p>
                    <p class="center"><b>The Resurviv Wiki currently has ${wiki.entries.length.toLocaleString()} articles and ${images.toLocaleString()} images.</b></p>
                </div>`)}
                ${panel("Resurviv Pages:", html`
                    <div class="cards two">
                        <div class="card event"><i>Today's Mode:</i><div data-event><p>Loading…</p></div></div>
                        ${card(["Guns", "/guns/", game("loot-weapon-m9-dual.svg")])}
                    </div>
                    <div class="cards">${cards().map(card)}</div>`)}
                ${panel("Featured Buildings:", tiles(FEATURED.map(find).filter((e) => e !== undefined)))}
                ${panel("All Buildings:", html`<dl class="index">${[...groupBy(inCategory("buildings"), (e) => e.group)].map(
                    ([group, list]) => html`<dt><a href="${groupUrl("buildings", group)}">${group}</a> <small>${list.length}</small></dt>
                        <dd>${list.map((e) => html`<a href="${href(e)}">${e.name}</a>`)}</dd>`,
                )}</dl>`)}
                ${panel("Quick Links:", html`<div class="cards links">
                    ${card(["Play Resurviv", GAME_URL, "/img/obstacles/tree_01.webp"])}
                    ${card(["TrapRush", TRAPRUSH_URL, traprushIcon])}
                    <a class="card" href="${DISCORD_URL}"><svg viewBox="0 0 24 24" width="100" height="100" fill="#fff" aria-hidden="true"><path d="${DISCORD_ICON}" /></svg><b>Discord</b></a>
                    <a class="card" href="${YOUTUBE_URL}"><svg viewBox="0 0 24 24" width="100" height="100" aria-hidden="true"><rect x="1" y="4" width="22" height="16" rx="4.5" fill="#f00" /><path d="M9.7 8.3v7.4l6.3-3.7z" fill="#fff" /></svg><b>YouTube</b></a>
                    ${card(["Ko-fi", KOFI_URL, game("icon_kofi.png")])}
                    ${card(["Game Code", GAME_REPO_URL, game("icon_github.svg")])}
                    ${card(["Wiki Code", WIKI_REPO_URL, game("icon_github.svg")])}
                </div>`)}
            </div>
            <div><section class="panel news" tabindex="0" aria-label="What's New"><h2>What's New!</h2><div class="green" data-news><p>Loading…</p></div></section>${sideAds()}</div>
        </div>
    </main>`;
}

const TEAMS: Record<number, string> = { 1: "Solo", 2: "Duo", 4: "Squad" };

async function currentModes(): Promise<Raw> {
    const res = await fetch(`${GAME_URL}/api/site_info`, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(String(res.status));
    const info: { modes: { mapName: string; teamMode: number; enabled: boolean }[] } = await res.json();
    const active = info.modes.filter((m) => m.enabled);
    return html`${active.map((m) => {
        const entry = find(`mode-${m.mapName}`);
        return entry && html`<p><img src="/${entry.img}" alt="" width="34" height="34" /> <a href="${href(entry)}">${entry.name}</a> (${TEAMS[m.teamMode] ?? `Teams of ${m.teamMode}`})</p>`;
    })}`;
}

export function mountHome(root: HTMLElement) {
    mountAds(root);
    const event = root.querySelector("[data-event]")!;
    const news = root.querySelector("[data-news]")!;
    currentModes()
        .then((modes) => (event.innerHTML = modes.value.trim() || "<p>No modes are open right now.</p>"))
        .catch(() => (event.innerHTML = `<p><a href="/modes/">See all game modes</a></p>`));
    loadReleases()
        .then((list) => {
            news.innerHTML = html`${list.slice(0, 4).map(releaseNotes)}<p><a href="/changelog/">Full changelog</a></p>`.value;
        })
        .catch(() => (news.innerHTML = "<p>The changelog could not be loaded.</p>"));
}
