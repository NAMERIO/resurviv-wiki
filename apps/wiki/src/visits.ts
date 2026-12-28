export const SHOW_VISITS: boolean = false;
const COUNTER = "https://namerio.goatcounter.com";

export function countVisit() {
    if (location.hostname !== "wiki.resurviv.biz") return;
    const script = document.createElement("script");
    script.async = true;
    script.dataset.goatcounter = `${COUNTER}/count`;
    script.src = "https://gc.zgo.at/count.js";
    document.head.append(script);
}
export async function totalVisits(): Promise<number> {
    const res = await fetch(`${COUNTER}/counter/TOTAL.json`, { cache: "no-cache", signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(String(res.status));
    const { count }: { count: string } = await res.json();
    const total = Number.parseInt(String(count).replace(/\D/g, ""), 10);
    if (Number.isNaN(total)) throw new Error("No visit count");
    return total;
}
