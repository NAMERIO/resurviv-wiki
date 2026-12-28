import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import type { Shop } from "@resurviv-wiki/types";
import { copySprite } from "./draw.ts";
import { GameObjectDefs, gameDir, imgPath, load, outDir } from "./game.ts";

const vault = await load("shared/utils/weeklyVault.ts");
const gifts = await load("shared/utils/winterGifts.ts");
const { winterGiftRewards } = await load("server/src/api/winterGiftRewards.ts");
const { FreeFallTicket } = await load("shared/defs/gameObjects/freeFallTicketDefs.ts");
const { SideQuestDefs } = await load("shared/defs/gameObjects/sideQuestDefs.ts");
const market = await load("shared/utils/marketPricing.ts");

// The game does not export these, so they are read from its text.
const vaultCode = fs.readFileSync(path.join(gameDir, "shared/utils/weeklyVault.ts"), "utf8");
const routerCode = fs.readFileSync(path.join(gameDir, "server/src/api/routes/user/UserRouter.ts"), "utf8");
function read(code: string, pattern: RegExp): string {
    const match = pattern.exec(code);
    if (!match) throw new Error(`Nothing in the game's shop code matches ${pattern}`);
    return match[1];
}
const constant = (name: string) => Number(read(routerCode, new RegExp(`const ${name} = (\\d+);`)));

const meleePrices = [...read(vaultCode, /weeklyMeleePrices[^{]*\{([^}]*)\}/).matchAll(/Rarity\.(\w+)\]: (\d+)/g)];
const rarities = ["Stock", "Common", "Uncommon", "Rare", "Epic", "Mythic", "Legendary"];
const priceByRarity = new Map(meleePrices.map(([, name, price]) => [rarities.indexOf(name), Number(price)]));

export const shop: Shop = {
    melee: [...read(vaultCode, /weeklyMeleePool[^=]*= \[([^\]]*)\]/).matchAll(/"(\w+)"/g)]
        .map(([, id]) => ({ id, price: priceByRarity.get(GameObjectDefs[id].rarity)! }))
        .sort((a, b) => b.price - a.price),
    meleeStock: vault.WEEKLY_MELEE_STOCK,
    wheel: [...new Set<string>(vault.weeklyWheelPool)],
    wheelLevel: vault.WEEKLY_WHEEL_MIN_LEVEL,
    gifts: { start: gifts.WINTER_GIFTS_START_AT, end: gifts.WINTER_GIFTS_END_AT, rewards: winterGiftRewards },
    ticketEnd: FreeFallTicket.expiresAt,
    sideQuests: Object.values(SideQuestDefs as Record<string, { title: string; gp: number }>)
        .map(({ title, gp }) => ({ title, gp }))
        .sort((a, b) => b.gp - a.gp),
    adGp: constant("REWARDED_AD_GP_AMOUNT"),
    adsPerDay: constant("REWARDED_AD_GP_DAILY_LIMIT"),
    socialGp: constant("SOCIAL_GP_REWARD_AMOUNT"),
    market: {
        maxPrice: market.marketMaxSellPrice,
        hours: market.marketListingDurationMs / 3_600_000,
        startShare: market.auctionStartPriceCapPercent,
        values: Object.entries(market.marketReferenceValueByRarity as Record<string, number>)
            .map(([rarity, value]) => ({ rarity: Number(rarity), value }))
            .filter(({ value }) => value > 0),
    },
};

export async function copyShopIcons() {
    for (const icon of ["loot-free-fall-ticket", "shop_icon"]) copySprite(icon);
    // The game's picture has a wide empty border, which makes it look smaller than the other icons.
    await sharp(imgPath("vault-icon.png")).trim().toFile(path.join(outDir, "img/game/vault-icon.png"));
}
