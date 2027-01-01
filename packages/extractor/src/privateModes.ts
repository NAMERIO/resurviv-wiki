import type { InfoRow, ModeEntry } from "@resurviv-wiki/types";
import { renderBikes } from "./bikes.ts";
import { copySprite } from "./draw.ts";
import { privateLobby } from "./game.ts";

const { defs, settings, mapName, gunGameWeapons, gunGameRespawn, firstTo, colorTiles, deadlyTrails, lobby } = privateLobby;

export const PRIVATE_GROUP = "Private Lobby";

/** Their maps inherit Normal's loot tables and bridges, but have neither. */
export const EMPTY_ARENAS = new Set(["color_tiles", "deadly_trails"]);

const NAMES: Record<string, string> = {
    hide_and_seek: "Prop Hunt",
    infected: "Infected",
    among_us: "Among Us",
};

const list = (values: readonly number[]) => `${values.slice(0, -1).join(", ")} or ${values.at(-1)}`;
const secs = (n: number): string => (n >= 120 && n % 60 === 0 ? `${n / 60} minutes` : `${n} ${n === 1 ? "second" : "seconds"}`);
const percent = (n: number) => `${Math.round(n * 100)}%`;
const faster = (multiplier: number) => `${percent(multiplier - 1)} faster`;

interface Details {
    about: string[];
    rows?: InfoRow[];
    gear?: ModeEntry["gear"];
}

const prop = settings.HideAndSeekSettings;
const infected = settings.InfectedSettings;
const ctf = settings.CaptureTheFlagSettings;
const hill = settings.KingOfTheHillSettings;
const dom = settings.DominationSettings;
const bed = settings.BedWarSettings;
const bomb = settings.PlantTheBombSettings;
const zone = settings.ZoneDeathmatchSettings;
const tiles = colorTiles.ColorTilesConfig;
const trails = deadlyTrails.DeadlyTrailsConfig;
// Written inline in the game server's GameModeManager.handlePlayerDeath.
const OBJECTIVE_RESPAWN = 5;

const timed = (s: any): InfoRow[] => [
    ["Points to win", String(s.scoreLimit)],
    ["Time limit", secs(s.matchDuration)],
    ["Respawn", secs(OBJECTIVE_RESPAWN)],
];

const roundPoints = (s: any): string =>
    `The last player left wins the round and gets a point. Whoever has the most points after all the rounds wins, and a tie adds up to ${s.maxTiebreakRounds} more rounds.`;
const roundRows: InfoRow[] = [["Players", `Up to ${lobby.freeForAll}`], ["Rounds", list(firstTo)], ["Loot", "None"]];

const DETAILS: Record<string, Details> = {
    pvp: {
        about: [
            "Teams fight in rounds. The last team alive wins the round, and the first team to win enough rounds wins the match.",
            "The host picks the map, the number of teams and how many round wins are needed.",
            "With more than one player per team, the host can also turn on Knocked. Players then get knocked down and can be revived instead of dying right away, but a team with everyone knocked is out.",
        ],
        rows: [["Number of teams", `2 to ${lobby.maxTeams}`], ["Round wins needed", list(firstTo)]],
    },
    gun_game: {
        about: [
            `Everyone fights for themselves and starts with the same gun. A kill with your current weapon gives you the next of ${gunGameWeapons.length} weapons.`,
            "The first player to get a kill with the last weapon wins.",
        ],
        rows: [["Players", `Up to ${lobby.freeForAll}`], ["Respawn", secs(gunGameRespawn)]],
        gear: [["Weapon order", gunGameWeapons]],
    },
    battle_royale: {
        about: ["A battle royale match with only the people in your lobby. The last player or team alive wins."],
    },
    hide_and_seek: {
        about: [
            `Hiders disguise themselves as objects on the map. Seekers are released after ${secs(prop.hunterReleaseDelay)} and have to find and kill them. Each hider also gets a ${prop.hiderBlindThrowable} to escape with.`,
            `Hiders can change their disguise ${prop.propSwitchLimit} times. Every ${secs(prop.hiderNoiseInterval)} they make a noise that gives away roughly where they are.`,
            `Seekers move ${faster(prop.seekerSpeedMultiplier)}, but lose ${prop.seekerWrongPropDamage} health for shooting an object that is not a player.`,
            "Seekers win when every hider is dead. Hiders win if any are left when the zone finishes closing.",
        ],
        gear: [["Hiders", [prop.hiderPrimaryWeapon]], ["Seekers", [prop.seekerPrimaryWeapon]]],
    },
    infected: {
        about: [
            "Zombies chase the humans. A human killed by a zombie becomes a zombie too.",
            `Zombies have no guns, but move ${faster(infected.zombieSpeedMultiplier)}, take ${percent(infected.zombieDamageReduction)} less damage and respawn after ${secs(infected.zombieRespawnCooldown)}.`,
            `Every ${secs(infected.humanNoiseInterval)} humans make a noise that gives away roughly where they are.`,
            "Zombies win when no humans are left. Humans win if any are left when the zone finishes closing.",
        ],
        gear: [["Humans", [infected.humanPrimaryWeapon]], ["Zombies", [infected.zombieOutfit]]],
    },
    among_us: {
        about: [
            "Some players are secretly impostors and the rest are crewmates. Everyone carries a karambit, but only an impostor's can kill.",
            "Report a body or press the emergency button to call a meeting, where living players talk and vote on who to eject. Each player can press the button once.",
            "Crewmates win when every impostor is gone. Impostors win once there are as many of them as crewmates.",
        ],
        rows: [["Impostors", list(lobby.impostors)], ["Players needed", list(lobby.impostors.map((n: number) => n * 2 + 1))]],
    },
    capture_the_flag: {
        about: [
            `Take the enemy flag and carry it back to your base for ${ctf.captureScore} points.`,
            `A dropped flag returns to its base after ${secs(ctf.droppedFlagReturnTime)}. If time runs out, the team with more points wins.`,
        ],
        rows: [["Points per capture", String(ctf.captureScore)], ...timed(ctf)],
    },
    king_of_the_hill: {
        about: [
            `Hold the hill to earn ${hill.pointsPerSecond} point per second. If time runs out, the team with more points wins.`,
            `Each hill lasts ${secs(hill.hillDuration)}, and the next one opens ${secs(hill.nextHillDelay)} later.`,
        ],
        rows: timed(hill),
    },
    domination: {
        about: [
            `Capture and hold points around the map. Each one you own earns ${dom.pointsPerSecond} point per second.`,
            `Taking a free point needs ${secs(dom.neutralCaptureTime)}, and taking an enemy's needs ${secs(dom.enemyCaptureTime)}. Nobody makes progress while both teams are in it.`,
        ],
        rows: [["Capture points", String(lobby.dominationPoints)], ...timed(dom)],
    },
    bed_war: {
        about: [
            "Each team has a bed. You respawn as long as yours is standing, so protect it and destroy the enemy's.",
            `When time runs out both beds are destroyed and nobody respawns. Grenades do only ${percent(bed.grenadeDamageMultiplier)} of their damage to beds.`,
        ],
        rows: [["Beds last", secs(bed.matchDuration)], ["Respawn", secs(bed.respawnCooldown)]],
    },
    plant_the_bomb: {
        about: [
            "One team attacks and tries to plant a bomb, and the other defends and tries to defuse it. There are no respawns during a round.",
            `Each team attacks for ${bomb.attackRoundsPerTeam} rounds. The team that won more of the ${bomb.totalRounds} rounds wins the match.`,
        ],
        rows: [
            ["Rounds", String(bomb.totalRounds)],
            ["Round time", secs(bomb.roundDuration)],
            ["Planting", secs(bomb.plantDuration)],
            ["Defusing", secs(bomb.defuseDuration)],
            ["Bomb timer", secs(bomb.bombDuration)],
        ],
    },
    zone_deathmatch: {
        about: [
            "Deathmatch where you respawn after dying. Later in each round respawns stop, and the last one alive wins the round.",
            `A kill is worth ${zone.killHalfPoints / 2} points and a round win ${zone.winHalfPoints / 2}. The host picks the map, the number of rounds, and whether to play in teams.`,
        ],
        rows: [
            ["Respawn", secs(zone.respawnDelay)],
            ["Rounds", list(firstTo)],
            ["Number of teams", `None, or 2 to ${lobby.maxZoneTeams}`],
        ],
    },
    color_tiles: {
        about: [
            `Everyone stands on a floor of ${tiles.gridSize ** 2} colored tiles. The game calls a color, and when the time runs out every other tile drops. Anyone not on the right color is out.`,
            `You get ${secs(tiles.callTime)} for the first color and less each time, down to ${secs(tiles.minCallTime)}. There are also fewer and fewer safe tiles, from ${colorTiles.getColorTilesSafeTileCount(1)} down to ${tiles.minSafeTiles}.`,
            `Punches do no damage, but push other players away. Hold the attack for up to ${secs(colorTiles.ChargedPunchConfig.chargeTime)} to push them further.`,
            roundPoints(tiles),
        ],
        rows: [...roundRows, ["Colors", colorTiles.ColorTilesColors.map((c: any) => c.name).join(", ")]],
    },
    deadly_trails: {
        about: [
            "Everyone rides a motorcycle that leaves a colored trail behind it. Touch any trail, even your own, and you crash and are out. You cannot stop or get off.",
            `Each part of a trail disappears after ${trails.trailLifetime} seconds.`,
            `After ${secs(trails.openTime)} the zone starts to shrink, until there is nothing left of it. Stay outside it for ${secs(trails.outsideTime)} and you crash.`,
            roundPoints(trails),
        ],
        rows: [...roundRows, ["Zone starts shrinking", `After ${secs(trails.openTime)}`]],
    },
    bot_duel_easy: {
        about: ["Fight a bot one on one to practice. Rounds keep going until you leave."],
        rows: [["Difficulty", "Cluck Cluck, Regular, Sweat or Final Boss"]],
    },
};

export async function extractPrivateModes(maps: ModeEntry[]): Promise<ModeEntry[]> {
    const bikes = await renderBikes();
    return Object.keys(defs)
        .filter((id) => !/^bot_duel_(medium|hard|toxic)$/.test(id))
        .map((id): ModeEntry => {
            const def = defs[id];
            const details = DETAILS[id];
            if (!details) throw new Error(`Private lobby mode without a description: ${id}`);
            const map: string | undefined = mapName(id);
            const own = maps.find((m) => m.id === `mode-${id}`);
            const teams = Object.values<string>(def.teamNames).filter(Boolean);
            const rows: InfoRow[] = [["Played in", "Private lobbies"]];
            if (teams.length === 2) rows.push(["Teams", teams.join(" and ")]);
            rows.push(...(details.rows ?? []));
            if (!map) rows.push(["Map", "Chosen by the host"]);
            return {
                id: `mode-${id}`,
                cat: "modes",
                group: PRIVATE_GROUP,
                name: NAMES[id] ?? def.name,
                img: copySprite(def.icon.replace(/^.*\/|\.\w+$/g, "")) ?? "",
                info: [{ title: "Match", rows }],
                ...(map && { map }),
                about: details.about,
                ...(EMPTY_ARENAS.has(id) && { noLoot: true }),
                ...(id === "deadly_trails" && { bikes }),
                ...(details.gear && { gear: details.gear }),
                spawns: own?.spawns ?? [],
                randomSpawns: own?.randomSpawns ?? [],
            };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
}
