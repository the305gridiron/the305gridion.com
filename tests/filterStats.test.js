import assert from "node:assert/strict";
import { test } from "node:test";
import {
    getAverageGrade,
    getDeepestPosition,
    getPointDifferential,
    getSeasonRecord,
    getStreak,
    getTopPick,
} from "../src/utils/filterStats.js";

const game = (result, extra = {}) => ({
    season_type: "REGULAR",
    is_bye_week: false,
    result,
    ...extra,
});

test("a season record skips preseason and byes", () => {
    const record = getSeasonRecord([
        game("LOSS", { season_type: "PRE" }),
        game("", { is_bye_week: true }),
        game("WIN"),
        game("LOSS"),
        game("TIE"),
        game(""),
        game(null),
    ]);
    assert.deepEqual(record, { games: 5, wins: 1, losses: 1, ties: 1, left: 2 });
});

test("grades average to the closest letter", () => {
    // The 2026 class: 36 points over 13 picks is 2.77, closest to a B- (2.67).
    const class2026 = ["B", "B", "A", "C", "C", "A", "B", "A", "B", "C", "D", "B", "C"];
    assert.equal(getAverageGrade(class2026), "B-");
    assert.equal(getAverageGrade(["A+", "A-"]), "A");
    assert.equal(getAverageGrade(["A", null, "", "TBD"]), "A");
});

test("no grades means no average", () => {
    assert.equal(getAverageGrade([]), null);
    assert.equal(getAverageGrade([null, ""]), null);
});

test("point differential trusts the result over the order of the scores", () => {
    const scored = (result, dolphins_score, opponents_score) =>
        game(result, { dolphins_score, opponents_score });
    assert.equal(getPointDifferential([scored("WIN", 28, 25), scored("LOSS", 24, 19)]), "\u22122");
    assert.equal(getPointDifferential([scored("WIN", 28, 25), scored("", 0, 0)]), "+3");
    assert.equal(getPointDifferential([scored("TIE", 20, 20)]), "0");
});

test("a streak runs back from the latest game played", () => {
    const games = [
        game("WIN", { week: 1 }),
        game("LOSS", { week: 4 }),
        game("LOSS", { week: 2 }),
        game("", { week: 3, is_bye_week: true }),
        game("", { week: 5 }),
    ];
    assert.equal(getStreak(games), "L2");
    assert.equal(getStreak([game("WIN", { week: 1 })]), "W1");
    assert.equal(getStreak([game("")]), null);
});

test("fit breaks a tie for the top pick", () => {
    const picks = [
        { draft_grade: "B", draft_fit: 99, overall_pick: 1 },
        { draft_grade: "A", draft_fit: 72, overall_pick: 2 },
        { draft_grade: "A", draft_fit: 82, overall_pick: 3 },
        { draft_grade: null, draft_fit: null, overall_pick: 4 },
    ];
    assert.equal(getTopPick(picks).overall_pick, 3);
    assert.equal(getTopPick([]), undefined);
});

test("the deepest position has the most prospects", () => {
    const at = (position) => ({ position });
    assert.deepEqual(getDeepestPosition([at("QB"), at("WR"), at("WR")]), {
        position: "WR",
        count: 2,
    });
});
