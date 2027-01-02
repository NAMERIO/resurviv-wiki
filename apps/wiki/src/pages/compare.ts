import type { GunDetails, ItemEntry } from "@resurviv-wiki/types";
import { find, groupBy, inCategory, wiki } from "../data.ts";
import { html, Raw } from "../html.ts";
import { href, image, infoStat, inline, titleCase } from "../ui.ts";
import { compareUrl, HINTS, num, secs, stats, timeToKill } from "./gun.ts";

type Gun = ItemEntry & { gun: GunDetails };
type Pair = [Gun, Gun];
/** `noBlast` rows leave out explosions, so they are unfair to guns that rely on them. */
type Row = { label: string; value: (gun: Gun) => Raw | string; better?: "high" | "low"; hint?: string; optional?: boolean; noBlast?: boolean };

const DEFAULTS = ["ak47", "hk416"];
const SIDES = ["a", "b"] as const;

const guns = () => inCategory<ItemEntry>("guns").filter((e): e is Gun => !!e.gun);

function pick(query: URLSearchParams): Pair {
    const [a, b] = SIDES.map((side) => {
        const entry = find(query.get(side) ?? "");
        return entry && guns().find((g) => g === entry);
    });
    const spare = (other?: Gun) => guns().find((g) => g.id === DEFAULTS.find((id) => id !== other?.id))!;
    const first = a ?? spare(b);
    return [first, b ?? spare(first)];
}

/** Time to fill an empty magazine, which takes several reloads for guns that load one round at a time. */
function fullReload(g: GunDetails) {
    if (g.ammoInfinite) return "N/A";
    return secs(g.reloadTimeAlt ?? g.reloadTime * Math.ceil(g.clip[0] / g.reload[0]));
}

const hits = (value: (g: GunDetails) => string) => ({ gun }: Gun) => (gun.bullet.damage ? value(gun) : "N/A");

const groups = (): [string, Row[]][] => [
    ["General", [
        { label: "Firing Mode", value: ({ gun }) => titleCase(gun.fireMode) },
        { label: "Ammo", value: ({ gun }) => { const ammo = find(gun.ammo); return ammo ? inline(ammo) : gun.ammo; } },
        { label: "Magazine", value: ({ gun }) => (gun.ammoInfinite ? "Infinite" : num(gun.clip[0])), better: "high" },
        { label: "Magazine (Firepower)", value: ({ gun }) => (gun.ammoInfinite ? "Infinite" : num(gun.clip[1])), better: "high", hint: "With the Firepower perk" },
        { label: "Full Reload", value: ({ gun }) => fullReload(gun), better: "low", hint: "Time to fill an empty magazine, without perks" },
        { label: "Switch Delay", value: ({ gun }) => secs(gun.switchDelay), better: "low", hint: HINTS.switchDelay },
    ]],
    ["Damage", [
        { label: "Damage", value: hits((g) => (g.bulletCount > 1 ? `${num(g.bullet.damage * g.bulletCount)} (${num(g.bullet.damage)} × ${g.bulletCount})` : num(g.bullet.damage))), better: "high", noBlast: true, hint: "Per shot with every bullet hitting" },
        { label: "DPS", value: hits((g) => stats(g).dps), better: "high", noBlast: true, hint: HINTS.dps },
        { label: "DPS (Obstacles)", value: hits((g) => stats(g).obstacleDps), better: "high", noBlast: true, hint: HINTS.dps },
        { label: "Damage per Magazine", value: hits((g) => stats(g).magazine), better: "high", noBlast: true, hint: HINTS.perMagazine },
        { label: "Headshot Multiplier", value: hits((g) => `${num(g.headshotMult)}×`), better: "high", hint: HINTS.headshot },
        { label: "Explosion Damage", value: (gun) => infoStat(gun, "Explosion damage") || "None", better: "high", optional: true },
        { label: "Explosion Radius", value: (gun) => infoStat(gun, "Explosion radius") || "None", optional: true },
    ]],
    ["Time to Kill", wiki.armor.helmets.map((helmet, i): Row => ({
        label: i ? `Level ${i} Armor` : "No Armor",
        value: hits((g) => { const { ms, reloads } = timeToKill(g, wiki.armor.vests[i], helmet); return `${ms} ms${reloads ? "*" : ""}`; }),
        better: "low",
        noBlast: true,
        hint: i ? `Level ${i} vest and level ${i} helmet` : "No vest and no helmet",
    }))],
    ["Bullets", [
        { label: "Range", value: hits((g) => num(g.bullet.range)), better: "high", hint: HINTS.range },
        { label: "Bullet Speed", value: hits((g) => num(g.bullet.speed)), better: "high" },
        { label: "Damage at Max Range", value: hits((g) => `${num(g.bullet.falloff * 100)}%`), better: "high", hint: "Share of the damage left at the end of its range" },
        { label: "Silenced", value: hits((g) => (g.bullet.suppressed ? "Yes" : "No")) },
    ]],
    ["Handling", [
        { label: "RPM", value: ({ gun }) => stats(gun).rpm, better: "high", hint: HINTS.rpm },
        { label: "Spread (Still)", value: ({ gun }) => `${num(gun.shotSpread)}°`, better: "low", hint: HINTS.spread },
        { label: "Spread (Moving)", value: ({ gun }) => `${num(gun.shotSpread + gun.moveSpread)}°`, better: "low", hint: "Total angle bullets can stray within while moving" },
        { label: "Move Speed", value: ({ gun }) => num(gun.equipSpeed), better: "high", hint: "Walking speed with the gun in hand" },
        { label: "Move Speed (Firing)", value: ({ gun }) => num(gun.fireSpeed), better: "high", hint: "Walking speed while shooting, before the slowdown every gun causes" },
    ]],
];

/** Which side is better: 0, 1, or -1 when they are equal or cannot be compared. */
function winner(values: string[], better: Row["better"]) {
    // A time that leaves out a reload says too little to call either gun faster.
    if (!better || values.some((v) => v.endsWith("*"))) return -1;
    const [a, b] = values.map((v) => (v === "Infinite" ? Infinity : v === "None" ? 0 : parseFloat(v)));
    if (Number.isNaN(a) || Number.isNaN(b) || a === b) return -1;
    return a > b === (better === "high") ? 0 : 1;
}

const explodes = (gun: Gun) => infoStat(gun, "Explosion damage") !== "";

function rows(pair: Pair): Raw {
    const blast = pair.some(explodes);
    return html`${groups().map(([title, list]) => html`<tbody><tr><th colspan="3" scope="colgroup">${title}</th></tr>${list.map(({ label, value, better, hint, optional, noBlast }) => {
        const values = pair.map(value);
        if (optional && values.every((v) => v === "None")) return false;
        const best = noBlast && blast ? -1 : winner(values.map(String), better);
        return html`<tr><th scope="row">${hint ? html`<abbr title="${hint}">${label}</abbr>` : label}</th>${values.map((v, i) => html`<td ${i === best && html`class="better"`}>${v}</td>`)}</tr>`;
    })}</tbody>`)}`;
}

const portrait = (gun: Gun) => html`<a href="${href(gun)}">${image(gun, 120)}<span>${gun.name}</span></a>`;

function notes(pair: Pair): Raw {
    const starred = pair.some(({ gun }) => gun.bullet.damage && wiki.armor.helmets.some((helmet, i) => timeToKill(gun, wiki.armor.vests[i], helmet).reloads));
    const explosive = pair.some(explodes);
    return html`<p class="note">A green box with a ✓ marks the better number. Time to kill is for body shots up close with every bullet hitting, from the first shot to the last, against ${wiki.armor.health} health.${
        starred && " * Needs more than one magazine; the reload is not included."}${explosive && " Explosion damage is not counted in damage, DPS or time to kill, so those rows have no ✓."}</p>`;
}

export function compare(query: URLSearchParams): Raw {
    const pair = pick(query);
    const byAmmo = [...groupBy(guns(), (g) => g.group)];
    return html`<main class="page"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Wiki</a> / <a href="/guns/">Guns</a> / Compare</nav>
        <h1>Compare Guns</h1>
        <p>Pick two guns to see their stats side by side.</p>
        <div class="scroll"><table class="compare">
            <thead><tr><td></td>${pair.map((gun, i) => html`<td><select data-side="${SIDES[i]}" aria-label="${i ? "Second gun" : "First gun"}">${byAmmo.map(
                ([group, list]) => html`<optgroup label="${group}">${list.map((g) => html`<option value="${g.id}" ${g === gun && html`selected`}>${g.name}</option>`)}</optgroup>`,
            )}</select><div data-portrait>${portrait(gun)}</div></td>`)}</tr></thead>
            ${rows(pair)}
        </table></div>
        <div data-notes>${notes(pair)}</div>
    </main>`;
}

export function mountCompare(root: HTMLElement) {
    const table = root.querySelector<HTMLTableElement>(".compare")!;
    const selects = [...table.querySelectorAll<HTMLSelectElement>("[data-side]")];
    const portraits = table.querySelectorAll<HTMLElement>("[data-portrait]");
    const update = () => {
        const [a, b] = selects.map((s) => s.value);
        const url = compareUrl(a, b);
        const pair = pick(new URL(url, location.origin).searchParams);
        pair.forEach((gun, i) => (portraits[i].innerHTML = portrait(gun).value));
        table.querySelectorAll("tbody").forEach((body) => body.remove());
        table.insertAdjacentHTML("beforeend", rows(pair).value);
        root.querySelector("[data-notes]")!.innerHTML = notes(pair).value;
        history.replaceState(history.state, "", url);
    };
    for (const select of selects) select.addEventListener("change", update);
}
