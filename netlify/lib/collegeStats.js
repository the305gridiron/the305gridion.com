// Matches the draft's players to CollegeFootballData's, then picks out their seasons.
//
// A player is matched once, on their current school's roster. Earlier seasons go
// by CollegeFootballData's own player number, which stays with them through
// transfers, so two players with the same name don't get mixed up.

export class CollegeStatsError extends Error {}

export const DRAFT_YEAR = 2027;
export const CURRENT_SEASON = DRAFT_YEAR - 1;
// Seven seasons back covers a redshirt, an injury and the extra covid year.
export const SEASONS = Array.from({ length: 7 }, (_, index) => CURRENT_SEASON - index);

const MAX_PLAYERS = 1000;

const letters = (text) =>
    String(text ?? "")
        .normalize("NFD")
        .toLowerCase()
        .replace(/[^a-z]/g, "");
const withoutSuffix = (name) => String(name ?? "").trim().replace(/[\s,]+(Jr\.?|Sr\.?|II|III|IV|V)$/i, "");
const splitName = (name) => {
    const [first, ...rest] = withoutSuffix(name).split(/\s+/);
    return { first: letters(first), last: letters(rest.join("")) };
};

const SCHOOL_NAMES = { miamifl: "miami" };
const plainSchool = (school) => SCHOOL_NAMES[letters(school)] ?? letters(school);

// Our positions and theirs, grouped loosely: a tackle may be listed as OL, an
// edge rusher as LB.
const GROUPS = {
    QB: ["QB"],
    RB: ["RB", "HB", "TB", "FB"],
    WR: ["WR"],
    TE: ["TE"],
    OL: ["OL", "OT", "IOL", "G", "OG", "C", "T"],
    FRONT: ["DL", "DT", "DE", "NT", "EDGE", "LB", "ILB", "OLB"],
    BACK: ["DB", "CB", "S", "FS", "SS"],
    KICK: ["K", "PK", "P"],
};
const groupOf = (position) =>
    Object.keys(GROUPS).find((group) => GROUPS[group].includes(String(position ?? "").toUpperCase()));
const samePosition = (a, b) => groupOf(a) !== undefined && groupOf(a) === groupOf(b);

export function cleanPlayers(players) {
    if (!Array.isArray(players) || players.length === 0 || players.length > MAX_PLAYERS) {
        throw new CollegeStatsError("There are no players to look up.");
    }
    return players.map(({ key, name, position, school }) => ({
        key: String(key ?? ""),
        name: String(name ?? ""),
        position: String(position ?? ""),
        school: String(school ?? ""),
    }));
}

// The one teammate who has to be this player, or null when that isn't certain.
function findOnRoster({ name, position, school }, roster) {
    const ours = splitName(name);
    const sameLast = (roster.get(plainSchool(school)) ?? []).filter((player) => player.last === ours.last);
    const sameName = sameLast.filter((player) => player.first === ours.first);
    if (sameName.length === 1) return sameName[0].id;
    if (sameName.length > 1) {
        const right = sameName.filter((player) => samePosition(player.position, position));
        return right.length === 1 ? right[0].id : null;
    }
    // Cam for Cameron, as long as the position agrees and nobody else fits.
    const short = sameLast.filter(
        (player) =>
            Math.min(player.first.length, ours.first.length) > 1 &&
            (player.first.startsWith(ours.first) || ours.first.startsWith(player.first)) &&
            samePosition(player.position, position),
    );
    return short.length === 1 ? short[0].id : null;
}

// { our player's key: CollegeFootballData's number } for everyone who's certain.
export function matchPlayers(players, rosterRows) {
    const roster = new Map();
    const seen = new Set();
    for (const row of rosterRows) {
        const id = String(row.id);
        const team = plainSchool(row.team);
        if (seen.has(`${id}@${team}`)) continue;
        seen.add(`${id}@${team}`);
        const { first, last } = splitName(`${letters(row.firstName)} ${withoutSuffix(row.lastName)}`);
        if (!roster.has(team)) roster.set(team, []);
        roster.get(team).push({ id, first, last, position: row.position });
    }

    const found = players
        .map((player) => [player.key, findOnRoster(player, roster)])
        .filter(([, id]) => id !== null);
    // Two of ours can't be the same person, so neither is certain.
    const uses = Map.groupBy(found, ([, id]) => id);
    return Object.fromEntries(found.filter(([, id]) => uses.get(id).length === 1));
}

// Averages are worked out from the totals on the page instead.
const AVERAGES = new Set(["pct", "ypa", "ypc", "ypr", "ypp", "avg"]);
const LONGEST = "long";

// { number: [{ school, stats }] } for one season. Stats are null when a player was
// on the roster but has none recorded.
export function pickSeason(ids, rosterRows, statRows) {
    const wanted = new Set(Object.values(ids));
    const season = {};
    for (const row of statRows) {
        const id = String(row.playerId);
        const type = String(row.statType).toLowerCase().replace(/[^a-z0-9]/g, "");
        const value = Number(row.stat);
        if (!wanted.has(id) || AVERAGES.has(type) || !Number.isFinite(value)) continue;
        season[id] ??= [];
        let entry = season[id].find(({ school }) => school === row.team);
        if (!entry) season[id].push((entry = { school: row.team, stats: {} }));
        const name = `${row.category}.${type}`;
        const before = entry.stats[name];
        // The bowl games can come as rows of their own.
        entry.stats[name] =
            before === undefined ? value : type === LONGEST ? Math.max(before, value) : before + value;
    }
    for (const row of rosterRows) {
        const id = String(row.id);
        if (wanted.has(id)) season[id] ??= [{ school: row.team, stats: null }];
    }
    return season;
}

// { our player's key: [{ year, school, stats }] }, first season first.
export function joinSeasons(ids, seasons) {
    const years = [...seasons].sort((a, b) => a.year - b.year);
    return Object.fromEntries(
        Object.entries(ids).map(([key, id]) => [
            key,
            years.flatMap(({ year, players }) => (players[id] ?? []).map((entry) => ({ year, ...entry }))),
        ]),
    );
}

// What the simulator's tables use (src/simulator/statColumns.js). Visitors get
// these and nothing else.
export const SHOWN_STATS = new Set([
    "passing.completions", "passing.att", "passing.yds", "passing.td", "passing.int",
    "rushing.car", "rushing.yds", "rushing.td",
    "receiving.rec", "receiving.yds", "receiving.td",
    "defensive.tot", "defensive.tfl", "defensive.sacks", "defensive.pd", "interceptions.int",
    "kicking.fgm", "kicking.fga", "kicking.xpm", "kicking.xpa", "kicking.pts",
    "punting.no", "punting.yds",
]);

export const onlyShown = (players) =>
    Object.fromEntries(
        Object.entries(players).map(([key, seasons]) => [
            key,
            seasons.map((season) => ({
                ...season,
                stats:
                    season.stats &&
                    Object.fromEntries(Object.entries(season.stats).filter(([name]) => SHOWN_STATS.has(name))),
            })),
        ]),
    );
