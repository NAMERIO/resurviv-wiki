import type { ModeEntry } from "@resurviv-wiki/types";
import { find, flattenTier, loadLoot, lootModes, modeKey, obstaclesWithTier } from "../data.ts";
import { html, Raw } from "../html.ts";
import { inline, percent, section, tierName, tiles, titleCase } from "../ui.ts";
import { chanceTable } from "./entry.ts";

const crumbs = (...parts: (Raw | string)[]) =>
    html`<nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Wiki</a> / ${parts.map((p, i) => html`${i > 0 && " / "}${p}`)}</nav>`;

/** Returns undefined when the mode or tier does not exist. */
export async function lootPage(modeId?: string, tier?: string): Promise<{ title: string; body: Raw } | undefined> {
    if (!modeId) {
        return {
            title: "Loot tables",
            body: html`<main class="page">${crumbs("Loot tables")}<h1>Loot tables</h1>
                <p>Each game mode has its own loot tables. Choose one to see the odds.</p>
                <ul class="columns">${lootModes().map((m) => html`<li><a href="#/loot/${modeKey(m)}">${m.name}</a></li>`)}</ul></main>`,
        };
    }
    const table = (await loadLoot())[modeId];
    const mode = find(`mode-${modeId}`) as ModeEntry | undefined;
    if (!table || !mode) return undefined;
    const all = html`<a href="#/loot">Loot tables</a>`;
    if (!tier) {
        return {
            title: `${mode.name} loot tables`,
            body: html`<main class="page">${crumbs(all, mode.name)}<h1>${mode.name} loot tables</h1>
                <p>Used in ${inline(mode)}</p>
                <ul class="columns">${Object.keys(table).sort().map((t) => html`<li><a href="#/loot/${modeId}/${encodeURIComponent(t)}">${tierName(t)}</a></li>`)}</ul></main>`,
        };
    }
    const rows = table[tier];
    if (!rows) return undefined;
    const total = rows.reduce((sum, [, , weight]) => sum + weight, 0);
    const nested = rows.some(([id]) => table[id]);
    const from = obstaclesWithTier(new Set([tier]));
    return {
        title: `${tierName(tier)} loot (${mode.name})`,
        body: html`<main class="page">
            ${crumbs(all, html`<a href="#/loot/${modeId}">${mode.name}</a>`, tierName(tier))}
            <h1>${tierName(tier)} loot</h1>
            <p>In ${inline(mode)}</p>
            <div class="scroll"><table><thead><tr><th>Result</th><th class="num">Amount</th><th class="num">Chance per roll</th></tr></thead>
            <tbody>${[...rows].sort((a, b) => b[2] - a[2]).map(([id, count, weight]) => {
                const entry = find(id);
                const label = table[id]
                    ? html`<a href="#/loot/${modeId}/${encodeURIComponent(id)}">${tierName(id)} table</a>`
                    : id === "" ? "Nothing" : entry ? inline(entry) : titleCase(id);
                return html`<tr><td>${label}</td><td class="num">${count}</td><td class="num">${percent(weight / total)}</td></tr>`;
            })}</tbody></table></div>
            ${nested && section("With nested tables resolved", chanceTable(flattenTier(table, tier)))}
            ${section("Dropped by", from.length > 0 && tiles(from))}
        </main>`,
    };
}
