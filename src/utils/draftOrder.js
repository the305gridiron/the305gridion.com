// Sorts picks by round, then by number. Picks without a number yet go last in
// their round, in the order they came.
export const byDraftOrder = (a, b) =>
    a.round - b.round ||
    (a.round_pick ?? 99) - (b.round_pick ?? 99) ||
    (a.overall_pick ?? 999) - (b.overall_pick ?? 999);
