import type { GunDetails, ItemEntry } from "@resurviv-wiki/types";
import { find, wiki } from "../data.ts";
import { GAME_URL } from "../holders.ts";
import { html, Raw } from "../html.ts";
import { player } from "../sound.ts";
import { cell, cells, heldViewer, href, image, section, swatchHex, titleCase } from "../ui.ts";

export const num = (n: number, digits = 2) => String(Number(n.toFixed(digits)));
export const secs = (n: number) => `${num(n, 3)}s`;
const pair = ([normal, extended]: [number, number]) => `${num(normal)} (${num(extended)})`;
const yes = (value: boolean) => (value ? "Yes" : "No");

const cycle = (g: GunDetails) => g.fireDelay + (g.burst ? g.burst.count * g.burst.delay : 0);
const perPull = (g: GunDetails) => g.burst?.count ?? 1;

function shotTime(g: GunDetails, n: number) {
    const pulls = Math.floor((n - 1) / perPull(g));
    return pulls * cycle(g) + ((n - 1) % perPull(g)) * (g.burst?.delay ?? 0);
}

export function stats(g: GunDetails) {
    const { damage, obstacleDamage } = g.bullet;
    const shot = damage * g.bulletCount;
    const obstacle = shot * obstacleDamage;
    const average = 1 + wiki.armor.headshotChance * (g.headshotMult - 1);
    const rate = perPull(g) / cycle(g);
    const clip = g.clip[0];
    // Single-shot launchers have no delay of their own; reloading is what limits them.
    const rpm = cycle(g) ? num(rate * 60, 0) : "N/A";
    const duration = g.ammoInfinite || !cycle(g) ? "N/A" : secs((clip / perPull(g)) * cycle(g));
    if (!damage) {
        const none = "N/A";
        return { avg: none, avgShot: none, avgBurst: none, dps: none, obstacleDps: none, headshotDps: none, magazine: none, obstacleMagazine: none, rpm, duration };
    }
    return {
        avg: num(damage * average),
        avgShot: num(shot * average),
        avgBurst: num(shot * average * perPull(g)),
        dps: num(shot * rate, 1),
        obstacleDps: num(obstacle * rate, 1),
        headshotDps: num(shot * average * rate, 1),
        magazine: g.ammoInfinite ? "Infinite" : num(shot * clip, 1),
        obstacleMagazine: g.ammoInfinite ? "Infinite" : num(obstacle * clip, 1),
        rpm,
        duration,
    };
}

export const HINTS = {
    magazine: "Rounds in the magazine. In brackets: with the Firepower perk",
    reload: "Rounds loaded by one reload. In brackets: with the Firepower perk",
    bullets: "Bullets fired by each shot",
    fireDelay: "Time between shots, or between bursts",
    rpm: "Shots per minute when firing without pause",
    duration: "Time to empty a full magazine",
    recoil: "How long to wait after a shot for the next one to have no spread",
    spread: "Total angle bullets can stray within while standing still",
    moveSpread: "Added to the shot spread while moving",
    switchDelay: "Time before the gun can fire after switching to it",
    range: "How far bullets travel. Each one varies by up to 1",
    avg: "Per bullet, counting the chance of a headshot",
    avgShot: "Per shot with every bullet hitting, counting the chance of a headshot",
    avgBurst: "Per trigger pull with every bullet hitting, counting the chance of a headshot",
    dps: "Damage per second with every bullet hitting, without headshots or reloads",
    perMagazine: "A full magazine with every bullet hitting, without headshots",
    headshot: "A headshot's damage is multiplied by this",
};

const color = (tint: number | undefined) => (tint === undefined ? "N/A" : swatchHex(tint));

export const compareUrl = (a: string, b?: string) => `/compare/?a=${encodeURIComponent(a)}${b ? `&b=${encodeURIComponent(b)}` : ""}`;

export const fold = (title: string, body: Raw | Raw[], hint = "", open = false) =>
    html`<details class="fold" ${open && html`open`}><summary>${hint ? html`<abbr title="${hint}">${title}</abbr>` : title}</summary>${body}</details>`;

export function gunInfobox(entry: ItemEntry, g: GunDetails): Raw {
    const s = stats(g);
    const b = g.bullet;
    const ammo = find(g.ammo);
    const ammoIcon = ammo ? html`<a href="${href(ammo)}" title="${ammo.name}" aria-label="${ammo.name}">${image(ammo, 24)}</a>` : g.ammo;
    const mode = titleCase(g.fireMode);
    const magazine = g.ammoInfinite ? "Infinite" : pair(g.clip);
    const recoil = g.recoilTime > 1e6 ? "Never" : secs(g.recoilTime);
    const burstDelay = g.burst ? secs(g.burst.delay) : "N/A";
    const dualLink = (label: string, id: string | undefined) => {
        const other = id && find(id);
        return cell(label, other ? html`<a href="${href(other)}">${id}</a>` : "None");
    };
    return html`<aside class="infobox skinbox">
        <h2>${entry.name}</h2>
        <img class="portrait gun-portrait" src="/${entry.img}" alt="${entry.name}" width="220" height="220" />
        <p class="caption">${entry.name} icon</p>
        ${entry.held && heldViewer(entry, entry.held)}
        ${cells(cell("Firing Mode", mode), cell("Ammo Type", ammoIcon), cell("Mag. Cap. (Firepower)", magazine, HINTS.magazine))}
        ${cells(cell("Reload Time", secs(g.reloadTime)), cell("Bullet Count", g.bulletCount, HINTS.bullets), cell("Firing Delay", secs(g.fireDelay), HINTS.fireDelay))}
        ${cells(cell("RPM", s.rpm, HINTS.rpm), cell("Firing Duration", s.duration, HINTS.duration), cell("Recoil Time", recoil, HINTS.recoil))}
        ${cells(cell("Shot Spread", `${num(g.shotSpread)}°`, HINTS.spread), cell("Move Spread", `${num(g.moveSpread)}°`, HINTS.moveSpread), cell("Switch Delay", secs(g.switchDelay), HINTS.switchDelay))}
        ${cells(cell("Damage", b.damage ? num(b.damage) : "N/A"), cell("Obstacle Damage", b.damage ? num(b.damage * b.obstacleDamage) : "N/A"), cell("Range", b.damage ? num(b.range) : "N/A", HINTS.range))}
        ${cells(cell("Avg Damage", s.avg, HINTS.avg), cell("Avg Shot Damage", s.avgShot, HINTS.avgShot), cell("Avg Burst Damage", s.avgBurst, HINTS.avgBurst))}
        ${cells(cell("DPS (Obstacles)", b.damage ? `${s.dps} (${s.obstacleDps})` : "N/A", HINTS.dps), cell("Damage per Magazine (Obstacles)", b.damage ? `${s.magazine} (${s.obstacleMagazine})` : "N/A", HINTS.perMagazine), cell("Headshot Multiplier", num(g.headshotMult), HINTS.headshot))}
        ${entry.info.filter((i) => i.title === "Explosion").map((i) => cells(...i.rows.map(([label, value]) => cell(label, value))))}
        ${fold("In-Depth Stats", [
            cells(cell("Internal ID", entry.id), cell("Bullet ID", b.id)),
            cells(cell("Explosion ID", g.explosion ?? "None", "The explosion its shots cause"), cell("Throwable ID", g.projectile ?? "None", "The projectile it launches")),
            fold("Image Parts and Sounds", [
                ...g.images.map((i) => cells(
                    cell(`${i.label} Image`, i.src ? html`<img src="/${i.src}" alt="" width="48" height="48" loading="lazy" />` : "N/A"),
                    cell(`${i.label} Tint`, i.tint ?? "N/A"),
                    cell(`${i.label} Hex`, color(i.tint)),
                )),
                cells(cell("Recoil", num(g.recoil), "How far the gun kicks back on screen")),
                ...g.sounds.map(({ label, sound }) => cells(cell(label, sound ? player(sound, `${entry.name}: ${label}`) : "None"))),
                cells(cell("Sound Falloff", g.soundFalloff ?? "N/A", "How much faster than usual the shot fades with distance")),
            ]),
            fold("Gun Stats", [
                cells(cell("Firing Mode", mode)),
                cells(cell("Ammo Type", ammoIcon), cell("Ammo Spawns", g.ammoSpawn, "Rounds that come with the gun as loot"), cell("Shell", g.shell ? html`<img src="/${g.shell}" alt="" width="48" height="48" loading="lazy" />` : "None")),
                cells(cell("Magazine Capacity (Firepower)", magazine, HINTS.magazine), cell("Bullets per Reload (Firepower)", g.ammoInfinite ? "N/A" : pair(g.reload), HINTS.reload)),
                cells(cell("Reload Time", secs(g.reloadTime)), cell("Switch Delay", secs(g.switchDelay), HINTS.switchDelay)),
                g.reloadTimeAlt ? cells(cell("Empty Reload Time", secs(g.reloadTimeAlt), "Reload time when the magazine is empty")) : html``,
                cells(cell("Firing Delay", secs(g.fireDelay), HINTS.fireDelay), cell("Burst Delay", burstDelay, "Time between the shots of a burst")),
                cells(cell("Shot Spread", num(g.shotSpread), HINTS.spread), cell("Move Spread", num(g.moveSpread), HINTS.moveSpread)),
                cells(cell("Bullet Count", g.bulletCount, HINTS.bullets), cell("Burst Count", g.burst?.count ?? "N/A", "Shots in a burst")),
                cells(cell("Equip Move Speed", num(g.equipSpeed), "Walking speed with the gun in hand"), cell("Firing Move Speed", num(g.fireSpeed), "Walking speed while shooting, before the slowdown every gun causes")),
                cells(cell("Recoil Time", recoil, HINTS.recoil)),
                cells(cell("Barrel Length", num(g.barrelLength), "How far from the player bullets appear"), g.single ? dualLink("Single ID", g.single) : dualLink("Dual ID", g.dual)),
                cells(cell("Headshot Multiplier", num(g.headshotMult), HINTS.headshot), cell("Quality", g.quality ?? "N/A", "The tier the game gives the gun")),
            ]),
            fold("Bullet Stats", [
                cells(cell("Damage", `${num(b.damage)} (${num(b.damage * g.headshotMult)})`, "In brackets: a headshot"), cell("Structure Damage", num(b.damage * b.obstacleDamage)), cell("Falloff", num(b.falloff), "Share of the damage left at the end of its range")),
                cells(cell("Projectile Speed", num(b.speed)), cell("Range", num(b.range), HINTS.range), cell("Suppressed?", yes(b.suppressed), "Whether the shots are silenced")),
                cells(cell("Tracer Type", b.tracer.type), cell("Tracer Width", num(b.tracer.width)), cell("Tracer Length", num(b.tracer.length))),
                cells(cell("Regular Tracer Hex", color(b.tracer.regular)), cell("Saturated Tracer Hex", color(b.tracer.saturated), "With a perk that boosts this ammo"), cell("Chambered Tracer Hex", color(b.tracer.chambered), "With the Chambered perk")),
                cells(cell("Effect on Hit", b.onHit ?? "None"), cell("Ignores Collisions?", yes(b.skipCollision))),
            ]),
            fold("Calculated Stats", [
                cells(cell("Avg Damage", s.avg, HINTS.avg), cell("Avg Shot Damage", s.avgShot, HINTS.avgShot), cell("Avg Burst Damage", s.avgBurst, HINTS.avgBurst)),
                cells(cell("DPS", s.dps, HINTS.dps), cell("Obstacle DPS", s.obstacleDps, HINTS.dps), cell("Avg Headshot DPS", s.headshotDps, "DPS counting the chance of a headshot")),
                cells(cell("Damage per Magazine", s.magazine, HINTS.perMagazine), cell("Obstacle DP Magazine", s.obstacleMagazine, HINTS.perMagazine)),
                cells(cell("RPM", s.rpm, HINTS.rpm), cell("Firing Duration", s.duration, HINTS.duration)),
            ]),
        ], "Everything the game defines for this gun")}
    </aside>`;
}

export function gunTabs(entry: ItemEntry, g: GunDetails): Raw | false {
    const other = find(g.single ?? g.dual ?? "");
    if (!other) return false;
    const [single, dual] = g.single ? [other, entry] : [entry, other];
    const tab = (label: string, target: typeof other) =>
        html`<a href="${href(target)}" ${target === entry && html`aria-current="page"`}>${label}</a>`;
    return html`<nav class="page-tabs" aria-label="Versions">${tab("Single", single)}${tab("Dual", dual)}</nav>`;
}

function armorTable(corner: string, value: (vest: number, helmet: number) => string): Raw {
    const level = (i: number, name: string) => (i ? `Level ${i} ${name}` : `No ${name}`);
    const { vests, helmets } = wiki.armor;
    return html`<div class="scroll"><table class="matrix">
        <thead><tr><th>${corner}</th>${helmets.map((_, i) => html`<th>${level(i, "Helmet")}</th>`)}</tr></thead>
        <tbody>${vests.map((vest, i) => html`<tr><th>${level(i, "Vest")}</th>${helmets.map((helmet) => html`<td>${value(vest, helmet)}</td>`)}</tr>`)}</tbody>
    </table></div>`;
}

const bodyDamage = (g: GunDetails, vest: number, helmet: number) =>
    g.bullet.damage * (1 - vest) * (1 - helmet * wiki.armor.helmetBodyShare);

export function timeToKill(g: GunDetails, vest: number, helmet: number) {
    // Rounded so that e.g. 100 / 10.000000000000002 does not count as one shot less or more.
    const shots = Math.ceil(Number((wiki.armor.health / (bodyDamage(g, vest, helmet) * g.bulletCount)).toFixed(6)));
    return { ms: num(shotTime(g, shots) * 1000, 0), reloads: !g.ammoInfinite && shots > g.clip[0] };
}

export function gunDamage(g: GunDetails): (Raw | false)[] {
    const { damage } = g.bullet;
    if (!damage) return [];
    const { health } = wiki.armor;
    const head = (helmet: number) => damage * g.headshotMult * (1 - helmet);
    let reloads = false;
    const kill = (vest: number, helmet: number) => {
        const time = timeToKill(g, vest, helmet);
        reloads ||= time.reloads;
        return `${time.ms}${time.reloads ? "*" : ""}`;
    };
    const pellets = g.bulletCount > 1;
    const times = armorTable(pellets ? `${num(damage)} × ${g.bulletCount} damage` : `${num(damage)} damage`, kill);
    return [
        section("Damage", html`${pellets && html`<p>Each shot fires ${g.bulletCount} bullets. These tables show one of them.</p>`}
            <h3>Body Shots</h3>${armorTable(`${num(damage)} damage`, (vest, helmet) => num(bodyDamage(g, vest, helmet), 3))}
            <h3>Head Shots</h3>${armorTable(`${num(damage * g.headshotMult)} damage`, (_, helmet) => num(head(helmet), 3))}`),
        section("Time to Kill (ms)", html`${times}<p class="note"><i>From the first shot to the last at close range, against ${health} health.${pellets && " Every bullet hits."}
            Headshots are not included.${reloads && " * Needs more than one magazine; the reload is not included."}</i></p>`),
    ];
}

export const gunLinks = (g: GunDetails) =>
    section("Links", g.links.length > 0 && html`<ul>${g.links.map((l) => html`<li><a href="${GAME_URL}/${l}">${GAME_URL}/${l}</a></li>`)}</ul>`);
