import { find, RARITIES, wiki } from "../data.ts";
import { DISCORD_URL, GAME_REPO_URL } from "../holders.ts";
import { html, Raw } from "../html.ts";
import { inline, percent, tiles } from "../ui.ts";
import { gp } from "./shop.ts";

const crumbs = (name: string, inShop = true) =>
    html`<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Wiki</a> / ${inShop && html`<a href="/shop/">Shop</a> / `}${name}</nav>`;

const card = (label: string, url: string, src: string, note: string) =>
    html`<a class="card" href="${url}"><img src="/${src}" alt="" width="100" height="100" /><b>${label}</b><small>${note}</small></a>`;

const known = (ids: string[]) => ids.map(find).filter((e) => e !== undefined);
const date = (time: number) => new Date(time).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/New_York" });
const range = (prices: number[]) => `${Math.min(...prices).toLocaleString()} to ${gp(Math.max(...prices))}`;
const cratePrices = () => wiki.crates.filter((c) => !c.ads).map((c) => c.price);
const earned = (rewards: { gp?: number }[]) => rewards.reduce((sum, r) => sum + (r.gp ?? 0), 0);

export function shop(): Raw {
    const { gifts, ticketEnd } = wiki.shop;
    return html`<main class="page">${crumbs("Shop", false)}<h1>Shop</h1>
        <p>Select <b>Shop</b> in the game's main menu to open it. Everything in it is a cosmetic, so nothing you buy makes you stronger. You pay with <a href="/gp/">Golden Potatoes (GP)</a>, which you earn by playing.</p>
        <div class="cards">
            ${card("GP", "/gp/", "img/game/currency-potato-sack.svg", "How to earn and spend it")}
            ${card("Bundles", "/bundles/", "img/site/bundle.webp", range(wiki.bundles.map((b) => b.price)))}
            ${card("Spin Crates", "/crates/", wiki.crates[0].img, range(cratePrices()))}
            ${card("Vault", "/vault/", "img/game/vault-icon.png", "Weekly Melee and free wheel")}
            ${card("Market", "/market/", "img/game/shop_icon.svg", "Buy, sell and auction")}
        </div>
        <section><h2>What each tab has</h2><div class="scroll"><table>
            <thead><tr><th>Tab</th><th>What you find there</th></tr></thead>
            <tbody>
                <tr><td>Shop</td><td>Featured <a href="/bundles/">bundles</a>, <a href="/crates/">spin crates</a> and free GP.</td></tr>
                <tr><td>Vault</td><td>The <a href="/vault/">Weekly Melee and the Weekly Wheel</a>.</td></tr>
                <tr><td>Gifts</td><td>Free gifts. This tab only shows during an event.</td></tr>
                <tr><td>Market Buy</td><td><a href="/market/">Items other players are selling</a>.</td></tr>
                <tr><td>Market Sell</td><td>Your own items, to sell or to auction.</td></tr>
                <tr><td>Auctions</td><td><a href="/market/">Items you can bid on</a>.</td></tr>
            </tbody></table></div></section>
        <section><h2>5 Days of Gifts</h2>
            <p>From ${date(gifts.start)} to ${date(gifts.end - 1)}. A new gift unlocks every day at midnight EST. If you miss a day, you can still open its gift before the event ends. You can't sell these items or give them away.</p>
            <div class="scroll"><table><thead><tr><th>Day</th><th>Gift</th></tr></thead>
                <tbody>${gifts.rewards.map(({ item, gp: amount }, i) => {
                    const entry = item ? find(item) : undefined;
                    return html`<tr><td>${i + 1}</td><td>${entry ? inline(entry) : gp(amount ?? 0)}</td></tr>`;
                })}</tbody></table></div></section>
        <section><h2>Free Fall Ticket</h2>
            <p><img class="ticket" src="/img/game/loot-free-fall-ticket.svg" alt="" width="64" height="64" /> A very rare ticket you can find by breaking crates in a match while logged in. The game gives the chance as 1 in 2,500. Everyone in your squad with an account gets it too.</p>
            <p>With the ticket, featured bundles are free until ${date(ticketEnd - 1)}. You can get each one once. You can't sell the items or give them away.</p></section>
    </main>`;
}

export function goldenPotatoes(): Raw {
    const { sideQuests, adGp, adsPerDay, socialGp, gifts, melee } = wiki.shop;
    const season = wiki.passes[0];
    const giftGp = earned(gifts.rewards);
    return html`<main class="page">${crumbs("Golden Potatoes")}<h1>Golden Potatoes (GP)</h1>
        <p><img class="ticket" src="/img/game/currency-potato-sack.svg" alt="" width="64" height="64" /> GP is the money of Resurviv. You earn it by playing. It is not sold for real money. You need an account to collect it.</p>
        <section><h2>How to earn GP</h2><div class="scroll"><table>
            <thead><tr><th>How</th><th class="num">GP</th><th>Notes</th></tr></thead>
            <tbody>
                <tr><td>Side Quests</td><td class="num">${Math.min(...sideQuests.map((q) => q.gp))}–${Math.max(...sideQuests.map((q) => q.gp))}</td><td>One at a time. The next one comes 24 hours after you finish it.</td></tr>
                <tr><td><a href="/pass/">Survivr Pass</a>, normal rewards</td><td class="num">${earned(season.normal).toLocaleString()}</td><td>In total, in season ${season.season}.</td></tr>
                <tr><td><a href="/pass/">Survivr Pass</a>, premium rewards</td><td class="num">${earned(season.premium).toLocaleString()}</td><td>In total, in season ${season.season}. Needs the Premium Pass.</td></tr>
                ${season.overflow && html`<tr><td>Pass after level 100</td><td class="num">${season.overflow.gp}</td><td>For every ${season.overflow.xp} XP.</td></tr>`}
                <tr><td>Video Reward</td><td class="num">${adGp}</td><td>For watching an ad. Up to ${adsPerDay} times a day.</td></tr>
                <tr><td>Star the <a href="${GAME_REPO_URL}">game on GitHub</a></td><td class="num">${socialGp}</td><td>Once. Claim it in the shop.</td></tr>
                <tr><td>Join the <a href="${DISCORD_URL}">Discord server</a></td><td class="num">${socialGp}</td><td>Once. Claim it in the shop.</td></tr>
                ${giftGp > 0 && html`<tr><td><a href="/shop/">5 Days of Gifts</a></td><td class="num">${giftGp.toLocaleString()}</td><td>From ${date(gifts.start)} to ${date(gifts.end - 1)}.</td></tr>`}
                <tr><td><a href="/market/">Market and auctions</a></td><td class="num">Your price</td><td>Sell cosmetics to other players. You keep the full price.</td></tr>
                <tr><td>Friends</td><td class="num">Any</td><td>Friends can send you GP.</td></tr>
            </tbody></table></div></section>
        <section><h2>Side Quests</h2><div class="scroll"><table>
            <thead><tr><th>Quest</th><th class="num">GP</th></tr></thead>
            <tbody>${sideQuests.map((q) => html`<tr><td>${q.title}</td><td class="num">${q.gp}</td></tr>`)}</tbody></table></div></section>
        <section><h2>What to spend it on</h2><div class="scroll"><table>
            <thead><tr><th>What</th><th class="num">Price</th></tr></thead>
            <tbody>
                <tr><td><a href="/crates/">Spin Crates</a></td><td class="num">${range(cratePrices())}</td></tr>
                <tr><td><a href="/bundles/">Bundles</a></td><td class="num">${range(wiki.bundles.map((b) => b.price))}</td></tr>
                <tr><td><a href="/vault/">Weekly Melee</a></td><td class="num">${range(melee.map((m) => m.price))}</td></tr>
                ${season.premiumPrice && html`<tr><td><a href="/pass/">Premium Pass</a></td><td class="num">${gp(season.premiumPrice)}</td></tr>`}
                ${season.unlockAllPrice && html`<tr><td>Unlock every pass reward at once</td><td class="num">${gp(season.unlockAllPrice)}</td></tr>`}
                <tr><td><a href="/market/">Items from other players</a></td><td class="num">Up to ${gp(wiki.shop.market.maxPrice)}</td></tr>
            </tbody></table></div></section>
    </main>`;
}

export function vault(): Raw {
    const { melee, meleeStock, wheel, wheelLevel } = wiki.shop;
    const prices = [...new Set(melee.map((m) => m.price))];
    return html`<main class="page">${crumbs("Vault")}<h1>Vault</h1>
        <p>The Vault is a tab in the <a href="/shop/">shop</a> with two things that change every week.</p>
        <section><h2>Weekly Melee</h2>
            <p>One melee skin each week. Only ${meleeStock} are sold to all players together, and you can buy one. ${meleeStock / 3} go on sale each Sunday at 3 AM, 11 AM and 7 PM EST. The same skin does not come back for at least 7 weeks.</p>
            ${prices.map((price) => html`<h3>${gp(price)}</h3>${tiles(known(melee.filter((m) => m.price === price).map((m) => m.id)))}`)}</section>
        <section><h2>Weekly Wheel</h2>
            <p>One free spin a week, once your <a href="/pass/">Survivr Pass</a> is level ${wheelLevel} or higher. It gives one of ${wheel.length} skins, each with the same chance (${percent(1 / wheel.length)}). A new week starts on Monday at midnight UTC.</p>
            ${tiles(known(wheel))}</section>
    </main>`;
}

export function market(): Raw {
    const { maxPrice, hours, startShare, values } = wiki.shop.market;
    return html`<main class="page">${crumbs("Market and Auctions")}<h1>Market and Auctions</h1>
        <p>Players sell cosmetics to each other here for <a href="/gp/">GP</a>: skins, gun skins, melee skins, emotes, and heal, adrenaline and death effects.</p>
        <section><h2>Market</h2><ul>
            <li>Choose any price from 1 to ${gp(maxPrice)}. There is no fee, so you get the full price.</li>
            <li>A listing lasts ${hours} hours. If nobody buys the item, it comes back to you.</li>
            <li>While an item is listed, you can't use it.</li>
        </ul></section>
        <section><h2>Auctions</h2><ul>
            <li>An auction lasts ${hours} hours and the highest bid wins. With no bids, the item comes back to the seller.</li>
            <li>Your GP is taken when you bid. You get it back when someone bids more.</li>
            <li>The highest price an auction can start at is ${percent(startShare)} of what the game says the item is worth.</li>
        </ul>
        <div class="scroll"><table><thead><tr><th>Rarity</th><th class="num">Worth</th><th class="num">Highest start price</th></tr></thead>
            <tbody>${values.map(({ rarity, value }) => html`<tr><td>${RARITIES[rarity]}</td><td class="num">${gp(value)}</td><td class="num">${gp(Math.floor(value * startShare))}</td></tr>`)}</tbody></table></div></section>
        <section><h2>What you can't sell</h2><ul>
            <li>Stock items.</li>
            <li>Items from the Free Fall Ticket or 5 Days of Gifts.</li>
            <li>Crosshairs.</li>
        </ul></section>
        <section><h2>Giving items away</h2><p>You can also send GP and items to a friend from your friends list, up to 20 items at a time.</p></section>
    </main>`;
}
