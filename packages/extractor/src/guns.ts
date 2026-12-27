import fs from "node:fs";
import path from "node:path";
import type { GunBullet, GunDetails, GunImage, NamedSound } from "@resurviv-wiki/types";
import { copySprite } from "./draw.ts";
import { GameConfig, GameObjectDefs, gameDir, spriteFile } from "./game.ts";
import { copySound } from "./sounds.ts";

/** The casing each ammo ejects. The game keeps these beside its particle code, which needs a browser to load. */
const casings = new Map<string, string>();
{
    const source = fs.readFileSync(path.join(gameDir, "client/src/objects/particles.ts"), "utf8");
    for (const [, id, body] of source.matchAll(/^ {4}"?(\w+)"?: createCasing\(\{([\s\S]*?)\}\),$/gm)) {
        casings.set(id, /image: \["([^"]+)"/.exec(body)?.[1] ?? "part-shell-01.img");
    }
    if (!casings.size) throw new Error("No bullet casings found in the game's particles.ts");
}

const singles = new Map<string, string>();
for (const [id, def] of Object.entries(GameObjectDefs)) {
    if (def.type === "gun" && def.dualWieldType) singles.set(def.dualWieldType, id);
}

const SOUNDS: [key: string, label: string, always: boolean][] = [
    ["pickup", "Pickup Sound", true],
    ["shoot", "Shooting Sound", true],
    ["shootAlt", "Alternate Shooting Sound", false],
    ["shootLast", "Last Shot Sound", false],
    ["empty", "Empty Fire Sound", true],
    ["reload", "Reload Sound", true],
    ["reloadAlt", "Full Reload Sound", false],
    ["cycle", "Cycle Sound", false],
    ["pull", "Pull Sound", false],
    ["deploy", "Deploy Sound", true],
];

async function sounds(def: any): Promise<NamedSound[]> {
    const list = SOUNDS.filter(([key, , always]) => always || def.sound[key]).map(([key, label]) => [label, def.sound[key]]);
    for (const [team, name] of Object.entries((def.sound.shootTeam ?? {}) as Record<string, string>)) {
        if (name !== def.sound.shoot) list.push([`Shooting Sound (Team ${team})`, name]);
    }
    return Promise.all(list.map(async ([label, name]) => ({ label, sound: await copySound(name) })));
}

function bulletDetails(id: string): GunBullet {
    const def = GameObjectDefs[id];
    const colors = GameConfig.tracerColors[def.tracerColor];
    return {
        id,
        damage: def.damage,
        obstacleDamage: def.obstacleDamage,
        falloff: def.falloff,
        speed: def.speed,
        range: def.distance,
        suppressed: !!def.suppressed,
        skipCollision: !!def.skipCollision,
        ...(def.onHit && { onHit: def.onHit }),
        tracer: {
            type: def.tracerColor,
            width: def.tracerWidth,
            length: def.tracerLength,
            ...(colors && {
                regular: colors.regular,
                saturated: colors.saturated,
                chambered: colors.chambered,
            }),
        },
    };
}

export async function gunDetails(id: string, def: any): Promise<GunDetails> {
    const image = (label: string, sprite: string | undefined, tint: number | undefined): GunImage => {
        const src = sprite && spriteFile(sprite) ? copySprite(sprite) : undefined;
        return { label, ...(src && { src, tint: tint ?? 0xffffff }) };
    };
    const projectile = def.projType ? GameObjectDefs[def.projType] : undefined;
    const explosion = GameObjectDefs[def.bulletType]?.onHit ?? projectile?.explosionType;
    const casing = casings.get(def.ammo);
    const file = spriteFile(def.lootImg.sprite);
    return {
        fireMode: def.fireMode,
        ammo: def.ammo,
        ammoSpawn: def.ammoSpawnCount,
        ...(casing && spriteFile(casing) && { shell: copySprite(casing) }),
        ammoInfinite: !!def.ammoInfinite,
        clip: [def.maxClip, def.extendedClip],
        reload: [def.maxReload, def.extendedReload],
        reloadTime: def.reloadTime,
        ...(def.reloadTimeAlt && { reloadTimeAlt: def.reloadTimeAlt }),
        switchDelay: def.switchDelay,
        fireDelay: def.fireDelay,
        ...(def.fireMode === "burst" && { burst: { count: def.burstCount, delay: def.burstDelay } }),
        shotSpread: def.shotSpread,
        moveSpread: def.moveSpread,
        bulletCount: def.bulletCount,
        equipSpeed: GameConfig.player.moveSpeed + def.speed.equip,
        fireSpeed: GameConfig.player.moveSpeed + def.speed.equip + def.speed.attack,
        recoilTime: def.recoilTime,
        barrelLength: def.barrelLength,
        headshotMult: def.headshotMult,
        ...(def.quality !== undefined && { quality: def.quality }),
        ...(def.dualWieldType && { dual: def.dualWieldType }),
        ...(singles.has(id) && { single: singles.get(id) }),
        bullet: bulletDetails(def.bulletType),
        ...(explosion && { explosion }),
        ...(def.projType && { projectile: def.projType }),
        images: [
            image("Loot", def.lootImg.sprite, def.lootImg.tint),
            image("Dropped Border", def.lootImg.border, def.lootImg.borderTint),
            image("World", def.worldImg.sprite, def.worldImg.tint),
            image("Throwable", projectile?.worldImg?.sprite, projectile?.worldImg?.tint),
        ],
        recoil: def.worldImg.recoil,
        sounds: await sounds(def),
        ...(def.sound.fallOff && { soundFalloff: def.sound.fallOff }),
        links: file ? [`img/${file}`] : [],
    };
}
