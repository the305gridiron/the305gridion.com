import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Play } from "lucide-react";

import { FilterBar, Hero, PageTitle } from "@/components/layout";
import { ComingSoon, DraftList } from "@/components/draft";
import { useFilterParams } from "@/hooks/useFilterParams";
import { useMockDraftsQuery } from "@/hooks/useMockDraftsQuery";
import { byDraftOrder } from "@/utils/draftOrder";
import { DEFAULT_DRAFT_YEAR, DRAFT_YEARS, FIRST_NEW_DRAFT_YEAR } from "@/constants/years";

import styles from "./MockDrafts.module.css";

// Dates have no time, so they parse as midnight UTC. Reading them in local time
// would show the day before in the US.
const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
    });

// Older mocks carry a publish date but no draft year. The draft is in late April, so
// anything from May on is about the following year's draft.
const getDraftYear = (pick) => {
    if (pick.draft_year) return pick.draft_year;
    const published = new Date(pick.date);
    const isAfterDraft = published.getUTCMonth() >= 4;
    return published.getUTCFullYear() + (isAfterDraft ? 1 : 0);
};

export default function MockDrafts() {
    const { searchParams, setFilters, getYear } = useFilterParams();
    const year = getYear(DRAFT_YEARS, DEFAULT_DRAFT_YEAR);
    const { data, isLoading } = useMockDraftsQuery();

    const draftVersions = useMemo(() => {
        if (!data) return [];

        return Array.from(
            new Map(
                data.map((d) => [
                    `${d.version}-${d.date}`,
                    {
                        id: d.version,
                        year: getDraftYear(d),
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
                getDraftYear(draft) === year,
        )
        ?.sort(byDraftOrder);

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
                </Hero>

                <FilterBar
                    narrow
                    stats={
                        currentDraft
                            ? [
                                  {
                                      label: "Published",
                                      value: formatDate(currentDraft.date),
                                  },
                                  {
                                      label: "Dolphins picks",
                                      value: currentDraftData.length,
                                  },
                              ]
                            : []
                    }
                    status='Coming soon'
                >
                    <FilterBar.Year
                        label='Draft year'
                        value={year}
                        years={DRAFT_YEARS}
                        onChange={(next) => setFilters({ year: next, version: null })}
                    />
                    {currentDraft && (
                        <FilterBar.Select
                            id='filter-version'
                            label='Version'
                            value={currentDraft.id}
                            options={draftVersions.map((v) => ({
                                value: v.id,
                                label: `Version ${v.id}`,
                            }))}
                            onChange={(next) =>
                                setFilters({ year, version: next })
                            }
                        />
                    )}
                </FilterBar>

                <p className={styles.simulator}>
                    <span>
                        Think you can do better? Make Miami's {FIRST_NEW_DRAFT_YEAR} picks yourself.
                    </span>
                    <Link to='/simulator'>
                        <Play size={16} aria-hidden='true' /> Run your own mock draft
                    </Link>
                </p>

                {currentDraft ? (
                    <main className='container-fluid'>
                        <DraftList players={currentDraftData} />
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
