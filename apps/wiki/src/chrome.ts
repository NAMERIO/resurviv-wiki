import type { Category } from "@resurviv-wiki/types";
import { COSMETICS, cosmeticUrl, groupUrl, PRIVATE_LOBBY, wiki } from "./data.ts";
import { DISCORD_URL, GAME_REPO_URL, GAME_URL, WIKI_REPO_URL } from "./holders.ts";
import { html, Raw } from "./html.ts";

const groupLink = (cat: Category, group: string, label = group): [string, string] => [
    label,
    groupUrl(cat, group),
];

const MENUS: [string, [label: string, url: string][]][] = [
    ["Explore", [["Main Page", "/"], ["Obstacles", "/obstacles/"], ["Changelog", "/changelog/"], ["Random Page", "/random/"]]],
    ["Buildings", [["All Buildings", "/buildings/"], ...["Landmarks", "Houses & Barns", "Warehouses & Containers", "Bunkers", "Camps & Towns", "Bridges", "Caches & Cover", "Rooms & Extras"].map((g) => groupLink("buildings", g))]],
    ["Main Weapons", [["All Guns", "/guns/"], ["Compare Guns", "/compare/"], groupLink("guns", "9mm"), groupLink("guns", "5.56mm"), groupLink("guns", "7.62mm"), groupLink("guns", "12 Gauge"), groupLink("guns", ".45 ACP"), ["Ammo", "/ammo/"]]],
    ["Other Weapons", [groupLink("melee", "Weapons", "Melee Weapons"), ["Throwables", "/throwables/"]]],
    ["Gameplay", [["How to Play", "/how-to-play/"], ["Codes and Puzzles", "/codes/"], ["Game Modes", "/modes/"], groupLink("modes", PRIVATE_LOBBY, "Private Lobby Modes"), ["Loot Tables", "/loot/"], ["Equipment", "/gear/"], ["Consumables", "/healing/"], ["Perks", "/perks/"], ["Streak Perks", "/streaks/"], ["Roles", "/roles/"]]],
    ["Cosmetics", [["All Cosmetics", "/cosmetics/"], ...COSMETICS.map((c): [string, string] => [c.name, cosmeticUrl(c)]), ["Survivr Pass", "/pass/"]]],
    ["Shop", [["Shop", "/shop/"], ["Golden Potatoes (GP)", "/gp/"], ["Bundles", "/bundles/"], ["Spin Crates", "/crates/"], ["Vault", "/vault/"], ["Market and Auctions", "/market/"]]],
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

export const header = (): Raw => html`<div class="topbar">
        <a class="topbar-brand" href="/"><img src="/img/obstacles/tree_01.webp" alt="" width="32" height="32" /><b>Resurviv Wiki</b></a>
        <form class="search" role="search" action="/search/">${icon("search")}<input type="search" name="q" placeholder="Search" aria-label="Search the wiki" autocomplete="off" />
            <div class="suggestions" hidden></div></form>
        <a class="play" href="${GAME_URL}">Play</a>
    </div>
    <div class="community">
        <a href="/" aria-label="Main page"><img class="community-logo" src="/img/obstacles/tree_01.webp" alt="" width="100" height="100" /></a>
        <div class="community-main"><a class="community-name" href="/">Resurviv Wiki</a>
            <nav class="menu" aria-label="Main">${MENUS.map(
                ([name, links]) => html`<details name="menu"><summary>${name}</summary><div>${links.map(([label, url]) => html`<a href="${url}">${label}</a>`)}</div></details>`,
            )}</nav></div>
        <div class="community-tools"><p><b>${wiki.entries.length.toLocaleString()}</b> pages</p><p data-visits hidden></p>
            <div><a href="/random/" title="Random page" aria-label="Random page">${icon("shuffle")}</a><button type="button" data-dark title="Dark theme" aria-label="Dark theme">${icon("moon")}</button><button type="button" data-wide title="Full width" aria-label="Full width">${icon("expand")}</button></div>
        </div>
    </div>`;

export const footer = (): Raw => html`<p>Made from the files of <a href="${GAME_REPO_URL}">resurviv</a> ${wiki.gameVersion}, licensed GPL-3.0.
    <a href="/attribution.txt">Artwork credits</a>. <a href="${GAME_URL}/privacy.html">Privacy policy</a>. <a href="${WIKI_REPO_URL}">Wiki source</a>.</p>`;
