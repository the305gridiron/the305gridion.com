import assert from "node:assert/strict";
import test from "node:test";
import { cleanMock, startingPicks } from "../netlify/lib/draftRoom.js";
import { buildPlayers, gradeDraft, ourSlots, pickForTeam, rankForOthers, skipToUs, toMock } from "../src/simulator/engine.js";
import {
    applyTrades,
    assetsOf,
    judge,
    offersFor,
    pickValue,
    tradeText,
    undoOurMove,
} from "../src/simulator/trades.js";

const POSITIONS = ["WR", "EDGE", "CB", "QB", "OT", "DL", "S", "LB", "IOL", "RB", "TE"];
const players = buildPlayers(
    Array.from({ length: 203 }, (_, index) => ({
        draft_rank: index + 1,
        name: `Player ${String.fromCharCode(97 + Math.floor(index / 26), 97 + (index % 26))}`,
        position: POSITIONS[index % POSITIONS.length],
        college: "Miami (FL)",
    })),
);
const others = rankForOthers(players);
const jets = { at: 0, team: "NYJ", give: ["1"], get: ["4", "14", "107"], forced: false };
const ours = (trades) => ourSlots(applyTrades(trades).slots).map(({ overall }) => overall);
const assets = (holdings, team, ids) => assetsOf(holdings, team, 0).filter(({ id }) => ids.includes(id));

test("the chart matches what was published", () => {
    const published = { 1: 3000, 2: 2600, 16: 1000, 32: 590, 33: 580, 64: 270, 100: 100, 128: 44, 148: 32.3, 152: 30.6, 161: 27, 200: 11.4, 224: 2 };
    for (const [overall, value] of Object.entries(published)) {
        assert.ok(Math.abs(pickValue(Number(overall)) - value) < 0.01, overall);
    }
    for (let overall = 2; overall <= 224; overall++) assert.ok(pickValue(overall) < pickValue(overall - 1) + 0.01);
});

test("a trade moves the picks both ways", () => {
    assert.deepEqual(ours([jets]), [4, 14, 33, 65, 97, 107, 129, 148, 161, 217]);
    const { slots } = applyTrades([jets]);
    assert.equal(slots[0].team, "NYJ");
    assert.equal(slots[0].from, "MIA");
    assert.equal(slots[3].from, "NYJ");
    assert.equal(tradeText(jets), "No. 1 for No. 4, No. 14, No. 107");
});

test("a pick that comes home is our own again, and future picks can move on", () => {
    const back = { at: 0, team: "NYJ", give: ["4", "14", "107"], get: ["1", "2028-1-NYJ"] };
    const { slots, futures } = applyTrades([jets, back]);
    assert.equal(slots[0].from, "");
    assert.equal(futures.find(({ id }) => id === "2028-1-NYJ").team, "MIA");
    assert.ok(applyTrades([jets, back, { at: 5, team: "DAL", give: ["2028-1-NYJ"], get: ["18"] }]));
});

test("trades that can't have happened are refused", () => {
    assert.equal(applyTrades([jets, jets]), null);
    assert.equal(applyTrades([{ ...jets, at: 4 }]), null);
    assert.equal(applyTrades([{ ...jets, get: ["5"] }]), null);
    assert.equal(applyTrades([{ ...jets, get: ["4", "4"] }]), null);
    assert.equal(applyTrades([{ ...jets, get: [] }]), null);
});

test("a team moving up takes 90%, with more confidence further from the edge", () => {
    const start = applyTrades([]);
    const rate = (give, team, get) => judge(assets(start, "MIA", give), assets(start, team, get));
    assert.equal(rate(["1"], "NYJ", ["4", "14", "2028-1-NYJ"]).isAccepted, true);
    assert.equal(rate(["1"], "NYJ", ["4", "14", "2028-1-NYJ"]).likelihood, "Fair");
    assert.equal(rate(["1"], "NYJ", ["4", "14", "76"]).likelihood, "High");
    const greedy = rate(["1"], "NYJ", ["4", "14", "45"]);
    assert.equal(greedy.likelihood, "Low");
    assert.ok(Math.abs(greedy.needed - 15) <= 1);
    assert.equal(rate([], "LAC", ["3"]).likelihood, "");
});

test("a team moving down has to come out ahead", () => {
    // Miami holds No. 66 and wants 65 back.
    const swapped = applyTrades([{ at: 0, team: "TEN", give: ["65"], get: ["66"] }]);
    const rate = (give, get) => judge(assets(swapped, "MIA", give), assets(swapped, "TEN", get));
    const even = rate(["66"], ["65"]);
    assert.equal(even.isAccepted, false);
    assert.equal(even.needed, 6);
    assert.equal(rate(["66", "161"], ["65"]).likelihood, "High");
    // The other way round, it's Miami that gets nothing for moving down.
    const start = applyTrades([]);
    const down = judge(assets(start, "MIA", ["65"]), assets(start, "TEN", ["66"]));
    assert.ok(down.isAccepted && down.weMoveDown);
});

test("every offer is fair to both sides and can be made, wherever we pick", () => {
    let count = 0;
    const holdings = applyTrades([]);
    for (const { overall } of ourSlots(holdings.slots)) {
        const picks = others.slice(0, overall - 1).map(({ key }) => key);
        const offers = offersFor(holdings, picks, others);
        assert.ok(offers.length <= 3);
        for (const { team, give, get } of offers) {
            count++;
            const all = (who, ids) => assetsOf(holdings, who, picks.length).filter(({ id }) => ids.includes(id));
            const { share, isAccepted } = judge(all("MIA", give), all(team, get));
            assert.ok(get.length > 1 && isAccepted && share <= 1 / 1.03 + 1e-9, `${team} at ${overall}: ${share}`);
            assert.ok(applyTrades([{ at: picks.length, team, give, get }]));
        }
        if (overall <= 97) assert.ok(offers.length >= 2, `${offers.length} at ${overall}`);
    }
    assert.ok(count > 8);
    assert.deepEqual(offersFor(holdings, [], players).map(({ team }) => team), ["NYJ", "ARI", "TEN"]);
});

test("a team that trades up takes the player its offer named, whatever the luck", () => {
    const holdings = applyTrades([]);
    for (const { overall } of ourSlots(holdings.slots).slice(0, 5)) {
        const picks = others.slice(0, overall - 1).map(({ key }) => key);
        for (const { team, target, give, get } of offersFor(holdings, picks, others)) {
            const { slots } = applyTrades([{ at: picks.length, team, give, get }]);
            for (const luck of [0, 0.5, 0.999]) {
                assert.equal(pickForTeam(picks, others, slots, () => luck), target.key);
            }
        }
    }
});

test("only the pick a team moved up for is spoken for", () => {
    const { slots } = applyTrades([{ at: 0, team: "LAC", give: ["33", "65"], get: ["3"] }]);
    assert.ok(!slots[32].isTradeUp && !slots[64].isTradeUp && !slots[2].isTradeUp);
    assert.ok(applyTrades([jets]).slots[0].isTradeUp);
});

test("undo takes back a trade or a pick, whichever was last", () => {
    const { slots } = applyTrades([jets]);
    const atFour = skipToUs([], others, slots, () => 0.5);
    assert.equal(atFour.length, 3);
    const drafted = [...atFour, others.find(({ key }) => !atFour.includes(key)).key];
    const first = undoOurMove({ picks: drafted, trades: [jets] });
    assert.deepEqual(first, { picks: atFour, trades: [jets], undid: "pick" });
    assert.deepEqual(undoOurMove(first), { picks: [], trades: [], undid: "trade" });
    assert.equal(undoOurMove({ picks: [], trades: [] }).undid, "");
});

test("a draft with a trade is graded and saved on the picks we ended up with", () => {
    const { slots } = applyTrades([jets]);
    const picks = others.slice(0, 224).map(({ key }) => key);
    assert.match(gradeDraft(picks, players, slots), /^[A-F]/);
    const mock = cleanMock(
        toMock({ picks, slots, players, held: startingPicks(2027), version: 1, date: "2027-01-02" }),
    );
    assert.deepEqual(mock.picks.map((pick) => pick.overall_pick), ours([jets]));
    assert.ok(mock.picks.every((pick) => pick.player));
    assert.equal(mock.picks[0].from, "Jets");
});
