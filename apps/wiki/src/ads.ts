import { html, Raw } from "./html.ts";

const CLIENT = "ca-pub-1712213211562891";
const SLOTS = ["7549696539", "1591617255", "7549696539", "1591617255"];
const live = !import.meta.env.SSR && /(^|\.)resurviv\.biz$/.test(location.hostname);

export const sideAds = (): Raw | false =>
    (live || import.meta.env.DEV || import.meta.env.SSR) &&
    html`${SLOTS.map((slot) => html`<aside class="ad" aria-label="Advertisement"><small>Advertisement</small><div data-ad="${slot}"></div></aside>`)}`;

let script: HTMLScriptElement | undefined;

export function mountAds(root: HTMLElement) {
    if (!live && !import.meta.env.DEV) {
        for (const ad of root.querySelectorAll(".ad")) ad.remove();
        return;
    }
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
