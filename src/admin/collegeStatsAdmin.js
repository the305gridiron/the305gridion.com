import { adminPost } from "./adminPost";

export const loadCollegeStats = () => adminPost("college-stats", { action: "load" });

// Reads every season again, the current one first because it finds the players.
export async function refreshCollegeStats(seasons, players, onSeason) {
    const lookups = players.map(({ key, name, position, school }) => ({ key, name, position, school }));
    for (const year of seasons) {
        onSeason(year);
        await adminPost("college-stats", {
            action: "refresh",
            year,
            players: year === seasons[0] ? lookups : undefined,
        });
    }
    return loadCollegeStats();
}
