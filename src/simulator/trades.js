// Trades in the draft simulator. No React in here, so they can be tested alone.
//
// A trade is { at, team, give, get, forced }: how many picks had been made, who it's
// with, and the ids of what Miami gave and got. "14" is this year's No. 14, and
// "2028-1-NYJ" is the Jets' own first-rounder in 2028, whoever holds it now.
import { FIRST_NEW_DRAFT_YEAR as YEAR } from "../constants/years.js";
import { TEAM_NAMES, TEAM_NEEDS } from "./draft2027.js";
import { SLOTS, US } from "./engine.js";

// The Jimmy Johnson chart for picks 1 to 151. After that it falls 0.4 a pick.
// https://www.nbcmiami.com/news/sports/nfl/nfl-draft-pick-trade-value-chart-breakdown/
const CHART = [
    3000, 2600, 2200, 1800, 1700, 1600, 1500, 1400, 1350, 1300, 1250, 1200, 1150, 1100, 1050, 1000,
    950, 900, 875, 850, 800, 780, 760, 740, 720, 700, 680, 660, 640, 620, 600, 590,
    580, 560, 550, 540, 530, 520, 510, 500, 490, 480, 470, 460, 450, 440, 430, 420,
    410, 400, 390, 380, 370, 360, 350, 340, 330, 320, 310, 300, 292, 284, 276, 270,
    265, 260, 255, 250, 245, 240, 235, 230, 225, 220, 215, 210, 205, 200, 195, 190,
    185, 180, 175, 170, 165, 160, 155, 150, 145, 140, 136, 132, 128, 124, 120, 116,
    112, 108, 104, 100, 96, 92, 88, 86, 84, 82, 80, 78, 76, 74, 72, 70,
    68, 66, 64, 62, 60, 58, 56, 54, 52, 50, 49, 48, 47, 46, 45, 44,
    43, 42, 41, 40, 39.5, 39, 38.5, 38, 37.5, 37, 36.5, 36, 35.5, 35, 34.5, 34,
    33.5, 33, 32.6, 32.3, 31.8, 31.4, 31,
];
export const pickValue = (overall) => CHART[overall - 1] ?? Math.max(2, 31 - (overall - 151) * 0.4);

// The chart has no later years. The usual view is that each year out costs a round,
// so a 2028 first counts as the middle of this year's second.
const FUTURE = [
    [YEAR + 1, 1],
    [YEAR + 1, 2],
    [YEAR + 1, 3],
    [YEAR + 2, 1],
    [YEAR + 2, 2],
];
const futureValue = (year, round) => pickValue((round + year - YEAR - 1) * 32 + 16);

function asset(id) {
    const [first, round, origin] = id.split("-");
    if (!round) {
        const overall = Number(first);
        return { id, overall, round: SLOTS[overall - 1].round, value: pickValue(overall) };
    }
    const year = Number(first);
    return { id, year, round: Number(round), origin, value: futureValue(year, Number(round)) };
}

export const assetName = (id) => {
    const { overall, year, round } = asset(id);
    return overall ? `No. ${overall}` : `${year} round ${round}`;
};
const names = (ids) => ids.map(assetName).join(", ");
export const tradeText = ({ give, get }) => `${names(give)} for ${names(get)}`;
export const tradeOutcome = ({ forced }) => (forced ? "Forced" : "Accepted");

const NO_TRADES = {
    slots: SLOTS,
    futures: Object.keys(TEAM_NAMES).flatMap((team) =>
        FUTURE.map(([year, round]) => ({ id: `${year}-${round}-${team}`, team })),
    ),
};

// What a team can still trade once `made` picks are in.
export const assetsOf = ({ slots, futures }, team, made) =>
    [
        ...slots.filter((slot) => slot.team === team && slot.overall > made).map(({ overall }) => String(overall)),
        ...futures.filter((future) => future.team === team).map(({ id }) => id),
    ].map(asset);

// Who holds every pick after these trades. Null if one can't have happened, which
// means the saved draft can't be used.
export function applyTrades(trades) {
    let holdings = NO_TRADES;
    let lastAt = 0;
    for (const { at, team, give, get } of trades) {
        const holds = (who, ids) => {
            const owned = new Set(assetsOf(holdings, who, at).map(({ id }) => id));
            return ids.length > 0 && new Set(ids).size === ids.length && ids.every((id) => owned.has(id));
        };
        if (at < lastAt || team === US || !holds(US, give) || !holds(team, get)) return null;
        lastAt = at;
        const owners = new Map([...give.map((id) => [id, team]), ...get.map((id) => [id, US])]);
        const move = (held, id) => (owners.has(id) ? { ...held, team: owners.get(id) } : held);
        holdings = {
            slots: holdings.slots.map((slot) => {
                const next = move(slot, String(slot.overall));
                if (next === slot) return slot;
                return { ...next, from: next.team === slot.origin ? "" : slot.team };
            }),
            futures: holdings.futures.map((future) => move(future, future.id)),
        };
    }
    return holdings;
}

const total = (assets) => assets.reduce((sum, { value }) => sum + value, 0);
const best = (assets) => Math.max(...assets.map(({ value }) => value));

// A team moving up, or swapping evenly, takes as little as 90% of what it gives up.
// A team moving down, which means giving up the best pick in the trade, has to come
// out ahead. Five points past either mark, it's a confident yes.
const LOWEST = 0.9;
const CONFIDENT = 0.05;

// How a trade looks on the chart. `share` is what Miami offers out of what it asks
// for, and `needed` is how many more points the next step up takes.
export function judge(give, get) {
    const gives = total(give);
    const gets = total(get);
    if (!give.length || !get.length) return { gives, gets, likelihood: "" };
    const theyMoveDown = best(get) > best(give);
    const weMoveDown = best(give) > best(get);
    const share = gives / gets;
    const lowest = theyMoveDown ? 1 : LOWEST;
    const isAccepted = theyMoveDown ? share > lowest : share >= lowest;
    const isConfident = share >= lowest + CONFIDENT;
    const pointsTo = (mark) => Math.max(1, Math.floor(mark * gets - gives) + 1);
    return {
        gives,
        gets,
        share,
        theyMoveDown,
        weMoveDown,
        isAccepted,
        likelihood: isConfident ? "High" : isAccepted ? "Fair" : share >= lowest - 0.1 ? "Low" : "Very low",
        needed: isConfident ? 0 : pointsTo(isAccepted ? lowest + CONFIDENT : lowest),
    };
}

const NEED_WORDS = {
    QB: "a quarterback",
    RB: "a running back",
    WR: "a receiver",
    TE: "a tight end",
    OT: "a tackle",
    IOL: "a guard or center",
    EDGE: "an edge rusher",
    DL: "a defensive lineman",
    LB: "a linebacker",
    CB: "a corner",
    S: "a safety",
};
const WINDOW = 24;
const MAX_OFFERS = 3;
const MAX_PICKS = 5;

// A team's next pick, then its biggest ones that fit, until Miami comes out at least
// 3% ahead for moving down. Null if that can't be done without paying past `most`.
function packageFor(pick, [first, ...others], most) {
    const get = [first];
    for (const extra of others.toSorted((a, b) => b.value - a.value)) {
        if (total(get) >= pick.value * 1.03) break;
        if (get.length < MAX_PICKS && total(get) + extra.value <= pick.value * most) get.push(extra);
    }
    return total(get) >= pick.value * 1.03 ? get.map(({ id }) => id) : null;
}

// Up to three teams that would move up for the pick we're on. They pick within the
// next 24, and one of the best players left plays where they need help most. Teams
// after a quarterback call first.
export function offersFor(holdings, picks, othersBoard) {
    const made = picks.length;
    const pick = asset(String(made + 1));
    const taken = new Set(picks);
    const wanted = new Set(
        othersBoard.filter(({ key }) => !taken.has(key)).slice(0, 8).map(({ position }) => position),
    );
    const upcoming = holdings.slots.slice(made + 1, made + 1 + WINDOW).map(({ team }) => team);
    const offers = [];
    for (const team of new Set(upcoming)) {
        const need = TEAM_NEEDS[team].slice(0, 2).find((position) => wanted.has(position));
        if (team === US || !need) continue;
        const assets = assetsOf(holdings, team, made);
        const get = packageFor(pick, assets, 1.06) ?? packageFor(pick, assets, 1.1);
        if (!get) continue;
        offers.push({ team, need, give: [pick.id], get, why: `They need ${NEED_WORDS[need]}` });
    }
    return offers
        .toSorted((a, b) => (b.need === "QB") - (a.need === "QB"))
        .slice(0, MAX_OFFERS);
}

// Back to just before our last pick or trade, whichever came later.
export function undoOurMove({ picks, trades }) {
    const { slots } = applyTrades(trades);
    const lastPick = picks.findLastIndex((_key, index) => slots[index].team === US);
    const lastTrade = trades.at(-1);
    if (lastTrade && lastTrade.at > lastPick) {
        return { picks: picks.slice(0, lastTrade.at), trades: trades.slice(0, -1), undid: "trade" };
    }
    return lastPick < 0
        ? { picks, trades, undid: "" }
        : { picks: picks.slice(0, lastPick), trades, undid: "pick" };
}
