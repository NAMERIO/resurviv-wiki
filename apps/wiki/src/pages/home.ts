import { CATEGORIES, find, inCategory, wiki } from "../data.ts";
import { html, Raw } from "../html.ts";
import { href, image, tiles } from "../ui.ts";

const FEATURED = [
    "mansion_structure_01", "club_complex_01", "bank_01", "police_01",
    "bunker_structure_02", "casino_complex_01", "greenhouse_01", "saloon_structure_01",
];

/** Picks that change once a day rather than on every visit. */
function daily<T>(items: T[], count: number): T[] {
    const day = Math.floor(Date.now() / 86_400_000);
    const step = 37;
    return Array.from({ length: Math.min(count, items.length) }, (_, i) => items[(day * 11 + i * step) % items.length]);
}

export function home(): Raw {
    const skins = inCategory("skins").filter((s) => (s.rarity ?? 0) >= 3);
    return html`<main class="page with-rail">
        <article>
            <section class="welcome">
                <h1>Welcome to the Resurviv Wiki</h1>
                <p>A guide to <a href="https://resurviv.biz">resurviv.biz</a>, the 2D battle royale that brings surviv.io back.
                Every number and picture here comes straight from the game's files.</p>
            </section>
            <section><h2>Browse the wiki</h2>
                <div class="portals">${CATEGORIES.map((c) => {
                    const icon = find(c.icon) ?? inCategory(c.id)[0];
                    return html`<a class="portal" href="#/${c.id}">
                        ${image(icon, 64)}<span><b>${c.name}</b><small>${c.blurb}</small></span></a>`;
                })}</div>
            </section>
            <section><h2>Featured buildings</h2>${tiles(FEATURED.map(find).filter((e) => e !== undefined))}</section>
            <section><h2>Skins of the day</h2>${tiles(daily(skins, 10))}</section>
        </article>
        <aside class="rail">
            <section><h2>Play</h2><a class="button" href="https://resurviv.biz">Play Resurviv</a></section>
            <section><h2>This wiki</h2><dl>
                ${CATEGORIES.slice(0, 5).map((c) => html`<div class="row"><dt>${c.name}</dt><dd>${inCategory(c.id).length}</dd></div>`)}
                <div class="row"><dt>All pages</dt><dd>${wiki.entries.length}</dd></div>
                <div class="row"><dt>Game version</dt><dd>${wiki.gameVersion}</dd></div>
            </dl></section>
            <section><h2>Popular pages</h2><ul>${["ak47", "mosin", "frag", "healthkit", "airdrop_crate_01", "bunker_structure_01", "mode-br_main"]
                .map(find)
                .filter((e) => e !== undefined)
                .map((e) => html`<li><a href="${href(e)}">${e.name}</a></li>`)}
                <li><a href="#/loot">Loot tables</a></li></ul></section>
        </aside>
    </main>`;
}
