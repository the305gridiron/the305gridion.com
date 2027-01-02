import { useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { ClipLoader } from "react-spinners";
import {
    FilterBar,
    FootnoteRef,
    Footnotes,
    Hero,
    PageTitle,
} from "@/components/layout";
import { GlassEdge, SoundOffer } from "@/components/ui";
import FilterSearch from "@/components/layout/FilterSearch";
import { useTimeMachineQuery } from "@/hooks/useTimeMachineQuery";
import { playSound, warmSounds } from "@/sound/sound";
import { BEYOND_SAMPLE, compare, compareToBoard, neighbors } from "./timeMachineModel";
import styles from "./TimeMachine.module.css";

const tied = (isTied) => (isTied ? " (tied)" : "");

// Our 2027 rank and the past draft on one line, a tick for each spot at the position.
function PositionLine({ prospect, result }) {
    const { position } = prospect;
    const lastSpot = Math.max(
        result.positionGraded,
        prospect.positionRank,
        result.positionRank,
        2,
    );
    const along = (spot) => (spot - 1) / (lastSpot - 1);

    return (
        <div
            className={styles.line}
            style={{
                "--board-spot": along(prospect.positionRank),
                "--draft-spot": along(result.positionRank),
            }}
        >
            <div className={`${styles.lane} ${styles.boardLane}`}>
                <div className={styles.spot}>
                    <p className={styles.figures}>
                        <strong>{position}{prospect.positionRank}</strong>{" "}
                        <span>#{prospect.rank} overall</span>
                    </p>
                    <p className={styles.spotLabel}>Our 2027 rank</p>
                </div>
            </div>
            <div className={styles.track} aria-hidden='true'>
                <span className={styles.firstSpot}>{position}1</span>
                {Array.from({ length: lastSpot }, (_, i) => (
                    <i
                        key={i}
                        className={styles.tick}
                        style={{ left: `${along(i + 1) * 100}%` }}
                    />
                ))}
                <i className={styles.gap} />
                <i className={styles.boardMark} />
                <i className={styles.draftMark} />
                <span className={styles.lastSpot}>{position}{lastSpot}</span>
            </div>
            <div className={`${styles.lane} ${styles.draftLane}`}>
                <div className={styles.spot}>
                    <p className={styles.figures}>
                        <strong>{position}{result.positionRank}</strong>{" "}
                        {result.positionTied && <small>tied </small>}
                        <span>
                            {result.round === BEYOND_SAMPLE
                                ? "Below every graded pick"
                                : `#${result.overallRank} overall, ${result.round}`}
                        </span>
                    </p>
                    <p className={styles.spotLabel}>{result.year} draft</p>
                    <p className={styles.spotNote}>
                        {compareToBoard(prospect.positionRank, result.positionRank)}
                    </p>
                </div>
            </div>
        </div>
    );
}

function NeighborTable({ title, note, rows }) {
    return (
        <section className={styles.panel}>
            <h2 className={styles.panelTitle}>{title}</h2>
            <p className={styles.panelNote}>
                {note}
                <FootnoteRef number={3} />
            </p>
            <table className={styles.table}>
                <thead>
                    <tr>
                        <th scope='col'>Rank</th>
                        <th scope='col'>Player</th>
                        <th scope='col' className={styles.number}>
                            Grade
                            <FootnoteRef number={1} />
                        </th>
                        <th scope='col'>Drafted</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr
                            key={row.selected ? "selected" : `${row.actualPick}`}
                            className={row.selected ? styles.selectedRow : undefined}
                        >
                            <td className={styles.rank}>
                                #{row.rank}
                                {row.tied && <small>tied</small>}
                            </td>
                            <td>
                                <strong>{row.name}</strong>
                                <small>{row.selected ? "2027 prospect" : row.position}</small>
                            </td>
                            <td className={styles.number}>{row.grade.toFixed(1)}</td>
                            <td>
                                {row.selected ? (
                                    "–"
                                ) : (
                                    <>
                                        Rd {row.actualRound}, #{row.actualPick}
                                        <small>{row.team}</small>
                                    </>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </section>
    );
}

function TimeMachineHero() {
    return (
        <Hero>
            <Hero.Title>Draft Time Machine</Hero.Title>
            <Hero.Promo>
                Drop a 2027 prospect into any draft from the last ten years and
                see where they would have gone.
            </Hero.Promo>
        </Hero>
    );
}

function TimeMachineTool({ data }) {
    // Kept in the URL so a matchup can be shared or opened live on the show.
    const [searchParams, setSearchParams] = useSearchParams();
    const { prospects, coverage } = data;

    const prospect =
        prospects.find((p) => p.id === searchParams.get("player")) ?? prospects[0];
    const requestedYear = Number(searchParams.get("year"));
    const year = coverage.some((c) => c.year === requestedYear)
        ? requestedYear
        : coverage[0].year;

    const choose = (next) =>
        setSearchParams({ player: prospect.id, year, ...next }, { replace: true });
    const travel = (next) => {
        if (next !== year) playSound("years", { jump: next - year });
        choose({ year: next });
    };

    useEffect(warmSounds, []);

    const annual = useMemo(
        () => coverage.map((c) => compare(data, prospect, c.year)),
        [data, prospect, coverage],
    );
    const result = annual.find((a) => a.year === year);
    const picks = annual.map((a) => a.overallRank);
    const average = picks.reduce((sum, pick) => sum + pick, 0) / picks.length;
    const stats = [
        { label: "Avg pick", value: Number(average.toFixed(1)) },
        { label: "Earliest", value: `#${Math.min(...picks)}` },
        { label: "Latest", value: `#${Math.max(...picks)}` },
    ];

    return (
        <>
            <div className={styles.page}>
                <TimeMachineHero />
                <FilterBar stats={stats}>
                    <FilterSearch
                        id='filter-player'
                        label='2027 prospect'
                        value={prospect}
                        options={prospects}
                        getOptionLabel={(p) =>
                            `${p.name} (${p.position}, ${p.school ?? "no school"})`
                        }
                        onChange={(next) => {
                            playSound("select");
                            choose({ player: next.id });
                        }}
                    />
                    <FilterBar.Year
                        label='Draft year'
                        value={year}
                        years={coverage.map((c) => c.year)}
                        onChange={travel}
                        ownSound
                    />
                </FilterBar>

                <main className={`container-fluid ${styles.content}`}>
                    <SoundOffer className={styles.soundOffer}>
                        <strong>The Time Machine has sound.</strong> A note for every year you travel.
                    </SoundOffer>

                    <section className={styles.result} aria-live='polite'>
                        <GlassEdge />
                        <div>
                            <h2 className={styles.resultTitle}>
                                {prospect.name} <span>in the {year} draft</span>
                            </h2>
                            <p className={styles.resultMeta}>
                                <span>
                                    {[prospect.position, prospect.school].filter(Boolean).join(" · ")}
                                </span>
                                <span>
                                    Prospect Grade {prospect.grade.toFixed(1)}
                                    {prospect.gradeStatus && ` (${prospect.gradeStatus})`}
                                    <FootnoteRef number={1} />
                                </span>
                                <span>
                                    True Grade {prospect.trueGrade.toFixed(1)}
                                    <FootnoteRef number={2} />
                                </span>
                            </p>
                        </div>
                        <PositionLine prospect={prospect} result={result} />
                    </section>

                    <div className={styles.panels}>
                        <section className={styles.panel}>
                            <h2 className={styles.panelTitle}>Every draft year</h2>
                            <p className={styles.panelNote}>Pick a year to go there.</p>
                            <table className={styles.table}>
                                <thead>
                                    <tr>
                                        <th scope='col'>Year</th>
                                        <th scope='col'>Overall</th>
                                        <th scope='col'>Position</th>
                                        <th scope='col'>Round</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {annual.map((a) => (
                                        <tr
                                            key={a.year}
                                            className={a.year === year ? styles.selectedRow : undefined}
                                        >
                                            <td>
                                                <button
                                                    type='button'
                                                    className={styles.yearBtn}
                                                    data-own-sound
                                                    aria-pressed={a.year === year}
                                                    onClick={() => travel(a.year)}
                                                >
                                                    {a.year}
                                                </button>
                                            </td>
                                            <td>#{a.overallRank}{tied(a.overallTied)}</td>
                                            <td>{prospect.position}{a.positionRank}{tied(a.positionTied)}</td>
                                            <td>{a.round}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </section>

                        <NeighborTable
                            title='Next to them overall'
                            note={`The closest grades in the ${year} class.`}
                            rows={neighbors(data, prospect, year)}
                        />
                        <NeighborTable
                            title={`Next to them at ${prospect.position}`}
                            note={`The closest ${prospect.position} grades in the ${year} class.`}
                            rows={neighbors(data, prospect, year, { samePosition: true })}
                        />
                    </div>
                </main>
            </div>

            {/* In order: FootnoteRef numbers above point to these. */}
            <Footnotes
                notes={[
                    `Past prospects' grades are based on pre-draft grades from ESPN.com and NFL.com. 2027 grades marked "Estimated" are our own, based on Josh's rankings and those past grades.`,
                    "Results compare Prospect Grades only. True Grade adds our value for the position and doesn't affect them.",
                    `The ${year} class has grades for ${result.graded} of ${result.totalPicks} drafted players; the rest are left out.`,
                ]}
            />
        </>
    );
}

export default function TimeMachine() {
    const { data, isLoading, isError } = useTimeMachineQuery();

    return (
        <>
            <PageTitle title='Draft Time Machine - The 305 Gridiron' />
            {data ? (
                <TimeMachineTool data={data} />
            ) : (
                <div className={styles.page}>
                    <TimeMachineHero />
                    <main className={`container-fluid ${styles.content}`}>
                        {isLoading && (
                            <div className='loading'>
                                <ClipLoader color='#008e97' size={50} />
                            </div>
                        )}
                        {isError && (
                            <p className={styles.stateMessage}>
                                Couldn't load the Time Machine. Please refresh the page.
                            </p>
                        )}
                        {data === null && (
                            <p className={styles.stateMessage}>
                                The Time Machine is warming up. Check back soon!
                            </p>
                        )}
                    </main>
                </div>
            )}
        </>
    );
}
