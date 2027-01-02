import type { Category, Entry } from "@resurviv-wiki/types";
import { CATEGORIES, COSMETICS, cosmeticEntries, cosmeticUrl, groupBy, inCategory, PRIVATE_LOBBY, RARITIES, wiki } from "../data.ts";
import { html, Raw } from "../html.ts";
import { crumbs, infoStat, inline, tiles } from "../ui.ts";

const COLUMNS = ["Damage", "Max damage per second", "Magazine", "Fire delay", "Reload time", "Spread (still)", "Range"];

function gunTable(guns: Entry[]): Raw {
    return html`<section><h2>Compare guns</h2><p class="note">Select a column to sort by it, or <a href="/compare/">compare two guns side by side</a>.</p>
        <div class="scroll"><table class="sortable">
        <thead><tr><th><button type="button">Gun</button></th>${COLUMNS.map((c) => html`<th class="num"><button type="button">${c}</button></th>`)}</tr></thead>
        <tbody>${guns.map((g) => html`<tr><td>${inline(g)}</td>${COLUMNS.map((c) => html`<td class="num">${infoStat(g, c)}</td>`)}</tr>`)}</tbody>
        </table></div></section>`;
}

const section = (entry: Entry) => {
    if (entry.cat !== "skins" || entry.group === "Disguises") return entry.group;
    return entry.rarity === undefined ? "No rarity" : RARITIES[entry.rarity];
};

function listed(cat: Category): Entry[] {
    const entries = inCategory(cat);
    if (cat !== "skins") return entries;
    const rank = (e: Entry) => (e.group === "Disguises" ? -2 : (e.rarity ?? -1));
    return entries.sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name, "en"));
}

function grouped(entries: Entry[]): Raw {
    if (!entries.length) return html`<p class="note">Nothing matches these filters.</p>`;
    return html`${[...groupBy(entries, section)].map(
        ([group, list]) => html`<section><h2>${group} <small>${list.length}</small></h2>${tiles(list)}</section>`,
    )}`;
}

export function groupPage(cat: Category, group: string): Raw | undefined {
    const entries = inCategory(cat).filter((e) => e.group === group);
    if (!entries.length) return undefined;
    const isLobby = group === PRIVATE_LOBBY;
    return html`<main class="page">
        ${crumbs(cat, group)}
        <h1>${isLobby ? "Private Lobby Modes" : group}</h1>
        <p>${isLobby && "These modes are not in the public game modes. Create a private lobby and invite others to play them. "}${entries.length} pages.</p>${tiles(entries)}</main>`;
}

export function category(cat: Category): Raw {
    const info = CATEGORIES.find((c) => c.id === cat)!;
    if (cat === "cosmetics") {
        return html`<main class="page">
            ${crumbs(cat)}
            <h1>${info.name}</h1>
            <p>${info.blurb}.</p>
            <div class="cards four">${COSMETICS.map((kind) => html`<a class="card" href="${cosmeticUrl(kind)}">
                <img src="/img/game/${kind.icon}.svg" alt="" width="100" height="100" /><b>${kind.name}</b><small>${cosmeticEntries(kind).length}</small></a>`)}</div>
            <section><h2>Where to get them</h2><div class="cards">
                <a class="card" href="/crates/"><img src="/${wiki.crates[0].img}" alt="" width="100" height="100" /><b>Spin Crates</b></a>
                <a class="card" href="/bundles/"><img src="/img/site/bundle.webp" alt="" width="100" height="100" /><b>Bundles</b></a>
                <a class="card" href="/pass/"><img src="/img/game/pass-premium-badge.svg" alt="" width="100" height="100" /><b>Survivr Pass</b></a>
            </div></section>
        </main>`;
    }
    const entries = listed(cat);
    const rarities = [...new Set(entries.map((e) => e.rarity))].filter((r) => r !== undefined).sort();
    return html`<main class="page">
        ${crumbs(cat)}
        <h1>${info.name}</h1>
        <p>${info.blurb}. ${entries.length} pages.</p>
        <div class="filters">
            <label>Filter <input type="search" data-filter placeholder="Type a name" /></label>
            ${rarities.length > 1 && html`<label>Rarity <select data-rarity><option value="">Any</option>
                ${rarities.map((r) => html`<option value="${r}">${RARITIES[r]}</option>`)}</select></label>`}
            ${cat === "guns" && html`<a href="/compare/">Compare two guns</a>`}
            ${cat === "modes" && html`<a href="/loot/">Loot tables</a>`}
        </div>
        <div data-results>${grouped(entries)}</div>
        ${cat === "guns" && gunTable(entries)}
    </main>`;
}

export function mountCategory(root: HTMLElement, cat: Category) {
    if (cat === "cosmetics") return;
    const entries = listed(cat);
    const input = root.querySelector<HTMLInputElement>("[data-filter]")!;
    const rarity = root.querySelector<HTMLSelectElement>("[data-rarity]");
    const results = root.querySelector<HTMLElement>("[data-results]")!;
    const update = () => {
        const query = input.value.trim().toLowerCase();
        results.innerHTML = grouped(
            entries.filter(
                (e) =>
                    e.name.toLowerCase().includes(query) &&
                    (!rarity?.value || String(e.rarity) === rarity.value),
            ),
        ).value;
    };
    input.addEventListener("input", update);
    rarity?.addEventListener("change", update);

    const table = root.querySelector<HTMLTableElement>(".sortable");
    table?.querySelectorAll("th").forEach((th, column) => {
        th.addEventListener("click", () => {
            const descending = th.ariaSort !== "descending";
            table.querySelectorAll("th").forEach((other) => (other.ariaSort = null));
            th.ariaSort = descending ? "descending" : "ascending";
            const body = table.tBodies[0];
            const key = (tr: HTMLTableRowElement) => tr.cells[column].textContent!.trim();
            const value = (text: string) => {
                const [a, b = "1"] = text.split("×");
                return parseFloat(a) * parseFloat(b);
            };
            const rows = [...body.rows].sort((x, y) => {
                const a = key(x);
                const b = key(y);
                if (column === 0) return descending ? a.localeCompare(b) : b.localeCompare(a);
                const [p, q] = [value(a), value(b)];
                if (Number.isNaN(p) || Number.isNaN(q)) return Number(Number.isNaN(p)) - Number(Number.isNaN(q));
                return descending ? q - p : p - q;
            });
            body.append(...rows);
        });
    });
}
