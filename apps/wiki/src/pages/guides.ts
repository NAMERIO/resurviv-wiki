import type { PassReward, Release } from "@resurviv-wiki/types";
import { find, wiki } from "../data.ts";
import { html, Raw } from "../html.ts";
import { tile } from "../ui.ts";

const crumbs = (name: string) =>
    html`<nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Wiki</a> / ${name}</nav>`;

/** The game's default bindings, from client/src/inputBinds.ts. */
const CONTROLS: [string, [string, string][]][] = [
    ["Movement and combat", [["Move", "W A S D"], ["Aim", "Mouse"], ["Fire", "Left click"], ["Reload", "R"], ["Cancel action", "X"]]],
    ["Weapons", [["Primary, secondary", "1, 2"], ["Melee", "3"], ["Throwable", "4"], ["Next or previous weapon", "Mouse wheel"], ["Last weapon", "Q"], ["Other gun", "Space"], ["Swap gun slots", "T"], ["Stow weapons", "E"]]],
    ["Items", [["Pick up, open or revive", "F"], ["Bandage", "7"], ["Med Kit", "8"], ["Soda", "9"], ["Pills", "0"]]],
    ["Map and team", [["Map", "M"], ["Minimap", "V"], ["Emotes", "Hold right click"], ["Team pings", "Hold C"], ["Full screen", "L"]]],
];

export function howToPlay(): Raw {
    return html`<main class="page">${crumbs("How to Play")}<h1>How to Play</h1>
        <p>You land with your fists and nothing else. Find a weapon, gear up and be the last one standing.</p>
        <section><h2>Basics</h2><ul>
            <li>Break <a href="#/group/obstacles/${encodeURIComponent("Crates & Containers")}">crates</a> and search <a href="#/buildings">buildings</a> for loot.</li>
            <li>Wear a helmet and vest from the <a href="#/gear">equipment</a> page to take less damage.</li>
            <li>Heal with bandages and med kits, and use soda or pills for adrenaline. See <a href="#/healing">consumables</a>.</li>
            <li>Stay out of the red zone. It shrinks and hurts more as the match goes on.</li>
            <li>Listen for planes: airdrops carry some of the best loot.</li>
        </ul></section>
        <section><h2>Default controls</h2><p>You can change these in the game's settings.</p>
            ${CONTROLS.map(([title, rows]) => html`<h3>${title}</h3><table class="controls"><tbody>${rows.map(
                ([action, key]) => html`<tr><td>${action}</td><td><kbd>${key}</kbd></td></tr>`,
            )}</tbody></table>`)}
        </section></main>`;
}

function rewardCell(reward: PassReward | undefined): Raw {
    const entry = reward?.item ? find(reward.item) : undefined;
    return html`<td>${entry && tile(entry)}${reward?.gp && html`<div class="tile"><span class="tile-img"><img src="./img/game/currency-potato-sack.svg" alt="" loading="lazy" /></span><span class="tile-name">${reward.gp} GP</span></div>`}</td>`;
}

/** One season's rewards laid out like the pass in the game. Returns undefined for an unknown season. */
export function pass(number?: string): Raw | undefined {
    const season = number ? wiki.passes.find((p) => String(p.season) === number) : wiki.passes[0];
    if (!season) return undefined;
    const { normal, premium, premiumPrice, overflow } = season;
    const levels = [...new Set([...normal, ...premium].map((r) => r.level))].sort((a, b) => a - b);
    const row = (name: string, note: string, rewards: PassReward[]) => html`<tr class="${name.toLowerCase()}">
        <th scope="row">${name}<small>${note}</small></th>${levels.map((level) => rewardCell(rewards.find((r) => r.level === level)))}</tr>`;
    return html`<main class="page">${crumbs("Survivr Pass")}<h1>Survivr Pass</h1>
        <p>Level up to unlock rewards. <b>Normal</b> rewards are free. <b>Premium</b> rewards need the Premium Pass, which you buy once per season.</p>
        <nav class="tabs seasons" aria-label="Seasons">${wiki.passes.map((p) =>
            html`<a href="#/pass/${p.season}" ${p === season && html`aria-current="page"`}>Season ${p.season}${p.current && " (current)"}</a>`)}</nav>
        <div class="scroll track" tabindex="0" role="region" aria-label="Season ${season.season} rewards"><table>
            <thead><tr><th scope="col">Level</th>${levels.map((level) => html`<th scope="col">${level}</th>`)}</tr></thead>
            <tbody>${row("Normal", "Free", normal)}${row("Premium", !premium.length ? "None this season" : premiumPrice ? `${premiumPrice} GP` : "", premium)}</tbody>
        </table></div>
        <p class="note">Scroll sideways to see higher levels.${overflow && ` After level 100, every ${overflow.xp} XP gives ${overflow.gp} GP.`}</p>
    </main>`;
}

let releases: Promise<Release[]> | undefined;
export function loadReleases(): Promise<Release[]> {
    releases ??= fetch("./data/changelog.json").then((res) => {
        if (!res.ok) throw new Error(`changelog.json: ${res.status}`);
        return res.json();
    });
    releases.catch(() => (releases = undefined));
    return releases;
}

export function releaseNotes(release: Release): Raw {
    return html`<p class="date">${release.date}</p><h3>Version ${release.version}</h3>
        ${release.lines.map((line) =>
            line.startsWith("#") ? html`<h4>${line.replace(/^#+\s*/, "")}</h4>` : html`<p>${line.replace(/^[-*]\s*/, "")}</p>`,
        )}`;
}

export async function changelog(): Promise<Raw> {
    let body: Raw;
    try {
        body = html`${(await loadReleases()).map((r) => html`<section class="release">${releaseNotes(r)}</section>`)}`;
    } catch {
        body = html`<p>The changelog could not be loaded. Reload the page to try again.</p>`;
    }
    return html`<main class="page">${crumbs("Changelog")}<h1>Changelog</h1>${body}</main>`;
}
