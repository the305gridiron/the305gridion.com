import assert from "node:assert/strict";
import { test } from "node:test";
import { SHOWN_STATS, joinSeasons, matchPlayers, onlyShown, pickSeason } from "../netlify/lib/collegeStats.js";
import { statColumns } from "../src/simulator/statColumns.js";

const roster = (id, name, team, position) => {
    const [firstName, ...last] = name.split(" ");
    return { id, firstName, lastName: last.join(" "), team, position };
};
const ours = (name, position, school) => ({ key: `${name}@${school}`, name, position, school });
const match = (player, rows) => matchPlayers([player], rows)[player.key];
const stat = (playerId, team, category, statType, value) => ({
    playerId,
    team,
    category,
    statType,
    stat: String(value),
});

test("players match on name and school, whatever the punctuation", () => {
    assert.equal(match(ours("A.J. Holmes Jr.", "DL", "Texas Tech"), [roster(1, "AJ Holmes", "Texas Tech", "DL")]), "1");
    assert.equal(match(ours("Koi Perich", "S", "Miami (FL)"), [roster("2", "Koi Perich", "Miami", "DB")]), "2");
    assert.equal(match(ours("Kyngstonn Viliamu-Asa", "LB", "Notre Dame"), [roster("3", "Kyngstonn Viliamu Asa", "Notre Dame", "LB")]), "3");
    assert.equal(match(ours("José Díaz", "K", "Army"), [roster("4", "Jose Diaz", "Army", "PK")]), "4");
    assert.equal(match(ours("Earl Little", "S", "Ohio State"), [roster("5", "Earl Little Jr.", "Ohio State", "S")]), "5");
});

test("a namesake at another school or position is not our player", () => {
    const player = ours("Chris Cole", "LB", "Georgia");
    assert.equal(match(player, [roster("1", "Chris Cole", "Auburn", "LB")]), undefined);
    assert.equal(match(player, [roster("1", "Chris Cole", "Georgia", "WR"), roster("2", "Chris Cole", "Georgia", "LB")]), "2");
    assert.equal(match(player, [roster("1", "Chris Cole", "Georgia", "DE"), roster("2", "Chris Cole", "Georgia", "LB")]), undefined);
});

test("a short first name needs the same position and no one else who fits", () => {
    const player = ours("Cam Smith", "CB", "Duke");
    assert.equal(match(player, [roster("1", "Cameron Smith", "Duke", "DB")]), "1");
    assert.equal(match(player, [roster("1", "Cameron Smith", "Duke", "QB")]), undefined);
    assert.equal(match(player, [roster("1", "Cameron Smith", "Duke", "DB"), roster("2", "Camden Smith", "Duke", "S")]), undefined);
    assert.equal(match(player, [roster("1", "Carl Smith", "Duke", "DB")]), undefined);
});

test("two of ours on one roster spot leaves both out", () => {
    const players = [ours("Cam Smith", "CB", "Duke"), ours("Cameron Smith", "S", "Duke")];
    assert.deepEqual(matchPlayers(players, [roster("1", "Cameron Smith", "Duke", "DB")]), {});
});

test("a player's seasons follow them through a transfer", () => {
    const ids = { "us@houston": "7" };
    const seasons = [
        { year: 2026, players: pickSeason(ids, [roster("7", "X Y", "Houston", "WR")], [
            stat("7", "Houston", "receiving", "REC", 40),
            stat("7", "Houston", "receiving", "YDS", 600),
            stat("7", "Houston", "receiving", "YPR", 15),
            stat("8", "Houston", "receiving", "REC", 99),
        ]) },
        { year: 2024, players: pickSeason(ids, [roster("7", "X Y", "Tulane", "WR")], []) },
        { year: 2025, players: pickSeason(ids, [], []) },
    ];
    assert.deepEqual(joinSeasons(ids, seasons), {
        "us@houston": [
            { year: 2024, school: "Tulane", stats: null },
            { year: 2026, school: "Houston", stats: { "receiving.rec": 40, "receiving.yds": 600 } },
        ],
    });
});

test("bowl games in rows of their own are added in", () => {
    const season = pickSeason({ a: "7" }, [], [
        stat("7", "Iowa", "rushing", "YDS", 1000),
        stat("7", "Iowa", "rushing", "YDS", -5),
        stat("7", "Iowa", "rushing", "LONG", 60),
        stat("7", "Iowa", "rushing", "LONG", 20),
    ]);
    assert.deepEqual(season["7"][0].stats, { "rushing.yds": 995, "rushing.long": 60 });
});

test("each position shows its own stats, and the line has none", () => {
    const show = (position, stats) => statColumns(position).map(([, , value]) => value(stats));
    assert.deepEqual(
        show("QB", { "passing.completions": 196, "passing.att": 299, "passing.yds": 2534, "passing.td": 18, "passing.int": 7, "rushing.yds": 674 }),
        ["196/299", "2,534", "18", "7", "674", "0"],
    );
    assert.deepEqual(show("WR", { "receiving.rec": 4, "receiving.yds": 50 }), ["4", "50", "12.5", "0"]);
    assert.deepEqual(show("WR", {}), ["0", "0", "0.0", "0"]);
    assert.deepEqual(statColumns("OT"), []);
});

test("visitors get every stat the tables use, and no others", () => {
    const used = new Set();
    const spy = new Proxy({}, { get: (_, name) => (used.add(name), 1) });
    for (const position of ["QB", "RB", "WR", "TE", "EDGE", "DL", "LB", "CB", "S", "K", "P"]) {
        statColumns(position).forEach(([, , value]) => value(spy));
    }
    assert.deepEqual([...used].sort(), [...SHOWN_STATS].sort());

    const season = (stats) => ({ a: [{ year: 2026, school: "Iowa", stats }] });
    assert.deepEqual(onlyShown(season({ "rushing.yds": 5, "rushing.long": 9 })), season({ "rushing.yds": 5 }));
    assert.deepEqual(onlyShown(season(null)), season(null));
});
