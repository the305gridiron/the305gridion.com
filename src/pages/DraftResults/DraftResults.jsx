import { FilterBar, Hero, Sidebar, PageTitle } from "@/components/layout";
import { ComingSoon, DraftList } from "@/components/draft";
import { SidebarCards, FreeAgencyPlayerCard } from "@/components/sidebar";

import { useFilterParams } from "@/hooks/useFilterParams";
import { useDraftPicksQuery } from "@/hooks/useDraftPicksQuery";
import { useTransactionQuery } from "@/hooks/useTransactionQuery";
import { DEFAULT_DRAFT_YEAR, DRAFT_YEARS } from "@/constants/years";
import sidebarMessaging from "@/constants/sidebarMessaging";

import styles from "./DraftResults.module.css";

export default function DraftResults() {
    const { setFilters, getYear } = useFilterParams();
    const year = getYear(DRAFT_YEARS, DEFAULT_DRAFT_YEAR);

    const { data: draftPicks = [] } = useDraftPicksQuery(year);
    const { data: udfa = [] } = useTransactionQuery("udfa");
    const isUpcoming = year > DEFAULT_DRAFT_YEAR && draftPicks.length === 0;

    let result = null;
    if (draftPicks.length > 0) {
        result = <FilterBar.Count value={draftPicks.length} unit='pick' />;
    } else if (isUpcoming) {
        result = "Coming soon";
    }

    return (
        <>
            <PageTitle title='NFL Draft Results - The 305 Gridiron' />
            <div className={styles.draftResults}>
                <Hero>
                    <Hero.Title>Miami Dolphins Draft Results</Hero.Title>
                    <Hero.Promo>
                        {isUpcoming
                            ? `Our full reactions and instant analysis on every Miami Dolphins pick will land here once the ${year} NFL Draft begins.`
                            : "The NFL Draft has begun! Check out our full reactions, instant analysis, and everything the Miami Dolphins do during the draft."}
                    </Hero.Promo>
                </Hero>

                <FilterBar result={result}>
                    <FilterBar.Year
                        label='Draft year'
                        value={year}
                        years={DRAFT_YEARS}
                        onChange={(next) => setFilters({ year: next })}
                    />
                </FilterBar>

                {isUpcoming ? (
                    <ComingSoon title={`${year} Draft Results Coming Soon`}>
                        No picks yet. In the meantime, look back at our{" "}
                        {DEFAULT_DRAFT_YEAR} class.
                    </ComingSoon>
                ) : (
                    <main className='container-fluid'>
                        <DraftList
                            players={draftPicks.sort(
                                (a, b) => a.overall_pick - b.overall_pick,
                            )}
                        />
                        <Sidebar id='draftResults'>
                            <SidebarCards>
                                <FreeAgencyPlayerCard
                                    title="Signed UDFA's"
                                    players={udfa
                                        .filter((p) => p.year === year)
                                        .map((p) => p.players[0])}
                                    messaging={sidebarMessaging.Undrafted}
                                />
                            </SidebarCards>
                        </Sidebar>
                    </main>
                )}
            </div>
        </>
    );
}
