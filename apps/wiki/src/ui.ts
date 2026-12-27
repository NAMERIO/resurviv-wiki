import type { Entry, InfoGroup, InfoRow } from "@resurviv-wiki/types";
import { categoryName, find, groupBy, inCategory, modes, modeKey, RARITIES } from "./data.ts";
import { html, Raw } from "./html.ts";

export const href = (entry: Entry) => `#/${entry.cat}/${encodeURIComponent(entry.id)}`;

export const percent = (p: number) => {
    const value = p * 100;
    if (value > 0 && value < 0.01) return "<0.01%";
    return `${Number(value.toFixed(value < 1 ? 2 : 1))}%`;
};

export function titleCase(id: string) {
    return id.replace(/_/g, " ").replace(/\b0+(\d)/g, "$1").replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export const tierName = (tier: string) => titleCase(tier.replace(/^tier_/, ""));

/** Resolves `[[id]]` and `[[id|text]]`. */
export function wikiText(text: string): Raw[] {
    return text.split(/(\[\[.+?\]\])/).map((part) => {
        const match = /^\[\[(.+?)(?:\|(.+))?\]\]$/.exec(part);
        if (!match) return html`${part}`;
        const entry = find(match[1]);
        const label = match[2] ?? entry?.name ?? titleCase(match[1]);
        return entry ? html`<a href="${href(entry)}">${label}</a>` : html`${label}`;
    });
}

export const image = (entry: Entry, size: number) =>
    html`<img src="./${entry.img}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" />`;

export const rarityClass = (entry: Entry) => (entry.rarity === undefined ? "" : `r${entry.rarity}`);

export function tile(entry: Entry): Raw {
    return html`<a class="tile ${rarityClass(entry)} ${entry.cat === "buildings" ? "wide" : ""}" href="${href(entry)}">
        <span class="tile-img">${image(entry, 96)}</span>
        <span class="tile-name">${entry.name}</span>
    </a>`;
}

export const tiles = (entries: Entry[]) => html`<div class="tiles">${entries.map(tile)}</div>`;

/** Icon plus linked name, for table cells. */
export const inline = (entry: Entry) =>
    html`<a class="inline" href="${href(entry)}">${image(entry, 28)}<span>${entry.name}</span></a>`;

export const infoRows = (rows: InfoRow[]) =>
    rows.map(([label, value]) => html`<div class="row"><dt>${label}</dt><dd>${wikiText(value)}</dd></div>`);

export function infobox(entry: Entry, media: Raw, groups: InfoGroup[]): Raw {
    const shown = groups.filter((g) => g.rows.length);
    return html`<aside class="infobox ${rarityClass(entry)}">
        <h2>${entry.name}</h2>
        ${media}
        ${entry.rarity !== undefined && html`<p class="rarity">${RARITIES[entry.rarity]}</p>`}
        ${shown.map((g) => html`<h3>${g.title}</h3><dl>${infoRows(g.rows)}</dl>`)}
    </aside>`;
}

export function section(title: string, body: Raw | Raw[] | false | undefined, id = ""): Raw | false {
    if (!body || (Array.isArray(body) && !body.length)) return false;
    return html`<section ${id ? html`id="${id}"` : false}><h2>${title}</h2>${body}</section>`;
}

export function breadcrumbs(entry: Entry): Raw {
    return html`<nav class="crumbs" aria-label="Breadcrumb">
        <a href="#/">Wiki</a> / <a href="#/${entry.cat}">${categoryName(entry.cat)}</a> / ${entry.group}
    </nav>`;
}

/** The box of sibling links Fandom wikis put at the end of an article. */
export function navbox(entry: Entry): Raw | false {
    const groups = groupBy(inCategory(entry.cat), (e) => e.group);
    const siblings = groups.get(entry.group) ?? [];
    if (siblings.length < 2) return false;
    return html`<details class="navbox" ${siblings.length <= 60 ? html`open` : false}>
        <summary>${entry.group === categoryName(entry.cat) ? entry.group : `${categoryName(entry.cat)}: ${entry.group}`}</summary>
        <p>${siblings.map((e) =>
            e === entry ? html`<b>${e.name}</b> ` : html`<a href="${href(e)}">${e.name}</a> `,
        )}</p>
    </details>`;
}

const MODE_STORAGE = "wiki-mode";

/** The mode whose loot table to show: the reader's last choice when it applies here. */
export function preferredMode(available: string[]): string {
    let saved: string | null = null;
    try {
        saved = localStorage.getItem(MODE_STORAGE);
    } catch {}
    if (saved && available.includes(saved)) return saved;
    return ["br_main", "main"].find((m) => available.includes(m)) ?? available[0];
}

export function modePicker(available: string[], selected: string): Raw {
    return html`<label class="picker">Game mode
        <select data-mode-picker>${modes()
            .filter((m) => available.includes(modeKey(m)))
            .map((m) => html`<option value="${modeKey(m)}" ${modeKey(m) === selected ? html`selected` : false}>${m.name}</option>`)}
        </select></label>`;
}

/** Renders `render(mode)` into `root` and re-renders when its picker changes. */
export function mountPicker(root: HTMLElement, available: string[], render: (mode: string) => Raw) {
    const show = (mode: string) => {
        root.innerHTML = html`${modePicker(available, mode)}${render(mode)}`.value;
        root.querySelector("select")!.addEventListener("change", (event) => {
            const next = (event.target as HTMLSelectElement).value;
            try {
                localStorage.setItem(MODE_STORAGE, next);
            } catch {}
            show(next);
            root.querySelector("select")!.focus();
        });
    };
    show(preferredMode(available));
}
