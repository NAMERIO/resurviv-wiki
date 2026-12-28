import type { SourceData } from "@resurviv-wiki/types";
import { loadSources } from "./data.ts";
import { html, Raw } from "./html.ts";

/** A closed box that lists the game files behind a page once it is opened. */
export const sourceBox = (id: string): Raw =>
    html`<details class="navbox sources" data-sources="${id}"><summary>Source</summary><div><p>Loading…</p></div></details>`;

const KINDS: [title: string, pattern: RegExp][] = [
    ["Images", /\.(svg|png)$/],
    ["Sounds", /\.mp3$/],
    ["Code", /\.ts(#L\d+)?$/],
];

function fileLists({ base, files, pages }: SourceData, id: string): Raw {
    const list = (pages[id] ?? []).map((i) => files[i]);
    if (!list.length) return html`<p>No source files are known for this page.</p>`;
    return html`${KINDS.map(([title, pattern]) => {
        const found = list.filter((file) => pattern.test(file));
        return found.length > 0 && html`<h3>${title} <small>${found.length}</small></h3>
            <ul>${found.map((file) => html`<li><a href="${base}${file}" title="${file}">${file.split("/").pop()!.replace("#L", ", line ")}</a></li>`)}</ul>`;
    })}`;
}

export function mountSources(root: HTMLElement) {
    // `toggle` does not bubble, so it is caught on the way down.
    root.addEventListener(
        "toggle",
        async (event) => {
            const box = event.target as HTMLDetailsElement;
            const id = box.dataset.sources;
            if (!id || !box.open || box.dataset.loaded) return;
            const body = box.querySelector("div")!;
            try {
                body.innerHTML = fileLists(await loadSources(), id).value;
                box.dataset.loaded = "";
            } catch (error) {
                console.error(error);
                body.innerHTML = "<p>The source files could not be loaded. Close and open this to try again.</p>";
            }
        },
        true,
    );
}
