import test from "node:test";
import assert from "node:assert/strict";
import {
    DRAFT_ROOM_YEARS,
    DraftRoomError,
    cleanMock,
    cleanPicks,
    publicView,
    startingPicks,
} from "../netlify/lib/draftRoom.js";
import { DRAFT_YEARS, FIRST_NEW_DRAFT_YEAR } from "../src/constants/years.js";

const player = { name: "Top Passer", position: "QB", school: "State", image: "" };
const mock = (extra) => ({ version: 1, date: "2027-02-10", published: true, picks: [], ...extra });

test("covers every draft year the site sends here", () => {
    assert.deepEqual(DRAFT_ROOM_YEARS, DRAFT_YEARS.filter((y) => y >= FIRST_NEW_DRAFT_YEAR));
});

test("starts 2027 with the eight picks Miami holds", () => {
    assert.deepEqual(
        startingPicks(2027).map((p) => [p.round, p.from]),
        [[1, ""], [2, ""], [3, ""], [4, ""], [5, ""], [5, "Steelers"], [6, ""], [7, "Giants"]],
    );
});

test("puts picks in draft order and turns form text into numbers", () => {
    const picks = cleanPicks([
        { id: "c", round: "5", player: { name: " " } },
        { id: "b", round: "5", round_pick: "21", overall_pick: "158", player },
        { id: "a", round: 1, round_pick: 1 },
    ]);
    assert.deepEqual(picks.map((p) => p.id), ["a", "b", "c"]);
    assert.equal(picks[1].overall_pick, 158);
    assert.equal(picks[1].player.name, "Top Passer");
    assert.equal(picks[2].player, null);
});

test("rejects what the pages couldn't show", () => {
    const rejects = (run, message) =>
        assert.throws(run, (e) => e instanceof DraftRoomError && message.test(e.message));
    rejects(() => cleanPicks([{ id: "a", round: 8 }]), /Round has to be/);
    rejects(() => cleanPicks([{ id: "a", round: "" }]), /needs a round/);
    rejects(() => cleanPicks([{ id: "a", round: 1 }, { id: "a", round: 2 }]), /same ID/);
    rejects(
        () => cleanPicks([{ id: "a", round: 1, player: { ...player, image: "javascript:x" } }]),
        /has to start with https/,
    );
    rejects(() => cleanMock(mock({ date: "" })), /needs a date/);
    rejects(() => cleanMock(mock({ picks: [{ id: "a", round: 1 }] })), /at least one player/);
});

test("visitors only get published mocks, without the empty picks", () => {
    const picks = [{ id: "a", round: 1, player }, { id: "b", round: 2 }];
    const { mocks } = publicView({
        results: { picks: [] },
        mocks: [cleanMock(mock({ picks })), cleanMock(mock({ version: 2, published: false }))],
    });
    assert.deepEqual(mocks.map((m) => [m.version, m.picks.length]), [[1, 1]]);
});
