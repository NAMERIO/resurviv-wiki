import { html, Raw } from "./html.ts";

/** The game's AdSense account. Its approval and ads.txt on resurviv.biz also cover subdomains. */
const CLIENT = "ca-pub-1712213211562891";
/** The game's left and right side ads, top to bottom. A unit may be used more than once. */
const SLOTS = ["7549696539", "1591617255", "7549696539", "1591617255"];

/** Real ads load only on the live site, so tests never count as views. */
const live = /(^|\.)resurviv\.biz$/.test(location.hostname);

export const sideAds = (): Raw | false =>
    (live || import.meta.env.DEV) &&
    html`${SLOTS.map((slot) => html`<aside class="ad" aria-label="Advertisement"><small>Advertisement</small><div data-ad="${slot}"></div></aside>`)}`;

let script: HTMLScriptElement | undefined;

/** Fills the ads on the page just shown. Hidden ads, such as on phones, are left empty. */
export function mountAds(root: HTMLElement) {
    for (const box of root.querySelectorAll<HTMLElement>("[data-ad]")) {
        if (!box.clientWidth) continue;
        const width = box.clientWidth >= 300 ? 300 : 160;
        if (!live) {
            box.innerHTML = html`<div class="ad-test" style="width:${width}px"></div>`.value;
            continue;
        }
        box.innerHTML = html`<ins class="adsbygoogle" style="display:inline-block;width:${width}px;height:600px" data-ad-client="${CLIENT}" data-ad-slot="${box.dataset.ad!}"></ins>`.value;
        if (!script) {
            script = document.createElement("script");
            script.async = true;
            script.crossOrigin = "anonymous";
            script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`;
            document.head.append(script);
        }
        const ads = window as unknown as { adsbygoogle?: object[] };
        (ads.adsbygoogle ??= []).push({});
    }
}
