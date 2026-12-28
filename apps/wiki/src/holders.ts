import type { ItemHoldersResponse } from "@resurviv-wiki/types";
import { html, Raw } from "./html.ts";

export const GAME_URL = (import.meta.env.VITE_GAME_URL ?? "https://resurviv.biz").replace(/\/$/, "");
export const DISCORD_URL = "https://discord.gg/Tm2Rmp9aFR";
export const YOUTUBE_URL = "https://www.youtube.com/@namerio1?sub_confirmation=1";
export const TRAPRUSH_URL = "https://traprush.io";
export const KOFI_URL = "https://ko-fi.com/resurviv";
export const GAME_REPO_URL = "https://github.com/NAMERIO/resurviv";
export const WIKI_REPO_URL = "https://github.com/NAMERIO/resurviv-wiki";
const PAGE = 50;

export const statsUrl = (slug: string) => `${GAME_URL}/stats/?slug=${encodeURIComponent(slug)}`;

class NotAvailable extends Error {}

async function fetchHolders(type: string, offset: number): Promise<ItemHoldersResponse> {
    const url = `${GAME_URL}/api/item_holders/${encodeURIComponent(type)}?offset=${offset}&count=${PAGE}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (res.status === 404) throw new NotAvailable();
    if (!res.ok) throw new Error(String(res.status));
    return res.json();
}

const date = (ms: number) =>
    ms > 0 ? new Date(ms).toLocaleDateString(undefined, { dateStyle: "medium" }) : "Unknown";

const row = (h: ItemHoldersResponse["holders"][number], rank: number) => html`<tr>
    <td class="num">${rank}</td>
    <td><a href="${statsUrl(h.slug)}" target="_blank" rel="noopener">${h.username || h.slug}</a></td>
    <td class="num">${h.count}</td>
    <td>${date(h.timeAcquired)}</td>
</tr>`;

export function mountHolders(root: HTMLElement, type: string) {
    const show = (content: Raw) => (root.innerHTML = content.value);
    let loadedCount = 0;

    const fail = (error: unknown, retry: () => void) => {
        if (error instanceof NotAvailable) {
            show(html`<p class="note">The game server has no holder list for this item yet.</p>`);
            return;
        }
        show(html`<p class="note">Could not reach the game server. <button type="button">Try again</button></p>`);
        root.querySelector("button")!.addEventListener("click", retry);
    };

    const first = async () => {
        show(html`<p class="note">Loading holders…</p>`);
        let data: ItemHoldersResponse;
        try {
            data = await fetchHolders(type, 0);
        } catch (error) {
            return fail(error, first);
        }
        if (data.everyone) {
            show(html`<p>Every account owns this item by default.</p>`);
            return;
        }
        if (!data.holders.length) {
            show(html`<p>Nobody holds this item yet.</p>`);
            return;
        }
        show(html`
            <p><b>${data.total.toLocaleString()}</b> ${data.total === 1 ? "player holds" : "players hold"} this item. Select a name to open their stats.</p>
            <div class="scroll"><table>
                <thead><tr><th class="num">#</th><th>Player</th><th class="num">Copies</th><th>First acquired</th></tr></thead>
                <tbody></tbody>
            </table></div>
            <button type="button" class="more">Show more</button>`);
        const body = root.querySelector("tbody")!;
        const more = root.querySelector<HTMLButtonElement>(".more")!;
        const append = (page: ItemHoldersResponse) => {
            body.insertAdjacentHTML(
                "beforeend",
                page.holders.map((h, i) => row(h, loadedCount + i + 1).value).join(""),
            );
            loadedCount += page.holders.length;
            more.hidden = !page.holders.length || loadedCount >= page.total;
        };
        append(data);
        more.addEventListener("click", async () => {
            more.disabled = true;
            more.textContent = "Loading…";
            try {
                append(await fetchHolders(type, loadedCount));
                more.textContent = "Show more";
            } catch {
                more.textContent = "Could not load more. Try again";
            }
            more.disabled = false;
        });
    };
    void first();
}
