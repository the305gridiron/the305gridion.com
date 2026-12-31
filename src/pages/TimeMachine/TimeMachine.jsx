import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import { ClipLoader } from "react-spinners";
import { FilterBar, Footnotes, Hero, PageTitle } from "@/components/layout";
import { useTimeMachineQuery } from "@/hooks/useTimeMachineQuery";
import { BEYOND_SAMPLE, compare, neighbors } from "./timeMachineModel";
import styles from "./TimeMachine.module.css";

const tied = (isTied) => (isTied ? " (tied)" : "");

function NeighborTable({ title, note, rows }) {
    return (
        <section className={styles.panel}>
            <h2 className={styles.panelTitle}>{title}</h2>
            <p className={styles.panelNote}>{note}</p>
            <table className={styles.table}>
                <thead>
                    <tr>
                        <th scope='col'>Rank</th>
                        <th scope='col'>Player</th>
                        <th scope='col' className={styles.number}>Grade</th>
                        <th scope='col'>Drafted</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr
                            key={row.selected ? "selected" : `${row.actualPick}`}
                            className={row.selected ? styles.selectedRow : undefined}
                        >
                            <td className={styles.rank}>#{row.rank}</td>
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

    const annual = useMemo(
        () => coverage.map((c) => compare(data, prospect, c.year)),
        [data, prospect, coverage],
    );
    const result = annual.find((a) => a.year === year);
    const beyondSample = result.round === BEYOND_SAMPLE;

    return (
        <>
            <div className={styles.page}>
                <TimeMachineHero />
                <FilterBar>
                    <FilterBar.Field id='filter-player' label='2027 prospect' wide>
                        <Autocomplete
                            id='filter-player'
                            options={prospects}
                            value={prospect}
                            onChange={(_event, next) => choose({ player: next.id })}
                            getOptionLabel={(p) =>
                                `${p.name} (${p.position}, ${p.school ?? "no school"})`
                            }
                            getOptionKey={(p) => p.id}
                            isOptionEqualToValue={(a, b) => a.id === b.id}
                            disableClearable
                            selectOnFocus
                            size='small'
                            renderInput={(params) => <TextField {...params} />}
                        />
                    </FilterBar.Field>
                    <FilterBar.Year
                        label='Draft year'
                        value={year}
                        years={coverage.map((c) => c.year)}
                        onChange={(next) => choose({ year: next })}
                    />
                </FilterBar>

                <main className={styles.content}>
                    <section className={styles.result} aria-live='polite'>
                        <div>
                            <h2 className={styles.resultTitle}>
                                {prospect.name} in the {year} draft
                            </h2>
                            <p className={styles.resultMeta}>
                                {prospect.position} · {prospect.school} · Our #{prospect.rank} for 2027
                            </p>
                            <p className={styles.resultMeta}>
                                Prospect Grade {prospect.grade.toFixed(1)}
                                {prospect.gradeStatus && ` (${prospect.gradeStatus})`} · True Grade{" "}
                                {prospect.trueGrade.toFixed(1)}
                            </p>
                        </div>
                        <dl className={styles.stats}>
                            <div>
                                <dt>Overall</dt>
                                <dd>#{result.overallRank}</dd>
                                <dd className={styles.statNote}>{result.overallTied ? "Tied" : ""}</dd>
                            </div>
                            <div>
                                <dt>Position</dt>
                                <dd>
                                    {prospect.position}
                                    {result.positionRank}
                                </dd>
                                <dd className={styles.statNote}>{result.positionTied ? "Tied" : ""}</dd>
                            </div>
                            <div>
                                <dt>Round</dt>
                                <dd>{beyondSample ? "Late" : result.round}</dd>
                                <dd className={styles.statNote}>
                                    {beyondSample ? `Below every graded ${year} pick` : ""}
                                </dd>
                            </div>
                        </dl>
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
                                                    aria-pressed={a.year === year}
                                                    onClick={() => choose({ year: a.year })}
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

            <Footnotes>
                <p>
                    Past prospects' grades are based on pre-draft grades from ESPN.com and
                    NFL.com. 2027 grades marked "Estimated" are our own, based on Josh's
                    rankings and those past grades.
                </p>
                <p>
                    Results compare Prospect Grades only. True Grade adds our value for the
                    position and doesn't affect them. The {year} class has grades for{" "}
                    {result.graded} of {result.totalPicks} drafted players; the rest are left
                    out.
                </p>
            </Footnotes>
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
                    <main className={styles.content}>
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
