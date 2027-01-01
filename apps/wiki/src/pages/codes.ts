import type { LootData, Puzzle, PuzzleCode } from "@resurviv-wiki/types";
import { find, groupBy, loadLoot, wiki } from "../data.ts";
import { html, Raw } from "../html.ts";
import { href, inline, percent, tiles } from "../ui.ts";
import { tierLink } from "./entry.ts";

const modeLinks = (modes: string[]): Raw => {
    const known = modes.map((m) => find(`mode-${m}`)).filter((e) => e !== undefined);
    return html`${known.map((e, i) => html`${i > 0 && ", "}<a href="${href(e)}">${e.name}</a>`)}`;
};

function codeView({ name, image }: Puzzle, { steps, spots, modes }: PuzzleCode, titled: boolean): Raw {
    return html`${titled && html`<h3>${steps.length} symbol code</h3>`}
        <p><b>Works in:</b> ${modeLinks(modes)}</p>
        <ol class="code-steps">${steps.map((step) => html`<li>${step}</li>`)}</ol>
        <div class="layouts"><figure><div class="code-picture">
            <img src="/${image.src}" width="${image.w}" height="${image.h}" alt="${name}: ${steps.join(", ")}" loading="lazy" />
            ${spots.map(([x, y], i) => html`<span class="code-spot" style="left:${x}%;top:${y}%" aria-hidden="true">${i + 1}</span>`)}
        </div></figure></div>`;
}

/** What a loot table gives, with the modes that share the same odds together. */
function rewards(loot: LootData, tier: string, modes: string[]): Raw[] {
    const groups = groupBy(modes.filter((mode) => loot[mode]?.[tier]), (mode) => JSON.stringify(loot[mode][tier]));
    return [...groups.values()].map((same) => {
        const rows = [...loot[same[0]][tier]].sort((a, b) => b[2] - a[2]);
        const total = rows.reduce((sum, [, , weight]) => sum + weight, 0);
        return html`<tr><td>${rows.map(([id, , weight]) => {
            const entry = find(id);
            const label = loot[same[0]][id] ? html`Random item: ${tierLink(same[0], id)}` : entry ? inline(entry) : id || "Nothing";
            return html`<div class="code-loot">${label}${rows.length > 1 && ` ${percent(weight / total)}`}</div>`;
        })}</td><td>${same.length === modes.length ? "All of them" : modeLinks(same)}</td></tr>`;
    });
}

function puzzleSection(puzzle: Puzzle, loot: LootData): Raw {
    const building = find(puzzle.building);
    const modes = puzzle.codes.flatMap((c) => c.modes);
    const rows = puzzle.tiers.flatMap((tier) => rewards(loot, tier, modes));
    const inside = puzzle.inside.map(find).filter((e) => e !== undefined);
    const several = puzzle.codes[0].steps.length > 1;
    return html`<section id="${puzzle.id}"><h2>${puzzle.name}</h2>
        <p>${puzzle.about}${building && html` See the <a href="${href(building)}">${building.name}</a> page for the full layout.`}</p>
        ${puzzle.codes.length > 1 && html`<p>The code depends on the mode, so check which one you are playing.</p>`}
        ${puzzle.codes.map((code) => codeView(puzzle, code, puzzle.codes.length > 1))}
        <p>The door opens ${puzzle.opensAfter} seconds after the ${several ? "last press" : "press"}.</p>
        ${puzzle.notes.map((note) => html`<p>${note}</p>`)}
        <h3>What's behind the door</h3>
        ${rows.length > 0 && html`<div class="scroll"><table><thead><tr><th>Loot</th><th>Modes</th></tr></thead><tbody>${rows}</tbody></table></div>`}
        ${inside.length > 0 && tiles(inside)}
    </section>`;
}

export async function codes(): Promise<Raw> {
    const loot = await loadLoot();
    const { puzzles } = wiki;
    return html`<main class="page"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Wiki</a> / Codes and Puzzles</nav>
        <h1>Codes and Puzzles</h1>
        <p>Some doors only open after you press the right things in the right order. The numbers on each picture show the order.</p>
        <ul>${puzzles.map((p) => html`<li><a href="#${p.id}">${p.name}</a></li>`)}</ul>
        <section><h2>How codes work</h2><ul>
            <li>Stand next to a panel, switch or bottle and use it with <kbd>F</kbd>.</li>
            <li>You have ${puzzles[0].timeLimit} seconds between presses. If you take longer, the code resets and you start over.</li>
            <li>The game does not tell you right away when you press a wrong one. Wait for the error sound, then start again from the first.</li>
            <li>A door that is open stays open for the rest of the match, so others can walk in too.</li>
        </ul></section>
        ${puzzles.map((p) => puzzleSection(p, loot))}
    </main>`;
}
