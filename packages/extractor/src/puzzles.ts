import type { BuildingEntry, Puzzle, PuzzleCode } from "@resurviv-wiki/types";
import { options, place, PPU, render, replacementsOf, rotate, type Scene } from "./buildings.ts";
import { MapDefs, MapObjectDefs, puzzleCodes } from "./game.ts";

interface PuzzleText {
    /** The building definition that has the puzzle. */
    part: string;
    name: string;
    about: string;
    notes?: string[];
    /** What players see for each piece, when the game's own name for it does not say. */
    labels?: Record<string, string>;
    /** The part of the building to show, in game units. */
    view: [x0: number, y0: number, x1: number, y1: number];
    /** How far to move the numbers, so that they do not cover the thing to press. */
    shift: number;
    tiers: string[];
    inside?: string[];
}

const PUZZLES: PuzzleText[] = [
    {
        part: "bunker_eye_sublevel_01",
        name: "Eye Bunker code",
        about: "Each control panel has a symbol on the floor next to it. Use the panels in this order to open the big vault door.",
        view: [-12, -33, 18, 8],
        shift: 0,
        tiers: ["tier_eye_02"],
    },
    {
        part: "bunker_chrys_sublevel_01",
        name: "Chrysanthemum Bunker code",
        about: "The four wall switches are marked with the Japanese numbers 1 to 4. Press them in counting order to open the red door.",
        notes: [
            "The vault door in the next room has no code. Just open it.",
            "In some modes this bunker is a different version where the switches do nothing and the red door is not locked. The code is only for the modes listed here.",
        ],
        labels: { ichi: "一 (1, ichi)", ni: "二 (2, ni)", san: "三 (3, san)", shi: "四 (4, shi)" },
        view: [-2, -21, 30, -2],
        shift: 1.5,
        tiers: ["tier_chrys_01", "tier_chrys_02", "tier_chrys_03"],
    },
    {
        part: "saloon_01",
        name: "Saloon bottles",
        about: "Seven colored bottles are spread around the saloon. Use them in rainbow order to open the secret door behind the bar, which leads to the cellar.",
        notes: ["The orange one is outside, on the porch."],
        view: [-25, -21, 21, 21],
        shift: 1.7,
        tiers: ["tier_saloon"],
    },
    {
        part: "club_01",
        name: "Club switches",
        about: "Four switches are on the wall of the back room, each with a Russian letter. Press them so that they spell КРУГ, which means circle. This opens the secret door behind the bookshelf.",
        labels: { 1: "К", 2: "Р", 3: "У", 4: "Г" },
        view: [-10, 5, 19, 35],
        shift: 1.5,
        tiers: ["tier_club_melee"],
        inside: ["deposit_box_01"],
    },
    {
        part: "bathhouse_01",
        name: "Club vault switch",
        about: "There is no code here, only a small hidden switch in the basement. It is on the wall by the pool, to the right of the vault door.",
        labels: { 1: "Hidden switch" },
        view: [-16, 15, 20, 57],
        shift: 1.8,
        tiers: [],
        inside: ["bathhouse_sideroom_02"],
    },
];

/** The building page that a part belongs to. */
function pageOf(part: string, buildings: BuildingEntry[], aliases: Record<string, string>) {
    const entry = buildings.find((b) => b.id === (aliases[part] ?? part));
    if (!entry) throw new Error(`No page for the puzzle in ${part}`);
    return entry;
}

/** Every structure and building that can have `part` in it. */
function holders(part: string): Set<string> {
    const found = new Set([part]);
    for (const id of found) {
        for (const [parent, def] of Object.entries(MapObjectDefs)) {
            const children = [...(def.layers ?? []), ...(def.mapObjects ?? [])];
            if (children.some((c: any) => options(c.type).includes(id))) found.add(parent);
        }
    }
    return found;
}

export async function extractPuzzles({ entries, aliases }: { entries: BuildingEntry[]; aliases: Record<string, string> }): Promise<Puzzle[]> {
    return Promise.all(
        PUZZLES.map(async ({ part, view, shift, labels = {}, ...text }): Promise<Puzzle> => {
            const def = MapObjectDefs[part];
            const { puzzle } = def;
            const building = pageOf(part, entries, aliases);
            const inside = holders(part);
            const modes = building.variants.filter((v) => inside.has(v.id)).flatMap((v) => v.modes);
            const pieces = new Map<string, any>(def.mapObjects.filter((o: any) => o.puzzlePiece).map((o: any) => [o.puzzlePiece, o]));

            const scene: Scene = { sprites: [], patches: [] };
            const map = modes.includes("br_main") ? "br_main" : modes[0];
            place(scene, part, { x: 0, y: 0 }, 0, 0, 1, replacementsOf(map), true);
            const [x0, y0, x1, y1] = view;
            const box = { x0: x0 * PPU, y0: -y1 * PPU, x1: x1 * PPU, y1: -y0 * PPU };
            const { colors } = MapDefs[map].biome;
            const under = !/^(saloon|club)_/.test(part);
            const image = await render(
                scene.sprites.filter((s) => !s.ceiling), scene.patches, box,
                under ? colors.underground : colors.grass, `img/puzzles/${part}.webp`,
            );
            // `render` leaves one unit free around the box.
            const percent = (value: number, from: number, to: number) => Number((((value - from + 1) / (to - from + 2)) * 100).toFixed(2));
            const code = (order: string[], codeModes: string[]): PuzzleCode => ({
                steps: order.map((piece) => labels[piece] ?? piece[0].toUpperCase() + piece.slice(1)),
                spots: order.map((piece) => {
                    const at = pieces.get(piece);
                    if (!at) throw new Error(`${part} has no ${piece}`);
                    const by = rotate({ x: 0, y: shift }, at.ori);
                    return [percent(at.pos.x + by.x, x0, x1), percent(-at.pos.y - by.y, -y1, -y0)];
                }),
                modes: codeModes,
            });
            // Mirrors `puzzlePieceToggled` in the server's building.ts.
            const woods = puzzleCodes[`${puzzle.name}_woods`];
            const isWoods = (mode: string) => !!woods && !!MapDefs[mode].gameMode.woodsMode;
            const codes = [
                code(puzzleCodes[puzzle.name], modes.filter((m) => !isWoods(m))),
                ...(woods ? [code(woods, modes.filter(isWoods))] : []),
            ].filter((c) => c.modes.length);
            return {
                id: part,
                building: building.id,
                image,
                codes,
                opensAfter: puzzle.completeUseDelay,
                timeLimit: puzzle.pieceResetDelay,
                ...text,
                notes: text.notes ?? [],
                inside: text.inside ?? [],
            };
        }),
    );
}
