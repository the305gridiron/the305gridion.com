// The mock draft simulator's rules. No React in here, so they can be tested alone.
//
// A draft in progress is a list of player keys, one for each pick made, plus any
// trades (trades.js). Trades change who holds each slot, so what depends on that
// takes the slots as they are now.
import {
    DRAFT_ORDER,
    OUTSIDE_RANKS,
    TEAM_NEEDS,
    TEAM_NAMES,
    UNRANKED_PROSPECTS,
} from "./draft2027.js";

export const US = "MIA";

// Every pick in order: who makes it, and who it came from. `origin` had it first.
export const SLOTS = DRAFT_ORDER.flatMap((line, index) =>
    line.split(" ").map((pick, position) => {
        const [team, from = ""] = pick.split("<");
        return { team, from, origin: from || team, round: index + 1, roundPick: position + 1 };
    }),
).map((slot, index) => ({ ...slot, overall: index + 1 }));

export const ourSlots = (slots) => slots.filter((slot) => slot.team === US);

export const fromTeam = (slot) => (slot.from ? `, from the ${TEAM_NAMES[slot.from]}` : "");

// Outside boards stop around here, so anyone they leave out starts after it.
const OUTSIDE_LIMIT = 300;

const plainName = (name) =>
    name
        .replace(/\s(Jr\.?|Sr\.?|II|III|IV|V)$/, "")
        .toLowerCase()
        .replace(/[^a-z]/g, "");

const keyFor = (name, school) => `${plainName(name)}@${plainName(school)}`;

// Our board first, in our order, then everyone we haven't ranked (NR).
export function buildPlayers(board) {
    const ranked = board.map((prospect) => {
        const rank = Number(prospect.draft_rank);
        return {
            key: keyFor(prospect.name, prospect.college ?? ""),
            rank,
            outsideRank: OUTSIDE_RANKS[plainName(prospect.name)] ?? Math.max(rank, OUTSIDE_LIMIT),
            name: prospect.name,
            position: prospect.position ?? "",
            school: prospect.college ?? "",
            height: prospect.height ?? "",
            weight: String(prospect.weight ?? ""),
            range: prospect.draft_range ?? "",
            comparison: prospect.nfl_comparison ?? "",
            profile: prospect.profile ?? "",
        };
    });
    const isOnBoard = ([name, position, school]) =>
        ranked.some(
            (player) =>
                plainName(player.name) === plainName(name) &&
                (player.school === school || player.position === position),
        );
    const unranked = UNRANKED_PROSPECTS.filter((prospect) => !isOnBoard(prospect)).map(
        ([name, position, school, height, weight, outsideRank]) => ({
            key: keyFor(name, school),
            rank: null,
            outsideRank,
            name,
            position,
            school,
            height,
            weight,
            range: "",
            comparison: "",
            profile: "",
        }),
    );
    return [...ranked, ...unranked];
}

// The order the other teams see the players in: the average of our rank and the
// outside one, so they don't all draft off our board. We have no rank for NR
// players, so those are placed by the outside boards alone.
export function rankForOthers(players) {
    const place = ({ rank, outsideRank }) =>
        rank === null ? outsideRank : (rank + outsideRank) / 2;
    return players.toSorted((a, b) => place(a) - place(b));
}

const NEED_WEIGHTS = [3, 2.4, 2, 1.7, 1.5];
const SMALL_NEED = 1.3;
const NO_NEED = 0.7;

function needWeight(position, team, drafted) {
    const needIndex = TEAM_NEEDS[team].indexOf(position);
    let weight = needIndex < 0 ? NO_NEED : (NEED_WEIGHTS[needIndex] ?? SMALL_NEED);
    if (needIndex < 0 && position === "QB") weight *= 0.05;
    if (position === "K" || position === "P") weight = 0.1;
    if (drafted.includes(position)) weight *= position === "QB" ? 0 : 0.35;
    return weight;
}

// One pick for another team: the best players left, pulled toward what the team
// needs, with luck that grows as the draft goes on.
export function pickForTeam(picks, othersBoard, slots, random = Math.random) {
    const slot = slots[picks.length];
    const taken = new Set(picks);
    const byKey = new Map(othersBoard.map((player) => [player.key, player]));
    const drafted = picks
        .filter((_key, index) => slots[index].team === slot.team)
        .map((key) => byKey.get(key).position);
    const choices = othersBoard.filter((player) => !taken.has(player.key)).slice(0, 30);
    const spread = 1.6 + slot.overall * 0.045;
    const weights = choices.map(
        (player, index) =>
            Math.exp(-index / spread) * needWeight(player.position, slot.team, drafted),
    );

    let target = random() * weights.reduce((sum, weight) => sum + weight, 0);
    const chosen = weights.findIndex((weight) => (target -= weight) < 0);
    return choices[Math.max(chosen, 0)].key;
}

export const isOurTurn = (picks, slots) => slots[picks.length]?.team === US;
export const isOver = (picks) => picks.length >= SLOTS.length;

// Runs the other teams until we're up again, or to the end.
export function skipToUs(picks, othersBoard, slots, random) {
    const next = [...picks];
    while (!isOver(next) && !isOurTurn(next, slots)) {
        next.push(pickForTeam(next, othersBoard, slots, random));
    }
    return next;
}

// How many spots before (+) or after (-) our rank someone went. Null for NR.
export const spotsEarly = (player, overall) =>
    player.rank === null ? null : player.rank - overall;

const GRADES = ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "F"];
const AT_OUR_RANK = GRADES.indexOf("B+");

// A letter for one pick, from how far it was from our rank, or from the outside
// boards' rank for NR players. Ten spots is a lot at No. 5 and nothing at No. 160,
// so a step grows with the pick: 2 spots at No. 1, 10 at No. 97, 19 at No. 217.
// Right at our rank is a B+. Each step early costs one grade. Falling half a step
// past our rank earns an A-, one and a half an A, and three an A+.
// The best player left on our board is never worse than an A, as nobody can fall
// to No. 1.
export function gradePick(picks, overall, players) {
    const key = picks[overall - 1];
    const player = players.find((each) => each.key === key);
    const taken = new Set(picks.slice(0, overall - 1));
    const best = players.find(({ key: each, rank }) => rank !== null && !taken.has(each));

    const stepsLate = (overall - (player.rank ?? player.outsideRank)) / (2 + overall * 0.08);
    let grade;
    if (stepsLate >= 3) grade = 0;
    else if (stepsLate >= 1.5) grade = 1;
    else if (stepsLate >= 0.5) grade = 2;
    else grade = Math.min(AT_OUR_RANK + Math.max(0, Math.round(-stepsLate)), GRADES.length - 1);
    if (key === best?.key) grade = Math.min(grade, GRADES.indexOf("A"));
    return GRADES[grade];
}

// The whole draft's letter: our picks' average, where a first-rounder counts seven
// times as much as a seventh-rounder.
export function gradeDraft(picks, players, slots) {
    let total = 0;
    let weights = 0;
    for (const { overall, round } of ourSlots(slots)) {
        const weight = 8 - round;
        total += weight * GRADES.indexOf(gradePick(picks, overall, players));
        weights += weight;
    }
    return GRADES[Math.round(total / weights)];
}

// With a real minus sign, for showing.
export const gradeText = (grade) => grade.replace("-", "\u2212");

// Our picks as an unpublished mock draft. `held` is the list of picks Miami
// holds on the Draft results screen, so each player lands on the matching one. The
// ones traded away are left out.
export function toMock({ picks, slots, players, held, version, date }) {
    const byKey = new Map(players.map((player) => [player.key, player]));
    const open = held.map((pick) => ({
        ...pick,
        player: null,
        analysis: "",
        draft_grade: "",
        draft_fit: "",
    }));
    for (const slot of ourSlots(slots)) {
        const from = TEAM_NAMES[slot.from] ?? "";
        const { name, position, school, height, weight } = byKey.get(picks[slot.overall - 1]);
        const filled = {
            round_pick: slot.roundPick,
            overall_pick: slot.overall,
            player: { name, position, school, height, weight, image: "" },
        };
        const match = open.find(
            (pick) => pick.round === slot.round && (pick.from ?? "") === from && !pick.player,
        );
        if (match) Object.assign(match, filled);
        else {
            open.push({
                id: `sim-${slot.overall}`,
                round: slot.round,
                from,
                analysis: "",
                draft_grade: "",
                draft_fit: "",
                ...filled,
            });
        }
    }
    const hasTraded = slots !== SLOTS;
    const kept = hasTraded ? open.filter(({ player }) => player) : open;
    return { version, date, published: false, savedAt: null, picks: kept };
}
