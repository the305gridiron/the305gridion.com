import { FilterBar, Hero, Sidebar, PageTitle } from "@/components/layout";
import { ComingSoon, DraftList } from "@/components/draft";
import { SidebarCards, FreeAgencyPlayerCard } from "@/components/sidebar";

import { useFilterParams } from "@/hooks/useFilterParams";
import { useDraftPicksQuery } from "@/hooks/useDraftPicksQuery";
import { useTransactionQuery } from "@/hooks/useTransactionQuery";
import { DEFAULT_DRAFT_YEAR, DRAFT_YEARS } from "@/constants/years";
import { getAverageGrade, getTopPick } from "@/utils/filterStats";
import { byDraftOrder } from "@/utils/draftOrder";
import sidebarMessaging from "@/constants/sidebarMessaging";

import styles from "./DraftResults.module.css";

export default function DraftResults() {
    const { setFilters, getYear } = useFilterParams();
    const year = getYear(DRAFT_YEARS, DEFAULT_DRAFT_YEAR);

    const { data: draftPicks = [] } = useDraftPicksQuery(year);
    const { data: udfa = [] } = useTransactionQuery("udfa");
    const madePicks = draftPicks.filter((pick) => pick.player);
    const isUpcoming = year > DEFAULT_DRAFT_YEAR && madePicks.length === 0;

    const signedUdfas = udfa.filter((p) => p.year === year).flatMap((p) => p.players.slice(0, 1));

    const stats = [
        {
            label: "Avg grade",
            value: getAverageGrade(madePicks.map((p) => p.draft_grade)) ?? "–",
        },
        { label: "Picks", value: draftPicks.length },
        { label: "UDFAs", value: signedUdfas.length },
    ];
    const topPick = getTopPick(madePicks);
    if (topPick) {
        stats.push({
            label: "Top-graded pick",
            value: topPick.player.name,
            wide: true,
        });
    }

    return (
        <>
            <PageTitle title='NFL Draft Results - The 305 Gridiron' />
            <div className={styles.draftResults}>
                <Hero>
                    <Hero.Title>Miami Dolphins Draft Results</Hero.Title>
                    <Hero.Promo>
                        {isUpcoming
                            ? `Here are the picks Miami holds. Our full reactions and instant analysis will land here once the ${year} NFL Draft begins.`
                            : "The NFL Draft has begun! Check out our full reactions, instant analysis, and everything the Miami Dolphins do during the draft."}
                    </Hero.Promo>
                </Hero>

                <FilterBar
                    stats={
                        isUpcoming
                            ? draftPicks.length > 0
                                ? [{ label: "Dolphins picks", value: draftPicks.length }]
                                : []
                            : stats
                    }
                    status={isUpcoming && draftPicks.length === 0 ? "Coming soon" : ""}
                >
                    <FilterBar.Year
                        label='Draft year'
                        value={year}
                        years={DRAFT_YEARS}
                        onChange={(next) => setFilters({ year: next })}
                    />
                </FilterBar>

                {isUpcoming && draftPicks.length === 0 ? (
                    <ComingSoon title={`${year} Draft Results Coming Soon`}>
                        No picks yet. In the meantime, look back at our{" "}
                        {DEFAULT_DRAFT_YEAR} class.
                    </ComingSoon>
                ) : (
                    <main className='container-fluid'>
                        <DraftList
                            players={[...draftPicks].sort(byDraftOrder)}
                        />
                        <Sidebar id='draftResults'>
                            <SidebarCards>
                                <FreeAgencyPlayerCard
                                    title="Signed UDFA's"
                                    players={signedUdfas}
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
