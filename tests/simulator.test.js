import assert from "node:assert/strict";
import test from "node:test";
import { cleanMock, startingPicks } from "../netlify/lib/draftRoom.js";
import { DRAFT_ORDER, TEAM_NAMES, TEAM_NEEDS, UNRANKED_PROSPECTS } from "../src/simulator/draft2027.js";
import {
    SLOTS,
    buildPlayers,
    gradeDraft,
    gradePick,
    isOurTurn,
    isOver,
    ourSlots,
    rankForOthers,
    skipToUs,
    spotsEarly,
    toMock,
} from "../src/simulator/engine.js";

// A stand-in for Josh's board: 203 players at positions every team can use.
const POSITIONS = ["QB", "WR", "EDGE", "CB", "OT", "DL", "S", "LB", "IOL", "RB", "TE"];
const letters = (n) => String.fromCharCode(97 + Math.floor(n / 26)) + String.fromCharCode(97 + (n % 26));
const board = Array.from({ length: 203 }, (_, index) => ({
    draft_rank: index + 1,
    name: `Player ${letters(index)}`,
    position: POSITIONS[index % POSITIONS.length],
    college: "Miami (FL)",
    height: "6'2\"",
    weight: 210,
}));
const players = buildPlayers(board);

// Repeatable luck.
const seeded = (seed) => () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
};

const draftAll = (seed) => {
    const others = rankForOthers(players);
    const random = seeded(seed);
    let picks = [];
    while (!isOver(picks)) {
        if (isOurTurn(picks, SLOTS)) {
            picks = [...picks, players.find((player) => !picks.includes(player.key)).key];
        }
        picks = skipToUs(picks, others, SLOTS, random);
    }
    return picks;
};

test("the order has every team's pick in every round, and our eight", () => {
    for (const line of DRAFT_ORDER) {
        const original = line.split(" ").map((pick) => pick.split("<").at(-1));
        assert.deepEqual(original.toSorted(), Object.keys(TEAM_NAMES).toSorted());
    }
    assert.deepEqual(ourSlots(SLOTS).map((slot) => slot.overall), [1, 33, 65, 97, 129, 148, 161, 217]);
    assert.deepEqual(Object.keys(TEAM_NEEDS).toSorted(), Object.keys(TEAM_NAMES).toSorted());
});

test("a full draft never picks anyone twice", () => {
    const picks = draftAll(42);
    assert.equal(picks.length, 224);
    assert.equal(new Set(picks).size, 224);
});

test("teams that don't need a quarterback leave them alone early", () => {
    let wrong = 0;
    for (let seed = 1; seed <= 10; seed++) {
        draftAll(seed).slice(0, 32).forEach((key, index) => {
            const { team } = SLOTS[index];
            const isQb = players.find((player) => player.key === key).position === "QB";
            if (team !== "MIA" && isQb && !TEAM_NEEDS[team].includes("QB")) wrong++;
        });
    }
    assert.ok(wrong <= 6, `${wrong} in 10 drafts`);
});

test("a prospect Josh ranks is no longer NR", () => {
    const [name, position, college] = UNRANKED_PROSPECTS[0];
    const added = buildPlayers([...board, { draft_rank: 204, name, position, college }]);
    const matches = added.filter((player) => player.name === name);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].rank, 204);
    assert.equal(new Set(added.map((player) => player.key)).size, added.length);
});

test("the other teams blend our ranks with the outside boards", () => {
    const real = buildPlayers([
        { draft_rank: 1, name: "Austin Simmons", position: "QB", college: "Missouri" },
        { draft_rank: 2, name: "Jeremiah Smith", position: "WR", college: "Ohio State" },
    ]);
    assert.equal(rankForOthers(real)[0].name, "Jeremiah Smith");
});

test("a can't-miss talent is the first pick who isn't a quarterback", () => {
    const real = buildPlayers([
        { ...board[0], name: "First Edge", position: "EDGE" },
        { ...board[1], name: "Jeremiah Smith", position: "WR" },
        ...board.slice(2),
    ]);
    const others = rankForOthers(real);
    const positions = new Map(real.map(({ key, position }) => [key, position]));
    const best = real.find(({ position }) => position === "EDGE").key;
    for (let seed = 1; seed <= 50; seed++) {
        const picks = skipToUs([best], others, SLOTS, seeded(seed));
        const first = picks.slice(1).find((key) => positions.get(key) !== "QB");
        assert.match(first, /^jeremiahsmith@/);
    }
});

test("going before our rank is plus, after it is minus", () => {
    assert.equal(spotsEarly({ rank: 40 }, 30), 10);
    assert.equal(spotsEarly({ rank: 40 }, 50), -10);
    assert.equal(spotsEarly({ rank: 40 }, 40), 0);
    assert.equal(spotsEarly({ rank: null }, 40), null);
});

test("a finished draft fills the picks Miami holds and passes the save checks", () => {
    const picks = draftAll(7);
    const mock = toMock({ picks, slots: SLOTS, players, held: startingPicks(2027), version: 1, date: "2027-01-01" });
    const saved = cleanMock(mock);
    assert.equal(saved.published, false);
    assert.equal(saved.picks.length, 8);
    assert.ok(saved.picks.every((pick) => pick.player));
    assert.deepEqual(saved.picks.map((pick) => pick.overall_pick), [1, 33, 65, 97, 129, 148, 161, 217]);
    assert.equal(saved.picks.find((pick) => pick.id === "r5-pit").overall_pick, 148);
    assert.equal(saved.picks[0].player.name, players.find((player) => player.key === picks[0]).name);
});

test("grades follow how far a pick was from our rank", () => {
    // Puts one player at a pick, with the best of our board left when topIsGone is false.
    const grade = (overall, rank, topIsGone = true) => {
        const ours = players.filter((player) => player.rank !== null);
        const target = ours[rank - 1];
        const before = topIsGone ? ours.filter((player) => player !== target) : ours.slice(0, rank - 1);
        const picks = players.filter((player) => player.rank === null).map(({ key }) => key);
        picks.length = overall - 1;
        if (!topIsGone) before.forEach(({ key }, index) => (picks[index] = key));
        picks[overall - 1] = target.key;
        return gradePick(picks, overall, players);
    };
    assert.equal(grade(1, 1, false), "A");
    assert.equal(grade(1, 2), "B+");
    assert.equal(grade(1, 30), "F");
    assert.equal(grade(33, 33), "B+");
    assert.equal(grade(33, 30), "A-");
    assert.equal(grade(33, 25), "A");
    assert.equal(grade(33, 15), "A+");
    assert.equal(grade(33, 43), "B-");
    assert.equal(grade(148, 158), "B");
    // Ten spots early costs more at the top of the draft than late in it.
    assert.equal(grade(5, 15), "C");
});

test("NR players are graded on the outside boards", () => {
    const player = players.find(({ rank, outsideRank }) => rank === null && outsideRank > 150);
    const picks = Array.from({ length: player.outsideRank - 1 }, (_, index) => `gone-${index}`);
    assert.equal(gradePick([...picks, player.key], player.outsideRank, players), "B+");
    assert.equal(gradePick([player.key], 1, players), "F");
});

test("the draft grade averages our picks, early rounds the most", () => {
    const others = rankForOthers(players);
    const run = (choose) => {
        let picks = [];
        while (!isOver(picks)) {
            const left = players.filter(({ key }) => !picks.includes(key));
            const ours = isOurTurn(picks, SLOTS) ? [choose(left, picks.length + 1).key] : [];
            picks = skipToUs([...picks, ...ours], others, SLOTS, seeded(7));
        }
        return gradeDraft(picks, players, SLOTS);
    };
    const best = (left) => left[0];
    const reach = (left) => left.at(-1);
    assert.match(run(best), /^A\+?$/);
    assert.equal(run(reach)[0], "F");
    const badStart = run((left, overall) => (overall === 1 ? reach(left) : best(left)));
    const badEnd = run((left, overall) => (overall === 217 ? reach(left) : best(left)));
    assert.match(badStart, /^B/);
    assert.match(badEnd, /^A/);
});
