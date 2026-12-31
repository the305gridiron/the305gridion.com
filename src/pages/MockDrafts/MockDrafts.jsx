import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { Hero, Sidebar, PageTitle } from "@/components/layout";
import { ComingSoon, DraftList, YearSwitcher } from "@/components/draft";
import { SidebarCards, SidebarCard } from "@/components/sidebar";
import { useDraftYear } from "@/hooks/useDraftYear";
import { useMockDraftsQuery } from "@/hooks/useMockDraftsQuery";

import styles from "./MockDrafts.module.css";

const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });

// Mocks carry a publish date but no draft year. The draft is in late April, so
// anything from May on is about the following year's draft.
const getDraftYear = (date) => {
    const published = new Date(date);
    const isAfterDraft = published.getMonth() >= 4;
    return published.getFullYear() + (isAfterDraft ? 1 : 0);
};

export default function MockDrafts() {
    const [searchParams] = useSearchParams();
    const year = useDraftYear();
    const { data, isLoading } = useMockDraftsQuery();

    const draftVersions = useMemo(() => {
        if (!data) return [];

        return Array.from(
            new Map(
                data.map((d) => [
                    `${d.version}-${d.date}`,
                    {
                        id: d.version,
                        year: getDraftYear(d.date),
                        date: d.date,
                    },
                ]),
            ).values(),
        )
            .filter((draft) => draft.year === year)
            .sort((a, b) => a.id - b.id);
    }, [data, year]);

    const requestedVersion = Number(searchParams.get("version"));
    const validVersion = draftVersions.find(
        (draft) => draft.id === requestedVersion,
    );

    const latestDraft = draftVersions.at(-1);
    const currentDraft = validVersion || latestDraft;

    const currentDraftData = data
        ?.filter(
            (draft) =>
                draft.version === currentDraft?.id &&
                getDraftYear(draft.date) === year,
        )
        ?.sort((a, b) => a.overall_pick - b.overall_pick);

    if (isLoading) return <p>Loading the gridiron...</p>;
    if (!data) return <p>No draft data found.</p>;

    return (
        <>
            <PageTitle title='Mock Drafts - The 305 Gridiron' />
            <div className={styles.mockDrafts}>
                <Hero>
                    <Hero.Title>Miami Dolphins Mock Drafts</Hero.Title>
                    <Hero.Promo>
                        Who doesn't love the chaos of draft season? We're
                        breaking down the best fits, the biggest surprises, and
                        the names you need to know for the {year} NFL Draft.
                    </Hero.Promo>
                    {currentDraft && (
                        <p className={styles.lastUpdated}>
                            Version {currentDraft.id} •{" "}
                            {formatDate(currentDraft.date)}
                        </p>
                    )}
                </Hero>

                <YearSwitcher year={year} />

                {currentDraft ? (
                    <main className='container-fluid'>
                        <DraftList players={currentDraftData} />
                        <Sidebar id='mockDrafts'>
                            <SidebarCards>
                                <SidebarCard>
                                    <SidebarCard.Title>
                                        {year} Mock Drafts
                                    </SidebarCard.Title>
                                    <SidebarCard.List>
                                        {draftVersions.map((v) => (
                                            <SidebarCard.ListItem
                                                key={`${v.year}-${v.id}`}
                                            >
                                                {v.id === currentDraft?.id ? (
                                                    <strong>
                                                        Version {v.id} •{" "}
                                                        {formatDate(v.date)}
                                                    </strong>
                                                ) : (
                                                    <Link
                                                        to={`/mocks?year=${v.year}&version=${v.id}`}
                                                    >
                                                        Version {v.id} •{" "}
                                                        {formatDate(v.date)}
                                                    </Link>
                                                )}
                                            </SidebarCard.ListItem>
                                        ))}
                                    </SidebarCard.List>
                                </SidebarCard>
                            </SidebarCards>
                        </Sidebar>
                    </main>
                ) : (
                    <ComingSoon title={`${year} Mock Drafts Coming Soon`}>
                        Our first {year} mock is on the way. Check back to see
                        who we're sending to Miami.
                    </ComingSoon>
                )}
            </div>
        </>
    );
}
