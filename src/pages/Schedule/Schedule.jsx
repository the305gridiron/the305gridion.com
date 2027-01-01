import { ComingSoon } from "@/components/draft";
import { FilterBar, PageTitle, Hero } from "@/components/layout";
import { DEFAULT_SEASON_YEAR, SEASON_YEARS } from "@/constants/years";
import { useFilterParams } from "@/hooks/useFilterParams";
import { useScheduleQuery } from "@/hooks/useScheduleQuery";
import ScheduleRow from "./ScheduleRow";
import styles from "./Schedule.module.css";

export default function Schedule() {
    const { data: schedule, isLoading, isError } = useScheduleQuery();

    const { setFilters, getYear } = useFilterParams();
    const year = getYear(SEASON_YEARS, DEFAULT_SEASON_YEAR);

    const gamesFor = (seasonType) =>
        (schedule ?? [])
            .filter(
                (game) => game.season_type === seasonType && game.year === year,
            )
            .sort((a, b) => a.week - b.week);
    const preseasonGames = gamesFor("PRE");
    const regularSeasonGames = gamesFor("REGULAR");
    const gameCount = preseasonGames.length + regularSeasonGames.length;
    const hasGames = gameCount > 0;

    let result = null;
    if (hasGames) {
        result = <FilterBar.Count value={gameCount} unit='game' />;
    } else if (schedule) {
        result = "Coming soon";
    }

    return (
        <>
            <PageTitle title='Schedule - The 305 Gridiron' />

            <div className={styles.scheduleContainer}>
                <Hero>
                    <Hero.Title>Miami Dolphins Schedule</Hero.Title>
                    <Hero.Promo>
                        Every matchup on the {year} slate, plus our Preview and
                        Reaction videos as they go live each week.
                    </Hero.Promo>
                </Hero>

                <FilterBar narrow result={result}>
                    <FilterBar.Year
                        label='Season'
                        value={year}
                        years={SEASON_YEARS}
                        onChange={(next) => setFilters({ year: next })}
                    />
                </FilterBar>

                <main className={styles.mainDashboard}>
                    {isLoading && (
                        <div className={styles.stateMessage}>
                            Loading schedule…
                        </div>
                    )}

                    {isError && (
                        <div className={styles.stateMessage}>
                            Couldn't load the schedule. Please refresh the page.
                        </div>
                    )}

                    {schedule && !hasGames && (
                        <ComingSoon title={`${year} Schedule Coming Soon`}>
                            Games will show up here once the NFL releases the{" "}
                            {year} schedule.
                        </ComingSoon>
                    )}

                    {preseasonGames.length > 0 && (
                        <>
                            <h2 className={styles.sectionHeader}>
                                Preseason
                            </h2>
                            <div className={styles.scheduleList}>
                                {preseasonGames.map((game) => (
                                    <ScheduleRow key={game.id} game={game} />
                                ))}
                            </div>
                        </>
                    )}

                    {regularSeasonGames.length > 0 && (
                        <>
                            <h2 className={styles.sectionHeader}>
                                Regular Season
                            </h2>
                            <div className={styles.scheduleList}>
                                {regularSeasonGames.map((game) => (
                                    <ScheduleRow key={game.id} game={game} />
                                ))}
                            </div>
                        </>
                    )}
                </main>
            </div>
        </>
    );
}
