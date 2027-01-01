import { fetchSchedule } from "@/api";
import { pushUpdate } from "./xanoWrite";

// Everything about a game that can be edited. Team and venue details come back
// with each game but live in other tables.
const GAME_FIELDS = [
    "year",
    "week",
    "season_type",
    "is_bye_week",
    "game_date",
    "opponent_id",
    "location_id",
    "location_type",
    "result",
    "dolphins_score",
    "opponents_score",
    "preview_video_url",
    "reaction_video_url",
];

const pick = (game, fields) =>
    Object.fromEntries(fields.map((field) => [field, game[field]]));

// Saves straight to the live schedule. It starts from the game as it is right
// now, so an old tab can't put back old values. Returns what the changed fields
// held before, for Undo.
export async function saveGame(id, changes) {
    const current = (await fetchSchedule()).find((game) => game.id === id);
    if (!current) throw new Error("That game isn't on the schedule anymore. Reload the page.");

    await pushUpdate("schedule", id, { ...pick(current, GAME_FIELDS), ...changes });
    return pick(current, Object.keys(changes));
}
