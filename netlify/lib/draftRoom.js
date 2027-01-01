// Mock drafts and draft results from 2027 on. Older ones are still in Xano.
import { byDraftOrder } from "../../src/utils/draftOrder.js";

export class DraftRoomError extends Error {}

const own = (round) => ({ id: `r${round}`, round });

// What Miami holds in each draft, until someone saves changes in the admin.
// 2027 was checked on 2026-12-31: Miami's own seventh went to Pittsburgh in the
// Jalen Ramsey trade. Pick numbers aren't official until the order is set.
const STARTING_PICKS = {
    2027: [
        own(1),
        own(2),
        own(3),
        own(4),
        own(5),
        { id: "r5-pit", round: 5, from: "Steelers" },
        own(6),
        { id: "r7-nyg", round: 7, from: "Giants" },
    ],
};
export const DRAFT_ROOM_YEARS = Object.keys(STARTING_PICKS).map(Number);

const text = (value, max = 200) => String(value ?? "").trim().slice(0, max);

const wholeNumber = (value, max, label) => {
    if (value === "" || value === null || value === undefined) return null;
    const number = Number(value);
    if (!Number.isInteger(number) || number < 1 || number > max) {
        throw new DraftRoomError(`${label} has to be a whole number from 1 to ${max}.`);
    }
    return number;
};

function cleanImage(value) {
    const url = text(value, 500);
    if (url && !url.startsWith("https://")) {
        throw new DraftRoomError("A photo link has to start with https://.");
    }
    return url;
}

// Keeps only the fields the pages use, in draft order.
export function cleanPicks(picks) {
    if (!Array.isArray(picks) || picks.length > 30) {
        throw new DraftRoomError("Those picks couldn't be read.");
    }
    const ids = new Set();
    return picks
        .map((pick) => {
            const id = text(pick?.id, 40);
            if (!/^[\w-]+$/.test(id) || ids.has(id)) {
                throw new DraftRoomError("Two picks have the same ID. Reload the page and try again.");
            }
            ids.add(id);
            const round = wholeNumber(pick.round, 7, "Round");
            if (!round) throw new DraftRoomError("Every pick needs a round.");
            const name = text(pick.player?.name);
            return {
                id,
                round,
                round_pick: wholeNumber(pick.round_pick, 50, "Pick in round"),
                overall_pick: wholeNumber(pick.overall_pick, 300, "Overall pick"),
                from: text(pick.from, 60),
                draft_grade: text(pick.draft_grade, 3),
                draft_fit: text(pick.draft_fit, 10),
                analysis: text(pick.analysis, 5000),
                player: name
                    ? {
                          name,
                          position: text(pick.player.position, 10),
                          school: text(pick.player.school, 60),
                          height: text(pick.player.height, 10),
                          weight: text(pick.player.weight, 10),
                          image: cleanImage(pick.player.image),
                      }
                    : null,
            };
        })
        .sort(byDraftOrder);
}

export function cleanMock(mock) {
    const version = wholeNumber(mock?.version, 99, "Version");
    const date = text(mock?.date, 10);
    if (!version) throw new DraftRoomError("The mock needs a version number.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new DraftRoomError("The mock needs a date.");
    const picks = cleanPicks(mock.picks);
    const published = mock.published === true;
    if (published && !picks.some((pick) => pick.player)) {
        throw new DraftRoomError("Add at least one player before publishing the mock.");
    }
    return { version, date, published, picks };
}

export const startingPicks = (year) => cleanPicks(STARTING_PICKS[year]);

// What visitors get: every slot in the results, but only finished, published mocks.
export const publicView = ({ results, mocks }) => ({
    results,
    mocks: mocks
        .filter((mock) => mock.published)
        .map((mock) => ({ ...mock, picks: mock.picks.filter((pick) => pick.player) })),
});
