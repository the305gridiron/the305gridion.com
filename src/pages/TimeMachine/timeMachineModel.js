// The Draft Time Machine's comparison rules, ported from Josh's workbook.
// Used by the page and by the Netlify function that reads the workbook, so
// the function can check these results against Excel's own.

export const BEYOND_SAMPLE = "Beyond sample";

// Splits each round of that year's real draft into thirds.
export function roundRange(rank, coverage) {
    if (rank > coverage.graded) return BEYOND_SAMPLE;

    let start = 0;
    for (const [index, end] of coverage.roundEnds.entries()) {
        if (rank <= end) {
            const third = (end - start) / 3;
            const part =
                rank <= start + third
                    ? "Early"
                    : rank <= start + 2 * third
                      ? "Mid"
                      : "Late";
            return `${part} R${index + 1}`;
        }
        start = end;
    }
    return "Beyond R7";
}

// Equal grades share a rank.
export function rankIn(grade, pool) {
    return 1 + pool.filter((p) => p.grade > grade).length;
}

export function compare(data, prospect, year) {
    const coverage = data.coverage.find((c) => c.year === year);
    if (!coverage) return null;

    const pool = data.benchmark.filter((p) => p.year === year);
    const samePosition = pool.filter((p) => p.position === prospect.position);
    const { grade } = prospect;
    const overallRank = rankIn(grade, pool);
    const positionRank = rankIn(grade, samePosition);

    return {
        year,
        overallRank,
        overallTied: pool.some((p) => p.grade === grade),
        positionRank,
        positionTied: samePosition.some((p) => p.grade === grade),
        positionGraded: samePosition.length,
        round: roundRange(overallRank, coverage),
        graded: coverage.graded,
        totalPicks: coverage.totalPicks,
    };
}

// Says "earlier" or "later" because a lower number is better, which makes
// plus, minus, up and down easy to misread.
export function compareToBoard(boardRank, draftRank) {
    const spots = Math.abs(boardRank - draftRank);
    if (spots === 0) return "The same spot as their 2027 rank";
    return `${spots} ${spots === 1 ? "spot" : "spots"} ${draftRank < boardRank ? "earlier" : "later"} than their 2027 rank`;
}

// The real players either side of the prospect, with the prospect slotted in.
// Everyone is ranked with the prospect in the class, so the players below them
// move down a spot and only equal grades share a rank.
export function neighbors(data, prospect, year, { samePosition = false, context = 4 } = {}) {
    const pool = data.benchmark
        .filter(
            (p) =>
                p.year === year &&
                (!samePosition || p.position === prospect.position),
        )
        .sort((a, b) => b.grade - a.grade || a.actualPick - b.actualPick);

    const firstAtOrBelow = pool.findIndex((p) => p.grade <= prospect.grade);
    const at = firstAtOrBelow === -1 ? pool.length : firstAtOrBelow;
    const { name, position, grade } = prospect;
    const entrants = [
        ...pool.slice(0, at),
        { name, position, grade, selected: true },
        ...pool.slice(at),
    ];
    const rows = entrants.map((p) => ({
        ...p,
        rank: rankIn(p.grade, entrants),
        tied: entrants.some((other) => other !== p && other.grade === p.grade),
    }));

    let from = Math.max(0, at - context);
    let to = Math.min(rows.length, at + context + 1);
    // Never cut a group of tied players in half.
    while (from > 0 && rows[from - 1].grade === rows[from].grade) from -= 1;
    while (to < rows.length && rows[to - 1].grade === rows[to].grade) to += 1;
    return rows.slice(from, to);
}
