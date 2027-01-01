// Numbers shown in the filter bar.

const isCounted = (game) =>
    game.season_type === "REGULAR" && !game.is_bye_week;
const playedGames = (games) =>
    games.filter((game) => isCounted(game) && game.result);

// A season's record. Like the NFL's own, it leaves out preseason and byes.
export function getSeasonRecord(games) {
    const counted = games.filter(isCounted);
    const countOf = (result) =>
        counted.filter((game) => game.result === result).length;

    const wins = countOf("WIN");
    const losses = countOf("LOSS");
    const ties = countOf("TIE");
    const total = counted.length;

    return { games: total, wins, losses, ties, left: total - wins - losses - ties };
}

// Regular-season points for minus against, such as "+12". The sign comes from
// the result, so a game with its two scores entered backwards still counts right.
export function getPointDifferential(games) {
    const total = playedGames(games).reduce((sum, game) => {
        const margin = Math.abs(game.dolphins_score - game.opponents_score);
        return sum + (game.result === "WIN" ? margin : -margin);
    }, 0);
    if (total === 0) return "0";
    return total > 0 ? `+${total}` : `\u2212${-total}`;
}

// The run of equal results up to the latest game, such as "W3".
export function getStreak(games) {
    const results = playedGames(games)
        .sort((a, b) => b.week - a.week)
        .map((game) => game.result);
    if (results.length === 0) return null;

    const end = results.findIndex((result) => result !== results[0]);
    return `${results[0][0]}${end === -1 ? results.length : end}`;
}

// On the usual 4-point scale, where a plus or minus is worth a third.
const GRADE_POINTS = { A: 4, B: 3, C: 2, D: 1, F: 0 };
const GRADES = [
    "F", "D-", "D", "D+", "C-", "C", "C+", "B-", "B", "B+", "A-", "A", "A+",
];

const toPoints = (grade) => {
    const [, letter, sign] =
        /^([ABCDF])([+-]?)$/.exec(grade?.trim().toUpperCase() ?? "") ?? [];
    if (!letter) return null;
    return GRADE_POINTS[letter] + ({ "+": 1, "-": -1 }[sign] ?? 0) / 3;
};

// The letter grade closest to the average, or null when nothing is graded.
export function getAverageGrade(grades) {
    const points = grades.map(toPoints).filter((value) => value !== null);
    if (points.length === 0) return null;

    const average = points.reduce((sum, value) => sum + value, 0) / points.length;
    return GRADES.reduce((best, grade) =>
        Math.abs(toPoints(grade) - average) < Math.abs(toPoints(best) - average)
            ? grade
            : best,
    );
}

// The pick with the best grade. Our fit score breaks ties, then draft order.
export function getTopPick(picks) {
    return picks
        .filter((pick) => toPoints(pick.draft_grade) !== null)
        .sort(
            (a, b) =>
                toPoints(b.draft_grade) - toPoints(a.draft_grade) ||
                (b.draft_fit ?? 0) - (a.draft_fit ?? 0) ||
                a.overall_pick - b.overall_pick,
        )[0];
}

// The position with the most prospects. The board's order breaks ties.
export function getDeepestPosition(prospects) {
    const counts = new Map();
    prospects.forEach(({ position }) =>
        counts.set(position, (counts.get(position) ?? 0) + 1),
    );
    return [...counts]
        .map(([position, count]) => ({ position, count }))
        .sort((a, b) => b.count - a.count)[0];
}
