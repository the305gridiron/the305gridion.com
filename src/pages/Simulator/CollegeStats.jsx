import { useCollegeStatsQuery, useCollegeStatsRefresh } from "@/hooks/useCollegeStats";
import { statColumns } from "@/simulator/statColumns";
import adminStyles from "../Admin/FrontOffice.module.css";
import styles from "./Simulator.module.css";

const SOURCE = "https://collegefootballdata.com/";

// A player's college seasons, first one first, so a transfer is easy to follow.
export function SeasonTable({ player, isAdmin }) {
    const { data, error } = useCollegeStatsQuery(isAdmin);
    if (!data) return <p className={styles.soft}>{error?.message ?? "Loading college stats…"}</p>;
    if (!data.updatedAt) {
        return (
            <p className={styles.soft}>
                College stats aren't here yet.{isAdmin && " Open Notes at the top to load them."}
            </p>
        );
    }
    const seasons = data.players[player.key] ?? [];
    if (seasons.length === 0) {
        return <p className={styles.soft}>We couldn't match {player.name} to college stats with certainty.</p>;
    }

    const columns = statColumns(player.position);
    return (
        <div className={styles.seasons} tabIndex={0} role='region' aria-label={`${player.name}'s college seasons`}>
            <table>
                <thead>
                    <tr>
                        <th scope='col'>Year</th>
                        <th scope='col'>School</th>
                        {columns.map(([heading, meaning]) => (
                            <th key={heading + meaning} scope='col'>
                                <abbr title={meaning}>{heading}</abbr>
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {seasons.map(({ year, school, stats }, index) => {
                        const isNew = index > 0 && seasons[index - 1].school !== school;
                        return (
                            <tr key={`${year} ${school}`}>
                                <th scope='row'>{year}</th>
                                <td>
                                    {school}
                                    {isNew && <span className={styles.transfer}>Transfer</span>}
                                </td>
                                {stats
                                    ? columns.map(([heading, meaning, value]) => (
                                          <td key={heading + meaning}>{value(stats)}</td>
                                      ))
                                    : columns.length > 0 && (
                                          <td colSpan={columns.length} className={styles.noStats}>
                                              No stats recorded
                                          </td>
                                      )}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
            {columns.length === 0 && (
                <p className={styles.soft}>Our source doesn't keep stats for offensive linemen.</p>
            )}
        </div>
    );
}

// In the notes: how complete the college stats are, and a way to update them.
export function StatsStatus({ players }) {
    const { data, error } = useCollegeStatsQuery(true);
    const { refresh, refreshError, busyYear } = useCollegeStatsRefresh(data?.seasons, players);
    const missing = data?.updatedAt ? players.filter(({ key }) => !data.players[key]?.length) : [];

    return (
        <section className={styles.statsStatus}>
            <h3 className={styles.heading}>College stats</h3>
            {data?.updatedAt ? (
                <p>
                    Found {players.length - missing.length} of {players.length} players, from{" "}
                    <a href={SOURCE}>CollegeFootballData</a>. Last updated{" "}
                    {new Date(data.updatedAt).toLocaleDateString("en-US", { dateStyle: "long" })}.
                    {data.missingSeasons.length > 0 &&
                        ` Not loaded yet: ${[...data.missingSeasons].reverse().join(", ")}.`}
                </p>
            ) : (
                <p>{data ? "Not loaded yet." : (error?.message ?? "Loading…")}</p>
            )}
            {missing.length > 0 && (
                <details>
                    <summary>Players without stats</summary>
                    <p>{missing.map(({ name, school }) => `${name} (${school})`).join(", ")}</p>
                </details>
            )}
            <button
                type='button'
                className={adminStyles.secondaryBtn}
                onClick={refresh}
                disabled={!data || busyYear !== null}
            >
                {busyYear ? `Loading ${busyYear}…` : data?.updatedAt ? "Update college stats" : "Load college stats"}
            </button>
            {refreshError && <p role='alert' className={adminStyles.error}>{refreshError}</p>}
        </section>
    );
}
