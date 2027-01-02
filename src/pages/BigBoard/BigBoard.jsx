import { useMemo } from "react";
import ProspectTable from "./ProspectTable/ProspectTable";
import { FilterBar, Footnotes, Hero, PageTitle } from "@/components/layout";
import { ComingSoon } from "@/components/draft";
import { ClipLoader } from "react-spinners";

// Data
import { useFilterParams } from "@/hooks/useFilterParams";
import {
    DEFAULT_DRAFT_YEAR,
    DRAFT_YEARS,
    FIRST_NEW_DRAFT_YEAR,
    NEWEST_DRAFT_YEAR,
} from "@/constants/years";
import { useProspectsQuery } from "../../hooks/useProspectsQuery";
import { getDeepestPosition } from "@/utils/filterStats";

// Styles
import styles from "./BigBoard.module.css";

const POSITION_LABELS = {
    ALL: "All positions",
    OFFENSE: "Offense",
    DEFENSE: "Defense",
};

export default function BigBoard() {
    const { searchParams, setFilters, getYear } = useFilterParams();
    // Opens on the newest board, or the one before it while that's hidden. A
    // year in the address is always shown as asked.
    const requestedYear = getYear(DRAFT_YEARS, null);
    const board = useProspectsQuery(requestedYear ?? NEWEST_DRAFT_YEAR);
    const isHidden =
        requestedYear === null && (board.isError || board.data?.length === 0);
    const olderBoard = useProspectsQuery(DEFAULT_DRAFT_YEAR, { enabled: isHidden });
    const year = isHidden ? DEFAULT_DRAFT_YEAR : (requestedYear ?? NEWEST_DRAFT_YEAR);
    const { data: prospects = [], isLoading } = isHidden ? olderBoard : board;
    const isUpcoming = year > DEFAULT_DRAFT_YEAR && prospects.length === 0;
    const hasFits = prospects.length === 0 || prospects.some((p) => p.fit_score);
    const count = prospects.length || 150;

    const positionKeys = useMemo(() => {
        const positionOrder = [
            "QB",
            "RB",
            "WR",
            "TE",
            "OT",
            "IOL",
            "EDGE",
            "DL",
            "LB",
            "CB",
            "S",
        ];
        const positions = positionOrder.filter((pos) =>
            prospects.some((p) => p.position === pos),
        );
        return ["ALL", "OFFENSE", "DEFENSE", ...positions];
    }, [prospects]);

    const prospectsByPosition = useMemo(() => {
        const grouped = { ALL: [], OFFENSE: [], DEFENSE: [] };
        const ranked = [...prospects].sort(
            (a, b) => a.draft_rank - b.draft_rank,
        );
        ranked.forEach((p) => {
            grouped["ALL"].push(p);

            if (["QB", "RB", "WR", "TE", "OT", "IOL"].includes(p.position)) {
                grouped["OFFENSE"].push(p);
            }

            if (["EDGE", "DL", "LB", "CB", "S"].includes(p.position)) {
                grouped["DEFENSE"].push(p);
            }

            if (!grouped[p.position]) grouped[p.position] = [];
            grouped[p.position].push(p);
        });
        return grouped;
    }, [prospects]);

    const requestedPosition = searchParams.get("position");
    const position = positionKeys.includes(requestedPosition)
        ? requestedPosition
        : "ALL";

    const shown = prospectsByPosition[position];
    const deepest = getDeepestPosition(prospects);
    const stats = deepest
        ? [
              { label: "Prospects", value: shown.length },
              {
                  label: "Deepest position",
                  value: `${deepest.position}, ${deepest.count}`,
              },
          ]
        : [];

    return (
        <>
            <PageTitle title={`Top ${count} Prospects - The 305 Gridiron`} />
            <div className='draft-page'>
                <Hero>
                    <Hero.Title>Miami Dolphins Draft Board</Hero.Title>
                    <Hero.Promo>
                        {hasFits
                            ? `Dive into our top ${count} prospects and see who we believe fits best in Miami as we track every potential Dolphins target in real time.`
                            : `Dive into our top ${count} prospects for the ${year} draft, with our grades, projections and player comps.`}
                        {hasFits && (
                            <ul className={styles.tierKey}>
                                <li>Core Target</li>
                                <li>Strong Fit</li>
                                <li>Conditional</li>
                                <li>Avoid/Depth</li>
                            </ul>
                        )}
                    </Hero.Promo>
                </Hero>
                <FilterBar
                    stats={stats}
                    status={!isLoading && isUpcoming ? "Coming soon" : ""}
                >
                    <FilterBar.Year
                        label='Draft year'
                        value={year}
                        years={DRAFT_YEARS}
                        onChange={(next) => setFilters({ year: next })}
                    />
                    {prospects.length > 0 && (
                        <FilterBar.Select
                            id='filter-position'
                            label='Position'
                            value={position}
                            options={positionKeys.map((key) => ({
                                value: key,
                                label: POSITION_LABELS[key] ?? key,
                            }))}
                            onChange={(next) =>
                                setFilters({
                                    position: next === "ALL" ? null : next,
                                })
                            }
                        />
                    )}
                </FilterBar>
                <main className='container-fluid'>
                    {isLoading && (
                        <div className='loading'>
                            <ClipLoader
                                color='#007bff'
                                loading={isLoading}
                                size={50}
                            />
                        </div>
                    )}
                    {!isLoading && prospects.length === 0 && isUpcoming && (
                        <ComingSoon title={`${year} Big Board Coming Soon`}>
                            We're still scouting the {year} class. Check back
                            for our rankings, grades, and Dolphins fits.
                        </ComingSoon>
                    )}
                    {!isLoading && prospects.length === 0 && !isUpcoming && (
                        <div className='no-results'>
                            <h2>Excuse the Emptyness!</h2>
                            <p>
                                New data is being loaded as we speak, check back
                                soon for the most up-to-date 305 Gridiron Draft
                                Board! 🎉
                            </p>
                        </div>
                    )}
                    {!isLoading && prospects.length > 0 && (
                        <div className={styles.board}>
                            <ProspectTable
                                prospects={shown}
                            />
                        </div>
                    )}
                </main>
            </div>
            {year >= FIRST_NEW_DRAFT_YEAR && prospects.length > 0 && (
                <Footnotes
                    notes={[
                        "Grades are our own, set against past prospects' pre-draft grades from ESPN.com and NFL.com. Projection is the round a grade like this has usually gone in since 2017.",
                    ]}
                />
            )}
        </>
    );
}
