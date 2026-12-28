import type { Bundle, SpinCrate } from "@resurviv-wiki/types";
import { find, RARITIES, wiki } from "../data.ts";
import { html, Raw } from "../html.ts";
import { percent, tile, tiles } from "../ui.ts";

const crumbs = (name: string) =>
    html`<nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Wiki</a> / <a href="#/cosmetics">Cosmetics</a> / ${name}</nav>`;

const known = (ids: string[]) => ids.map(find).filter((e) => e !== undefined);
const gp = (amount: number) => `${amount.toLocaleString()} GP`;

const cost = (crate: SpinCrate) => (crate.ads ? `Free after ${crate.ads} ads` : gp(crate.price));

/** One spin crate with its odds, and tabs for the others. Returns undefined for an unknown crate. */
export function spinCrates(id?: string): Raw | undefined {
    const crate = id ? wiki.crates.find((c) => c.id === id) : wiki.crates[0];
    if (!crate) return undefined;
    return html`<main class="page">${crumbs("Spin Crates")}<h1>Spin Crates</h1>
        <p>Open a crate in the game's shop to spin for one random cosmetic. You can get an item you already own. These are not the <a href="#/group/obstacles/${encodeURIComponent("Crates & Containers")}">crates you break in a match</a>.</p>
        <nav class="cards four crate-tabs" aria-label="Crates">${wiki.crates.map((c) => html`<a class="card" href="#/crates/${c.id}" ${c === crate && html`aria-current="page"`}>
            <img src="./${c.img}" alt="" width="100" height="100" /><b>${c.name}</b><small>${cost(c)}</small></a>`)}</nav>
        <h2>${crate.name}</h2>
        <p>${crate.ads ? `Watch ${crate.ads} ads in the shop to open it. You can open it once a day.` : `Each spin costs ${gp(crate.price)}.`}</p>
        <div class="scroll"><table><thead><tr><th>Group</th><th class="num">Chance</th><th class="num">Items</th><th class="num">Chance of each item</th></tr></thead>
            <tbody>${crate.pools.map((p) => html`<tr><td>${RARITIES[p.rarity]}</td><td class="num">${percent(p.chance)}</td><td class="num">${p.items.length}</td><td class="num">${percent(p.chance / p.items.length)}</td></tr>`)}</tbody></table></div>
        ${crate.pools.map((p) => html`<section><h2>${RARITIES[p.rarity]} <small>${percent(p.chance)}</small></h2>${tiles(known(p.items))}</section>`)}
    </main>`;
}

const bundleCard = (bundle: Bundle) => html`<section class="bundle" id="${bundle.id}" tabindex="-1">
    <h3>${bundle.name} <small>${gp(bundle.price)}</small></h3><div>${known(bundle.items).map(tile)}</div></section>`;

export function bundles(): Raw {
    const groups: [string, string, Bundle[]][] = [
        ["Seasonal Bundles", "These only come to the shop at a certain time of year.", wiki.bundles.filter((b) => b.season)],
        ["Large Bundles", "", wiki.bundles.filter((b) => b.large && !b.season)],
        ["Small Bundles", "", wiki.bundles.filter((b) => !b.large && !b.season)],
    ];
    return html`<main class="page">${crumbs("Bundles")}<h1>Bundles</h1>
        <p>A bundle gives you every item in it for one price. The shop shows six at a time, sometimes at a discount. ${wiki.bundles.length} bundles.</p>
        ${groups.map(([title, note, list]) => list.length > 0 && html`<section><h2>${title} <small>${list.length}</small></h2>
            ${note && html`<p class="note">${note}</p>`}<div class="bundles">${list.map((b) => html`${bundleCard(b)}`)}</div></section>`)}
    </main>`;
}

/** Brings one bundle into view, for links from item pages. */
export function mountBundles(root: HTMLElement, id?: string) {
    const target = id && root.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    if (!target) return;
    target.classList.add("target");
    target.scrollIntoView({ block: "center" });
    target.focus({ preventScroll: true });
}
