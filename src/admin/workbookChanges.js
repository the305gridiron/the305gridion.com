const countPlayers = (number) => `${number} player${number === 1 ? "" : "s"}`;

// "3 players changed, 1 player added", or "" when there's nothing to compare.
export function summarizeChanges(changes) {
    if (!changes) return "";
    const { added, removed, changed, pastPlayers } = changes;
    return [
        added.length && `${countPlayers(added.length)} added`,
        removed.length && `${countPlayers(removed.length)} removed`,
        changed.length && `${countPlayers(changed.length)} changed`,
        (pastPlayers.added || pastPlayers.removed) && "past drafts edited",
    ]
        .filter(Boolean)
        .join(", ");
}
