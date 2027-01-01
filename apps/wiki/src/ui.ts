import type { Category, Entry, HeldImage, InfoGroup, InfoRow, PlayerPicture } from "@resurviv-wiki/types";
import { categoryName, COSMETICS, cosmeticUrl, find, groupBy, groupUrl, inCategory, modes, modeKey, RARITIES } from "./data.ts";
import { html, Raw } from "./html.ts";

export const href = (entry: Entry) => `/${entry.cat}/${encodeURIComponent(entry.id)}/`;

export const percent = (p: number) => {
    const value = p * 100;
    if (value > 0 && value < 0.01) return "<0.01%";
    return `${Number(value.toFixed(value < 1 ? 2 : 1))}%`;
};

export function titleCase(id: string) {
    return id.replace(/_/g, " ").replace(/\b0+(\d)/g, "$1").replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export const tierName = (tier: string) => titleCase(tier.replace(/^tier_/, ""));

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
    html`<img src="/${entry.img}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" />`;

export const rarityClass = (entry: Entry) => (entry.rarity === undefined ? "" : `r${entry.rarity}`);

export function tile(entry: Entry): Raw {
    return html`<a class="tile ${rarityClass(entry)} ${entry.cat === "buildings" ? "wide-tile" : ""}" href="${href(entry)}">
        <span class="tile-img">${image(entry, 96)}</span>
        <span class="tile-name">${entry.name}</span>
    </a>`;
}

export const tiles = (entries: Entry[]) => html`<div class="tiles">${entries.map(tile)}</div>`;

export const inline = (entry: Entry) =>
    html`<a class="inline" href="${href(entry)}">${image(entry, 28)}<span>${entry.name}</span></a>`;

export const cell = (label: string, value: Raw | string | number, hint = "") =>
    html`<div><dt>${hint ? html`<abbr title="${hint}">${label}</abbr>` : label}</dt><dd>${value}</dd></div>`;

export const cells = (...items: Raw[]) =>
    html`<dl class="cells" style="--n:${items.length}">${items}</dl>`;

export const hexColor = (color: number) => `#${color.toString(16).padStart(6, "0").toUpperCase()}`;

export function swatchHex(color: number): Raw {
    const luma = 0.299 * (color >> 16) + 0.587 * ((color >> 8) & 255) + 0.114 * (color & 255);
    return html`<span class="hex" style="background:${hexColor(color)};color:${luma > 140 ? "#000" : "#fff"}">${hexColor(color)}</span>`;
}

export function heldViewer(entry: Entry, held: HeldImage[]): Raw {
    const verb = entry.cat === "gear" ? "worn" : "held";
    return html`<div class="held">
        ${held.length > 1 && html`<div class="tabs" role="tablist" aria-label="Versions">${held.map(
            (h, i) => html`<button type="button" role="tab" aria-selected="${i === 0 ? "true" : "false"}" data-held="${i}">${h.label}</button>`,
        )}</div>`}
        ${held.map((h, i) => html`<div data-held-panel="${i}" ${i > 0 && html`hidden`}>
            <div class="held-img"><img src="/${h.src}" width="${Math.round(h.w / 1.46)}" height="${Math.round(h.h / 1.46)}" alt="${h.title} ${verb} by a player in the Basic Outfit" /></div>
            <p class="caption">${h.title} ${verb} by a player</p></div>`)}
    </div>`;
}

export function equippedViewer(entry: Entry, { box, layers }: PlayerPicture): Raw {
    const size = (units: number) => Math.round(units * 2.74);
    return html`<div class="held">
        <div class="held-img"><svg viewBox="${box.join(" ")}" width="${size(box[2])}" height="${size(box[3])}" role="img" aria-label="${entry.name} equipped by a player in the Basic Outfit">${layers.map(
            (l) => html`<image href="/${l.src}" x="${-l.w / 2}" y="${-l.h / 2}" width="${l.w}" height="${l.h}" transform="translate(${l.x} ${l.y}) rotate(${l.rot})" />`,
        )}</svg></div>
        <p class="caption">${entry.name} equipped by a player</p>
    </div>`;
}

export function mountHeld(root: HTMLElement) {
    const tabs = [...root.querySelectorAll<HTMLElement>("[data-held]")];
    for (const tab of tabs) {
        tab.addEventListener("click", () => {
            for (const t of tabs) t.ariaSelected = String(t === tab);
            root.querySelectorAll<HTMLElement>("[data-held-panel]").forEach((panel) => {
                panel.hidden = panel.dataset.heldPanel !== tab.dataset.held;
            });
        });
    }
}

export const infoRows = (rows: InfoRow[]) =>
    rows.map(([label, value]) => html`<div class="row"><dt>${label}</dt><dd>${wikiText(value)}</dd></div>`);

export function infobox(entry: Entry, media: Raw, groups: InfoGroup[], extra: Raw | false = false): Raw {
    const shown = groups.filter((g) => g.rows.length);
    return html`<aside class="infobox ${rarityClass(entry)}">
        <h2>${entry.name}</h2>
        ${media}
        ${entry.rarity !== undefined && html`<p class="rarity">${RARITIES[entry.rarity]}</p>`}
        ${shown.map((g) => html`<h3>${g.title}</h3><dl>${infoRows(g.rows)}</dl>`)}
        ${extra}
    </aside>`;
}

export function section(title: string, body: Raw | Raw[] | false | undefined, id = ""): Raw | false {
    if (!body || (Array.isArray(body) && !body.length)) return false;
    return html`<section ${id ? html`id="${id}"` : false}><h2>${title}</h2>${body}</section>`;
}

export function crumbs(cat: Category, group?: string): Raw {
    const kind = COSMETICS.find((c) => c.cat === cat && (!c.group || c.group === group));
    const parts: [string, string][] = kind
        ? [["Cosmetics", "/cosmetics/"], [kind.name, cosmeticUrl(kind)]]
        : [[categoryName(cat), `/${cat}/`]];
    if (group && parts.at(-1)![0] !== group) parts.push([group, groupUrl(cat, group)]);
    return html`<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Wiki</a>${parts.map(
        ([label, url]) => html` / <a href="${url}">${label}</a>`,
    )}</nav>`;
}

export const breadcrumbs = (entry: Entry) => crumbs(entry.cat, entry.group);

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

export const panel = (title: string, body: Raw) =>
    html`<section class="panel"><h2>${title}</h2>${body}</section>`;

const MODE_STORAGE = "wiki-mode";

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
