import type { BuildingEntry, BuildingVariant, Effect, Entry, ItemEntry, ItemMedia, LootData, ModeEntry, ObstacleEntry, SkinDetails } from "@resurviv-wiki/types";
import { buildingsWith, find, flattenTier, groupBy, groupUrl, loadLoot, mapImage, modeKey, modes, obstaclesWithTier, RARITIES, wiki } from "../data.ts";
import { compareUrl, fold, gunDamage, gunInfobox, gunLinks, gunTabs } from "./gun.ts";
import { effectPreview, mountEffectPreview } from "../effectPreview.ts";
import { mountHolders } from "../holders.ts";
import { html, Raw } from "../html.ts";
import { equippedViewer, mountMeleePreview } from "../meleePreview.ts";
import { player } from "../sound.ts";
import { sourceBox } from "../sources.ts";
import { breadcrumbs, cell, cells, heldViewer, hexColor, image, infobox, infoRows, inline, mountHeld, mountPicker, navbox, percent, section, swatchHex, tierName, tiles, titleCase, wikiText } from "../ui.ts";

export const tierLink = (mode: string, tier: string) =>
    html`<a href="/loot/${mode}/${encodeURIComponent(tier)}/">${tierName(tier)}</a>`;

const range = (min: number, max: number) => (min === max ? String(min) : `${min}–${max}`);

function frame(entry: Entry, box: Raw, body: (Raw | false)[], tabs: Raw | false = false): Raw {
    return html`<main class="page">
        ${breadcrumbs(entry)}
        <h1>${entry.name}</h1>
        ${tabs}
        <article class="article">${box}
            ${entry.lore && html`<blockquote>${entry.lore}</blockquote>`}
            ${body}
        </article>
        ${navbox(entry)}
        ${sourceBox(entry.id)}
    </main>`;
}

const picture = (entry: Entry) => html`<div class="infobox-img">${image(entry, 220)}</div>`;

const NOUNS: Record<ItemEntry["cat"], string> = {
    guns: "a gun",
    melee: "a melee weapon",
    throwables: "a throwable",
    healing: "a consumable",
    gear: "a piece of gear",
    ammo: "an ammunition type",
    perks: "a perk",
    streaks: "a streak perk",
    roles: "a special role",
    skins: "an outfit",
    emotes: "an emote",
    cosmetics: "a cosmetic",
};

function skinInfobox(entry: ItemEntry, skin: SkinDetails): Raw {
    const yes = (value: boolean) => (value ? "Yes" : "No");
    const img = (src: string) => html`<img src="/${src}" alt="" width="48" height="48" loading="lazy" />`;
    const color = (tint: number | undefined) => {
        if (tint === undefined) return "Same as skin";
        const hex = hexColor(tint);
        return html`${tint}<br />${hex} <i class="swatch" style="background:${hex}"></i>`;
    };
    const parts = skin.parts.map((p) => cells(cell(`${p.label} Image`, img(p.raw)), cell(`${p.label} Color`, color(p.tint)), cell(`Constructed ${p.label} Image`, img(p.built), "The image with its color applied, as seen in the game")));
    const accessory = skin.parts.some((p) => p.label === "Accessory");
    return html`<aside class="infobox skinbox ${entry.rarity === undefined ? "" : `r${entry.rarity}`}">
        <h2>${entry.name}</h2>
        <img class="portrait" src="/${skin.portrait}" alt="${entry.name}" width="260" height="260" />
        <p class="caption">${entry.name} equipped on player</p>
        ${cells(cell("Internal ID", entry.id))}
        ${cells(cell("Lore", entry.lore ? `“${entry.lore}”` : "None"), cell("Rarity", entry.rarity === undefined ? "None" : html`<b class="rarity-name">${RARITIES[entry.rarity]}</b>`))}
        ${parts}
        ${!accessory && cells(cell("Accessory Image", "None"), cell("Accessory Color", "None"), cell("Constructed Accessory Image", "None"))}
        ${cells(cell("Pickup Sound", skin.sound ? player(skin.sound, `${entry.name}: Pickup Sound`) : "None"))}
        ${cells(cell("Camo?", yes(skin.camo), "Whether the outfit disguises the player as part of the map"), cell("No Drop?", yes(skin.noDrop), "Whether the outfit can never be dropped"), cell("No Drop On Death?", yes(skin.noDropOnDeath), "Whether the outfit stays off the ground when its wearer dies"))}
        ${cells(cell("Obstacle Type", skin.obstacle ? html`${wikiText(`[[${skin.obstacle}]]`)}` : "None"), cell("Body Scale", `${skin.scale}x`))}
        ${entry.info.map((g) => html`<h3>${g.title}</h3><dl>${infoRows(g.rows)}</dl>`)}
    </aside>`;
}

const effectViewer = (entry: ItemEntry, effect: Effect) => html`<div class="effect-viewer">
    <div class="tabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-held="0">Item</button><button type="button" role="tab" aria-selected="false" data-held="1">Preview</button></div>
    <div data-held-panel="0">${picture(entry)}</div>
    <div data-held-panel="1" hidden>${effectPreview(entry.name, effect)}</div></div>`;

function mediaBox(entry: ItemEntry, { images, sounds }: ItemMedia): Raw {
    const img = (src: string) => html`<img src="/${src}" alt="" width="48" height="48" loading="lazy" />`;
    const rows = images.flatMap(({ label, srcs, tint, tintMin }) => {
        const colors = [
            cell(`${label} Tint`, tint === undefined ? "None" : html`${tintMin !== undefined && html`${tintMin} to<br />`}${tint}`),
            cell(`${label} Hex`, tint === undefined ? "None" : html`${tintMin !== undefined && html`${swatchHex(tintMin)}<br />to `}${swatchHex(tint)}`, tintMin === undefined ? "" : "Each one gets a random shade between these"),
        ];
        if (srcs.length === 1) return [cells(cell(`${label} Image`, img(srcs[0])), ...colors)];
        const grid = [];
        for (let i = 0; i < srcs.length; i += 3) grid.push(cells(...srcs.slice(i, i + 3).map((src, j) => cell(`${label} ${i + j + 1}`, img(src)))));
        return tint === undefined ? grid : [...grid, cells(...colors)];
    });
    return html`<div class="skinbox">${fold(sounds.length ? "Images, Colors and Sounds" : "Images and Colors", [
        ...rows,
        ...sounds.map(({ label, sound }) => cells(cell(label, sound ? player(sound, `${entry.name}: ${label}`) : "None"))),
    ], "", true)}</div>`;
}

function item(entry: ItemEntry): Raw {
    const intro = html`<p><b>${entry.name}</b> is ${NOUNS[entry.cat]} in Resurviv.</p>`;
    const { skin, gun } = entry;
    const box = skin ? skinInfobox(entry, skin) : gun ? gunInfobox(entry, gun) : infobox(entry, html`${entry.effect ? effectViewer(entry, entry.effect) : picture(entry)}${entry.held && heldViewer(entry, entry.held)}${entry.equipped && equippedViewer(entry, entry.equipped)}`, entry.info, !!entry.media && mediaBox(entry, entry.media));
    return frame(entry, box, [
        intro,
        !!gun && html`<p><a href="${compareUrl(entry.id)}">Compare it with another gun</a></p>`,
        entry.cat === "streaks" && html`<p>Pick it in your loadout, then deal damage to charge it. When it is ready, activate it by clicking its icon, or with a key you set in the game's settings. See all <a href="/streaks/">streak perks</a>.</p>`,
        section("How to get it", entry.sources && html`<ul>${entry.sources.map((s) => html`<li>${s.url ? html`<a href="${s.url}">${s.text}</a>` : s.text}</li>`)}</ul>`),
        section(gun ? "Skins" : "Related", entry.related && tiles(entry.related.map(find).filter((e) => e !== undefined))),
        html`<div data-loot></div>`,
        ...(gun ? gunDamage(gun) : []),
        gun ? gunLinks(gun) : false,
        entry.ownable ? html`<section id="holders"><h2>Holders</h2><div data-holders></div></section>` : false,
    ], gun ? gunTabs(entry, gun) : false);
}

function itemLoot(loot: LootData, id: string) {
    const perMode = new Map<string, [string, number][]>();
    for (const [mode, table] of Object.entries(loot)) {
        const tiers = Object.keys(table)
            .map((tier): [string, number] => [tier, flattenTier(table, tier).get(id) ?? 0])
            .filter(([, chance]) => chance > 0)
            .sort((a, b) => b[1] - a[1]);
        if (tiers.length) perMode.set(mode, tiers);
    }
    return perMode;
}

async function mountItem(root: HTMLElement, entry: ItemEntry) {
    const holders = root.querySelector<HTMLElement>("[data-holders]");
    if (holders) mountHolders(holders, entry.id);
    mountHeld(root);
    if (entry.equipped) mountMeleePreview(root, entry.equipped);
    if (entry.effect) mountEffectPreview(root, entry.effect).catch(console.error);

    const slot = root.querySelector<HTMLElement>("[data-loot]")!;
    const perMode = itemLoot(await loadLoot(), entry.id);
    if (!perMode.size) return;
    slot.innerHTML = html`<section><h2>Where to find it</h2><div></div></section>`.value;
    mountPicker(slot.querySelector("div")!, [...perMode.keys()], (mode) => {
        const tiers = perMode.get(mode)!;
        return html`<div class="scroll"><table>
            <thead><tr><th>Loot table</th><th class="num">Chance per roll</th><th>Dropped by</th></tr></thead>
            <tbody>${tiers.map(([tier, chance]) => {
                const from = obstaclesWithTier(new Set([tier]));
                return html`<tr><td>${tierLink(mode, tier)}</td><td class="num">${percent(chance)}</td>
                    <td>${from.length ? from.slice(0, 6).map(inline) : "Floor loot or other tables"}${from.length > 6 && html` and ${from.length - 6} more`}</td></tr>`;
            })}</tbody></table></div>`;
    });
}

function contentsTable(variant: BuildingVariant): Raw {
    const rows = variant.contents
        .map(([id, min, max]) => ({ id, min, max, entry: find(id) }))
        .filter((r) => r.id.startsWith("tier_") || r.entry)
        .filter((r) => r.entry?.cat !== "buildings" || !variant.id.startsWith(r.entry.id));
    const kind = (r: (typeof rows)[number]) =>
        !r.entry ? "Floor loot" : r.entry.cat === "buildings" ? "Buildings and rooms" : r.entry.group;
    return html`${[...groupBy(rows, kind)].map(
        ([group, list]) => html`<h3>${group}</h3><ul class="contents">${list
            .sort((a, b) => b.max - a.max)
            .map((r) => html`<li>${r.entry ? inline(r.entry) : html`<span>${tierName(r.id)}</span>`} <span class="count">×${range(r.min, r.max)}</span></li>`)}</ul>`,
    )}`;
}

function spawnList(entry: BuildingEntry, variant: BuildingVariant): Raw {
    const parents = buildingsWith(new Set([variant.id])).filter((b) => b !== entry);
    const available = modes().filter((m) => variant.modes.includes(modeKey(m)));
    const amount = (mode: ModeEntry) => {
        const fixed = mode.spawns.find(([id]) => id === variant.id)?.[1];
        const random = mode.randomSpawns.find((r) => r.from.includes(variant.id));
        if (fixed && random) return `${fixed}, sometimes more`;
        if (fixed) return fixed;
        return random ? `Random (${random.choose} of ${random.from.length} picked)` : "As part of another building or place";
    };
    return html`${parents.length > 0 && html`<p>Part of: ${parents.map(inline)}</p>`}
        <div class="scroll"><table><thead><tr><th>Game mode</th><th>Amount per map</th></tr></thead>
        <tbody>${available.map((m) => html`<tr><td>${inline(m)}</td><td>${amount(m)}</td></tr>`)}</tbody></table></div>`;
}

const viewCaption: Record<string, string> = {
    Roof: "From outside, with the roof on",
    Inside: "Ground floor with the roof removed",
    Basement: "Underground level",
    Overview: "Seen from above",
};

function buildingBody(entry: BuildingEntry, variant: BuildingVariant): Raw {
    const tabs = html`<div class="viewer">
        ${variant.views.length > 1 && html`<div class="tabs" role="tablist">${variant.views.map(
            (v, i) => html`<button type="button" role="tab" aria-selected="${i === 0 ? "true" : "false"}" data-view="${i}">${v.label}</button>`,
        )}</div>`}
        ${variant.views.map((v, i) => html`<a href="/${v.src}" target="_blank" data-panel="${i}" ${i > 0 && html`hidden`}>
            <img src="/${v.src}" width="${v.w}" height="${v.h}" alt="${entry.name}: ${v.label}" /></a>`)}
    </div>`;
    const contents = contentsTable(variant);
    const puzzles = wiki.puzzles.filter((p) => p.building === entry.id && p.codes.some((c) => c.modes.some((m) => variant.modes.includes(m))));
    return html`${infobox(entry, tabs, [{ title: "Details", rows: [["Type", entry.group], ...variant.info] }])}
        <p><b>${entry.name}</b> is a location in Resurviv${variant.views.some((v) => v.label === "Basement") ? " with an underground level" : ""}.
        ${variant.modes.length > 0 && `It appears in ${variant.modes.length} game ${variant.modes.length === 1 ? "mode" : "modes"}.`}</p>
        ${section("Layout", html`<div class="layouts">${variant.views.map(
            (v) => html`<figure><a href="/${v.src}" target="_blank"><img src="/${v.src}" width="${v.w}" height="${v.h}" alt="${entry.name}: ${v.label}" loading="lazy" /></a>
            <figcaption><b>${v.label}</b> ${viewCaption[v.label]}</figcaption></figure>`,
        )}</div>`)}
        ${section("Codes", puzzles.length > 0 && html`<p>There is a secret door here. See how to open it: ${puzzles.map((p, i) => html`${i > 0 && ", "}<a href="/codes/#${p.id}">${p.name}</a>`)}.</p>`)}
        ${contents.value && section("What's inside", html`<p class="note">A range means the game picks at random each match.</p>${contents}`)}
        ${variant.modes.length > 0 && section("Where it spawns", spawnList(entry, variant))}`;
}

function building(entry: BuildingEntry): Raw {
    const labels = entry.variants.map((v) => v.label);
    const label = (v: BuildingVariant) =>
        labels.filter((l) => l === v.label).length > 1 ? `${v.label} (${v.id})` : v.label;
    return html`<main class="page">
        ${breadcrumbs(entry)}
        <h1>${entry.name}</h1>
        ${entry.variants.length > 1 && html`<div class="tabs variants" role="tablist" aria-label="Variants">${entry.variants.map(
            (v, i) => html`<button type="button" role="tab" aria-selected="${i === 0 ? "true" : "false"}" data-variant="${v.id}">${label(v)}</button>`,
        )}</div>`}
        <article class="article" data-building>${buildingBody(entry, entry.variants[0])}</article>
        ${navbox(entry)}
        <div data-variant-sources>${sourceBox(entry.variants[0].id)}</div>
    </main>`;
}

function mountBuilding(root: HTMLElement, entry: BuildingEntry, requested: string) {
    const article = root.querySelector<HTMLElement>("[data-building]")!;
    const variantTabs = [...root.querySelectorAll<HTMLElement>("[data-variant]")];
    const bindViews = () => {
        const views = [...article.querySelectorAll<HTMLElement>("[data-view]")];
        for (const tab of views) {
            tab.addEventListener("click", () => {
                for (const t of views) t.ariaSelected = String(t === tab);
                article.querySelectorAll<HTMLElement>("[data-panel]").forEach((panel) => {
                    panel.hidden = panel.dataset.panel !== tab.dataset.view;
                });
            });
        }
    };
    const select = (id: string) => {
        const variant = entry.variants.find((v) => v.id === id);
        if (!variant) return;
        for (const tab of variantTabs) tab.ariaSelected = String(tab.dataset.variant === id);
        article.innerHTML = buildingBody(entry, variant).value;
        root.querySelector("[data-variant-sources]")!.innerHTML = sourceBox(id).value;
        bindViews();
    };
    for (const tab of variantTabs) tab.addEventListener("click", () => select(tab.dataset.variant!));
    if (requested !== entry.id && requested !== entry.variants[0].id) select(requested);
    bindViews();
}

function obstacle(entry: ObstacleEntry): Raw {
    const inside = buildingsWith(new Set([entry.id]));
    return frame(entry, infobox(entry, picture(entry), entry.info), [
        html`<p><b>${entry.name}</b> is an obstacle in Resurviv. ${entry.loot.length ? "Destroying or opening it drops loot." : "It drops nothing."}</p>`,
        entry.loot.length ? html`<section><h2>Drops</h2><div data-drops><p class="note">Loading loot tables…</p></div></section>` : false,
        section("Found in", inside.length > 0 && tiles(inside)),
    ]);
}

async function mountObstacle(root: HTMLElement, entry: ObstacleEntry) {
    const slot = root.querySelector<HTMLElement>("[data-drops]");
    if (!slot) return;
    const loot = await loadLoot();
    const tiers = entry.loot.flatMap((l) => (l.tier ? [l.tier] : []));
    const always = entry.loot.filter((l) => l.type);
    const available = Object.keys(loot).filter((mode) => tiers.some((t) => loot[mode][t]));
    const fixed = always.length > 0 && html`<ul>${always.map((l) => {
        const e = find(l.type!);
        return html`<li>${e ? inline(e) : titleCase(l.type!)} ×${range(l.min, l.max)}</li>`;
    })}</ul>`;
    if (!available.length) {
        slot.innerHTML = html`${fixed || html`<p>No mode has a loot table for it right now.</p>`}`.value;
        return;
    }
    slot.innerHTML = html`${fixed}<div></div>`.value;
    mountPicker(slot.querySelector(":scope > div")!, available, (mode) => html`${entry.loot
        .filter((l) => l.tier && loot[mode][l.tier])
        .map((l) => html`<h3>${tierLink(mode, l.tier!)} <small>${range(l.min, l.max)} ${l.max === 1 ? "roll" : "rolls"}</small></h3>
            ${chanceTable(flattenTier(loot[mode], l.tier!))}`)}`);
}

export function chanceTable(chances: Map<string, number>): Raw {
    const rows = [...chances].sort((a, b) => b[1] - a[1]);
    return html`<div class="scroll"><table><thead><tr><th>Item</th><th class="num">Chance per roll</th></tr></thead>
        <tbody>${rows.map(([id, chance]) => {
            const e = find(id);
            return html`<tr><td>${id === "" ? "Nothing" : e ? inline(e) : titleCase(id)}</td><td class="num">${percent(chance)}</td></tr>`;
        })}</tbody></table></div>`;
}

function privateIntro(entry: ModeEntry): Raw {
    const map = entry.map ? find(`mode-${entry.map}`) : undefined;
    return html`<p><b>${entry.name}</b> is a <a href="${groupUrl("modes", entry.group)}">private lobby</a> mode. It is not in the public game modes, so create a private lobby to play it.
        ${!map ? "The host picks the map."
        : entry.noLoot ? "It has its own arena, with no loot."
        : map === entry ? html`See its <a href="/loot/${entry.map!}/">loot tables</a>.`
        : html`It is played on the ${inline(map)} map.`}</p>`;
}

function mapPicture(entry: ModeEntry): Raw | false {
    const map = entry.map && mapImage(entry.map);
    return !!map && html`<div class="layouts"><figure><a href="/${map.src}" target="_blank">
        <img src="/${map.src}" width="${map.w}" height="${map.h}" alt="Map of ${entry.name}" loading="lazy" /></a>
        ${entry.noLoot
            ? html`<figcaption><b>Arena</b> Seen from above. Open the image to see it full size.</figcaption>`
            : html`<figcaption><b>Example map</b> Made by the game's own map generator. On most maps, rivers and buildings move around each match. Open the image to see it full size.</figcaption>`}</figure></div>`;
}

function mode(entry: ModeEntry): Raw {
    const known = (ids: string[]) => ids.map(find).filter((e) => e !== undefined);
    const rows = entry.spawns
        .map(([id, amount]) => ({ entry: find(id), amount }))
        .filter((r): r is { entry: Entry; amount: string } => !!r.entry);
    const table = (list: typeof rows) => html`<div class="scroll"><table><thead><tr><th>Name</th><th>Amount per map</th></tr></thead>
        <tbody>${list.map((r) => html`<tr><td>${inline(r.entry)}</td><td>${r.amount}</td></tr>`)}</tbody></table></div>`;
    const buildings = rows.filter((r) => r.entry.cat === "buildings");
    const obstacles = rows.filter((r) => r.entry.cat === "obstacles");
    const random = entry.randomSpawns.filter((r) => known(r.from).length);
    return frame(entry, infobox(entry, picture(entry), entry.info), [
        entry.about ? privateIntro(entry) : html`<p><b>${entry.name}</b> is a ${entry.group.toLowerCase()} game mode.
            See its <a href="/loot/${modeKey(entry)}/">loot tables</a>.</p>`,
        section("Map", mapPicture(entry)),
        section("Motorcycles", entry.bikes && html`<div class="layouts"><figure><a href="/${entry.bikes.src}" target="_blank">
            <img src="/${entry.bikes.src}" width="${entry.bikes.w}" height="${entry.bikes.h}" alt="Players riding motorcycles in ${entry.name}" loading="lazy" /></a>
            <figcaption><b>Up close</b> Each player's bike and trail have their own color.</figcaption></figure></div>`),
        !!entry.about && section("How it works", html`${entry.about.map((text) => html`<p>${text}</p>`)}`),
        !!entry.gear && section("Gear", html`${entry.gear.map(([label, ids]) => html`<h3>${label}</h3>${tiles(known(ids))}`)}`),
        section("Buildings", buildings.length > 0 && table(buildings)),
        section("Random buildings", random.length > 0 && html`<ul>${random.map(
            (r) => html`<li>${r.choose} of: ${known(r.from).map(inline)}</li>`,
        )}</ul>`),
        section("Obstacles", obstacles.length > 0 && table(obstacles)),
    ]);
}

export function entryPage(entry: Entry): Raw {
    switch (entry.cat) {
        case "buildings":
            return building(entry);
        case "obstacles":
            return obstacle(entry);
        case "modes":
            return mode(entry);
        default:
            return item(entry);
    }
}

export function mountEntry(root: HTMLElement, entry: Entry, requested: string): void | Promise<void> {
    if (entry.cat === "buildings") return mountBuilding(root, entry, requested);
    if (entry.cat === "obstacles") return mountObstacle(root, entry);
    if (entry.cat !== "modes") return mountItem(root, entry);
}

