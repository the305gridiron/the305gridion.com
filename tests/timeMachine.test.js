import test from "node:test";
import assert from "node:assert/strict";
import {
    WorkbookError,
    buildTimeMachineData,
    describeChanges,
    hasBoard,
    toBoard,
    withoutBoard,
} from "../netlify/lib/timeMachineWorkbook.js";
import { compare, compareToBoard, neighbors, roundRange } from "../src/pages/TimeMachine/timeMachineModel.js";

const ends = [3, 6, 9, 12, 15, 18, 21];
const tab = (sheet, ...rows) => ({ sheet, data: [[], [], [], [], [], ...rows] });

const boardHeaders = [
    "Height",
    "Weight (lb)",
    "2017-26 Typical Round",
    "NFL Comp (Retired)",
    "NFL Comp (Current)",
    "Scouting Summary (original top 150)",
];

// A made-up miniature of the workbook: two prospects, one year, four past players.
const workbook = () => [
    tab(
        "Draft Day Board",
        [null, "Overall Rank", "Name", "Pos", "Pos Rank", "School", "305 Prospect Grade", "305 True Grade", "Grade Status", ...boardHeaders],
        [null, 1, "Top Passer", "QB", 1, "State", 90, 93, "Estimated", "6'4\"", 223, "Early R1", "Old Pro", "New Pro", "Throws it far."],
        [null, 2, "Low Runner", "RB", 1, null, 50, 49, "Estimated", null, null, "Mid R6", "Old Back", null, null],
    ),
    tab(
        "Benchmark Sample",
        [null, "Year", "Player", "Pos", "305 grade /100", "Actual round", "Actual pick", "Team"],
        [null, 2020, "A", "QB", 95, 1, 1, "Bengals"],
        [null, 2020, "B", "QB", 90, 1, 2, "Dolphins"],
        [null, 2020, "C", "WR", 90, 1, 3, "Jets"],
        [null, 2020, "D", "RB", 60, 2, 4, "Bills"],
    ),
    tab(
        "Coverage",
        [null, "Year", "Actual picks", "Two-source grades", ...ends.map((_, i) => `R${i + 1} last pick`)],
        [null, 2020, 21, 4, ...ends],
    ),
    tab(
        "Annual Detail",
        [null, "Player", "Pos", "2020 Overall", "2020 Position", "2020 Tier"],
        [null, "Top Passer", "QB", 2, 2, "Mid R1"],
        [null, "Low Runner", "RB", 5, 2, "Beyond sample"],
    ),
];

test("reads the workbook and agrees with its own results", () => {
    const { data, checks } = buildTimeMachineData(workbook());
    assert.equal(checks, 2);
    const result = compare(data, data.prospects[0], 2020);
    assert.equal(result.overallRank, 2);
    assert.equal(result.overallTied, true);
    assert.equal(result.positionRank, 2);
    assert.equal(result.round, "Mid R1");
});

test("splits rounds into thirds and stops at the last graded player", () => {
    const coverage = { graded: 10, roundEnds: ends };
    assert.equal(roundRange(1, coverage), "Early R1");
    assert.equal(roundRange(3, coverage), "Late R1");
    assert.equal(roundRange(4, coverage), "Early R2");
    assert.equal(roundRange(11, coverage), "Beyond sample");
});

test("slots the prospect in and keeps tied players together", () => {
    const { data } = buildTimeMachineData(workbook());
    const rows = neighbors(data, data.prospects[0], 2020, { context: 1 });
    assert.deepEqual(rows.map((r) => [r.rank, r.name]), [
        [1, "A"],
        [2, "Top Passer"],
        [2, "B"],
        [2, "C"],
    ]);
});

test("moves everyone below the prospect down a spot", () => {
    const { data } = buildTimeMachineData(workbook());
    const ranks = (grade, options) =>
        neighbors(data, { name: "New", position: "QB", grade }, 2020, options).map((r) => [
            r.rank,
            r.name,
            r.tied,
        ]);
    assert.deepEqual(ranks(99), [
        [1, "New", false],
        [2, "A", false],
        [3, "B", true],
        [3, "C", true],
        [5, "D", false],
    ]);
    assert.deepEqual(ranks(70), [
        [1, "A", false],
        [2, "B", true],
        [2, "C", true],
        [4, "New", false],
        [5, "D", false],
    ]);
    assert.deepEqual(ranks(10).at(-1), [5, "New", false]);
    assert.deepEqual(ranks(99, { samePosition: true }), [
        [1, "New", false],
        [2, "A", false],
        [3, "B", false],
    ]);
});

test("rejects a file with a problem and says where it is", () => {
    const rejects = (edit, message) => {
        const sheets = workbook();
        edit(sheets);
        assert.throws(
            () => buildTimeMachineData(sheets),
            (error) => error instanceof WorkbookError && message.test(error.message),
        );
    };
    rejects((s) => s.shift(), /"Draft Day Board" tab is missing/);
    rejects((s) => { s[0].data[5][6] = "Grade"; }, /no "305 Prospect Grade" column/);
    rejects((s) => { s[0].data[6][6] = null; }, /row 7 \(Top Passer\) has no number for 305 Prospect Grade/);
    rejects((s) => { s[0].data[6][9] = new Date(); }, /row 7 \(Top Passer\) has a date for Height/);
    rejects((s) => { s[0].data[5][14] = "Notes"; }, /no "Scouting Summary" column/);
    rejects((s) => { s[1].data.pop(); }, /says 4 graded players for 2020/);
    rejects((s) => { s[3].data[6][3] = 1; }, /Top Passer in 2020: the file says #1/);
});

test("lists what a refresh would change", () => {
    const { data: live } = buildTimeMachineData(workbook());
    const next = structuredClone(live);
    next.prospects[0].school = "Tech";
    next.prospects[1] = { ...next.prospects[1], id: "new-guy-rb", name: "New Guy" };
    next.benchmark[0].team = "Browns";
    assert.deepEqual(describeChanges(live, next), {
        added: ["New Guy (RB)"],
        removed: ["Low Runner (RB)"],
        changed: [{ player: "Top Passer (QB)", fields: [{ name: "School", from: "State", to: "Tech" }] }],
        pastPlayers: { added: 1, removed: 1 },
    });
});

test("turns the same file into the Big Board", () => {
    const { data } = buildTimeMachineData(workbook());
    assert.equal(hasBoard(data), true);
    const [first, second] = toBoard(data);
    assert.deepEqual(first, {
        id: "top-passer-qb",
        draft_rank: 1,
        position_rank: 1,
        name: "Top Passer",
        position: "QB",
        college: "State",
        height: "6'4\"",
        weight: 223,
        base_grade: "90.0",
        draft_range: "Early R1",
        nfl_comparison: "New Pro / Old Pro",
        profile: "Throws it far.",
    });
    assert.equal(second.nfl_comparison, "Old Back");
    assert.equal(withoutBoard(data).prospects[0].profile, undefined);
    assert.equal(withoutBoard(data).prospects[0].grade, 90);
});

test("the first publish with the board doesn't list every player as changed", () => {
    const { data: next } = buildTimeMachineData(workbook());
    const live = withoutBoard(next);
    assert.equal(hasBoard(live), false);
    assert.deepEqual(describeChanges(live, next).changed, []);

    const rewritten = structuredClone(next);
    rewritten.prospects[0].profile = "Throws it farther.";
    assert.deepEqual(describeChanges(next, rewritten).changed, [
        { player: "Top Passer (QB)", fields: [{ name: "Scouting summary", rewritten: true }] },
    ]);
});

test("compareToBoard says which way a prospect moves", () => {
    assert.equal(compareToBoard(6, 2), "4 spots earlier than their 2027 rank");
    assert.equal(compareToBoard(1, 2), "1 spot later than their 2027 rank");
    assert.equal(compareToBoard(4, 4), "The same spot as their 2027 rank");
});
