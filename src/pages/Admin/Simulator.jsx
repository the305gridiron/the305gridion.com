import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import Tooltip from "@mui/material/Tooltip";
import { ChevronLeft, ChevronRight, Info, X } from "lucide-react";
import Logo from "@/assets/the-305-gridiron-logo.jpeg";
import { loadDraftRoom, saveMock } from "@/admin/draftRoomAdmin";
import { today } from "@/admin/today";
import { Footnotes, PageTitle, ThemeToggle } from "@/components/layout";
import { FormField } from "@/components/ui";
import { FIRST_NEW_DRAFT_YEAR } from "@/constants/years";
import { useBoardAdminQuery } from "@/hooks/useBoardAdminQuery";
import { useCollegeStats } from "@/hooks/useCollegeStats";
import { TEAM_NAMES, TEAM_NEEDS } from "@/simulator/draft2027";
import {
    OUR_SLOTS,
    SLOTS,
    US,
    buildPlayers,
    isOurTurn,
    isOver,
    pickForTeam,
    rankForOthers,
    skipToUs,
    spotsEarly,
    toMock,
    undoOurPick,
} from "@/simulator/engine";
import { SeasonTable, StatsStatus } from "./CollegeStats";
import adminStyles from "./FrontOffice.module.css";
import styles from "./Simulator.module.css";

const YEAR = FIRST_NEW_DRAFT_YEAR;
const STORAGE_KEY = `admin:simulator:${YEAR}`;
const PAGE_SIZE = 25;
const PICK_DELAY = 110;
const POSITIONS = ["QB", "RB", "WR", "TE", "OT", "IOL", "EDGE", "DL", "LB", "CB", "S"];
const ROUNDS = [...new Set(SLOTS.map((slot) => slot.round))];
const TEAMS = Object.entries(TEAM_NAMES).sort((a, b) => a[1].localeCompare(b[1]));

const NOTES = [
    "The number beside each pick compares it with our rank: + went earlier, \u2212 went later, and NR isn't on our board.",
    "The other 31 teams go by what they need, the best players left on a blend of our board and outside boards, and a little luck.",
    <>
        Draft order as of December 31, 2026, from{" "}
        <a href='https://deepfieldsports.com/draft-order'>Deepfield</a>, without
        compensatory picks. It isn't final until the season ends.
    </>,
    <>
        Team needs blend{" "}
        <a href='https://playdraftlabs.com/team-needs'>Draft Labs</a> and{" "}
        <a href='https://profootballmania.com/nfl-draft/team-needs/'>Pro Football Mania</a>.
    </>,
    <>
        NR players aren't on our Big Board. They, and the outside ranks the other
        teams use, come from{" "}
        <a href='https://www.drafttek.com/2027-NFL-Draft-Big-Board/Top-NFL-Draft-Prospects-2027-Page-1.asp'>DraftTek</a>,{" "}
        <a href='https://nfldraftmock.com/2027/big-board/'>NFL Draft Mock</a> and{" "}
        <a href='https://www.cbssports.com/nfl/draft/prospect-rankings/'>CBS Sports</a>.
    </>,
];

const fromTeam = (slot) => (slot.from ? `, from the ${TEAM_NAMES[slot.from]}` : "");

// The draft in progress, kept in this browser. A new file from Josh can rename or
// drop a player, and then the draft can't be picked up again.
function readPicks(byKey) {
    try {
        const picks = JSON.parse(localStorage.getItem(STORAGE_KEY));
        const isUsable =
            Array.isArray(picks) &&
            picks.length <= SLOTS.length &&
            new Set(picks).size === picks.length &&
            picks.every((key) => byKey.has(key));
        return isUsable ? picks : [];
    } catch {
        return [];
    }
}

// + in red went before our rank, - in green fell past it. Gray is right at our
// rank, or not ranked.
function Difference({ player, overall }) {
    const early = spotsEarly(player, overall);
    if (early === null) {
        return <span className={styles.difference} title='Not ranked on our board'>NR</span>;
    }
    const spots = Math.abs(early);
    const meaning = early
        ? `${spots} ${spots === 1 ? "spot" : "spots"} ${early > 0 ? "earlier" : "later"} than our No. ${player.rank}`
        : `Right at our No. ${player.rank}`;
    const color = early > 0 ? styles.early : early < 0 ? styles.late : "";
    return (
        <span className={`${styles.difference} ${color}`} title={meaning}>
            <span aria-hidden='true'>{early > 0 ? `+${spots}` : early < 0 ? `\u2212${spots}` : "0"}</span>
            <span className={adminStyles.srOnly}>{meaning}</span>
        </span>
    );
}

// Where the numbers come from, out of the draft's way.
function Notes({ players, college }) {
    const dialogRef = useRef(null);
    const close = () => dialogRef.current.close();

    return (
        <>
            <button type='button' className={styles.topLink} onClick={() => dialogRef.current.showModal()}>
                <Info size={18} aria-hidden='true' />
                <span className={styles.topLinkText}>Notes</span>
            </button>
            <dialog
                ref={dialogRef}
                className={styles.notes}
                aria-labelledby='sim-notes'
                onClick={(event) => event.target === dialogRef.current && close()}
            >
                <div className={styles.notesHead}>
                    <h2 id='sim-notes' className={styles.heading}>Notes and sources</h2>
                    <button type='button' className={adminStyles.secondaryBtn} onClick={close}>Close</button>
                </div>
                <Footnotes notes={NOTES} />
                <StatsStatus players={players} college={college} />
            </dialog>
        </>
    );
}

function TopBar(props) {
    return (
        <header className={styles.topBar}>
            <Link to='/' className={styles.logo}>
                <img src={Logo} alt='The 305 Gridiron Logo' />
            </Link>
            <h1>{YEAR} Draft Simulator</h1>
            <Notes {...props} />
            <ThemeToggle />
            <Tooltip title='Back to Mock drafts'>
                <Link to='/admin/mocks' className={`${styles.topLink} ${styles.close}`}>
                    <X size={22} aria-hidden='true' />
                </Link>
            </Tooltip>
        </header>
    );
}

// Miami's picks in a scores-style bar, filling in as the draft goes.
function OurPicks({ picks, byKey }) {
    const listRef = useRef(null);
    const [canScroll, setCanScroll] = useState({ back: false, on: false });
    const nextSlot = OUR_SLOTS.find((slot) => slot.overall > picks.length);
    const nextOverall = nextSlot?.overall;

    const checkScroll = () => {
        const { scrollLeft, clientWidth, scrollWidth } = listRef.current;
        const back = scrollLeft > 1;
        const on = scrollLeft + clientWidth < scrollWidth - 1;
        setCanScroll((was) => (was.back === back && was.on === on ? was : { back, on }));
    };

    useEffect(() => {
        const observer = new ResizeObserver(checkScroll);
        observer.observe(listRef.current);
        return () => observer.disconnect();
    }, []);

    // Where the bar scrolls sideways, keep the next pick in sight.
    useEffect(() => {
        const list = listRef.current;
        const item = list.querySelector("[data-next]") ?? list.lastElementChild;
        list.scrollLeft = item.offsetLeft - list.firstElementChild.offsetLeft;
    }, [nextOverall]);

    const scroll = (direction) => {
        const list = listRef.current;
        list.scrollBy({ left: direction * list.clientWidth * 0.75, behavior: "smooth" });
    };

    const arrow = (direction, label, Icon, isEnabled) =>
        (canScroll.back || canScroll.on) && (
            <button
                type='button'
                className={styles.arrow}
                aria-label={label}
                disabled={!isEnabled}
                onClick={() => scroll(direction)}
            >
                <Icon size={18} aria-hidden='true' />
            </button>
        );

    return (
        <div className={styles.picksBar}>
            {arrow(-1, "Earlier Miami picks", ChevronLeft, canScroll.back)}
            <ol className={styles.ourPicks} ref={listRef} onScroll={checkScroll} aria-label="Miami's picks">
                {OUR_SLOTS.map((slot) => {
                    const player = byKey.get(picks[slot.overall - 1]);
                    const isNext = slot === nextSlot;
                    const status = isOurTurn(picks) ? "On the clock" : "Up next";
                    return (
                        <li
                            key={slot.overall}
                            className={player ? styles.made : isNext ? styles.next : ""}
                            data-next={isNext || undefined}
                        >
                            <div className={styles.pickMain}>
                                <span className={styles.pickNumber}>
                                    <span className={adminStyles.srOnly}>No. </span>
                                    {slot.overall}
                                </span>
                                <span className={styles.pickText}>
                                    <strong>{player ? player.name : isNext ? status : "No pick yet"}</strong>
                                    {player && <span>{player.position}, {player.school}</span>}
                                </span>
                            </div>
                            <div className={styles.pickFoot}>
                                <span>Round {slot.round}</span>
                                {slot.from && <span>From {TEAM_NAMES[slot.from]}</span>}
                            </div>
                        </li>
                    );
                })}
            </ol>
            {arrow(1, "Later Miami picks", ChevronRight, canScroll.on)}
        </div>
    );
}

function Board({ players, picks, college, onDraft }) {
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("");
    const [limit, setLimit] = useState(PAGE_SIZE);
    const [openKey, setOpenKey] = useState(null);
    const scrollerRef = useRef(null);
    const canDraft = isOurTurn(picks);

    const taken = new Set(picks);
    const words = query.trim().toLowerCase();
    const left = players.filter(
        (player) =>
            !taken.has(player.key) &&
            (!filter || (filter === "NR" ? player.rank === null : player.position === filter)) &&
            (!words || `${player.name} ${player.school}`.toLowerCase().includes(words)),
    );

    // A different list starts from its top.
    const show = (nextQuery, nextFilter) => {
        setQuery(nextQuery);
        setFilter(nextFilter);
        setLimit(PAGE_SIZE);
        scrollerRef.current.scrollTop = 0;
    };

    const draft = (key) => {
        show("", "");
        setOpenKey(null);
        onDraft(key);
    };

    return (
        <>
            <div className={styles.panelHead}>
                <div className={styles.headRow}>
                    <h2 className={styles.heading}>Our Big Board</h2>
                    <FormField label='Find a player or school' htmlFor='sim-search' className={styles.search}>
                        <input
                            id='sim-search'
                            type='search'
                            value={query}
                            onChange={(event) => show(event.target.value, filter)}
                        />
                    </FormField>
                </div>
                <div className={styles.positions} role='group' aria-label='Position'>
                    {["", ...POSITIONS, "NR"].map((position) => (
                        <button
                            key={position}
                            type='button'
                            aria-pressed={filter === position}
                            onClick={() => show(query, position)}
                        >
                            {position || "All"}
                        </button>
                    ))}
                </div>
            </div>
            <div className={styles.scroller} ref={scrollerRef}>
                <ul className={styles.board}>
                    {left.slice(0, limit).map((player) => {
                        const isOpen = openKey === player.key;
                        const facts = [
                            [player.height, player.weight && `${player.weight} lb`].filter(Boolean).join(", "),
                            player.range && `Projected ${player.range}`,
                            player.comparison && `Plays like ${player.comparison}`,
                            player.rank === null && "Not ranked on our board",
                        ].filter(Boolean);
                        return (
                            <li key={player.key}>
                                <span className={styles.rank}>{player.rank ?? "NR"}</span>
                                <button
                                    type='button'
                                    className={styles.player}
                                    aria-expanded={isOpen}
                                    onClick={() => setOpenKey(isOpen ? null : player.key)}
                                >
                                    <strong>{player.name}</strong>
                                    <span>
                                        <span className={styles.position}>{player.position}</span> {player.school}
                                    </span>
                                </button>
                                <button
                                    type='button'
                                    className={canDraft ? adminStyles.primaryBtn : adminStyles.secondaryBtn}
                                    disabled={!canDraft}
                                    aria-label={`Draft ${player.name}`}
                                    onClick={() => draft(player.key)}
                                >
                                    Draft
                                </button>
                                {isOpen && (
                                    <div className={styles.details}>
                                        <p className={styles.soft}>{facts.join(". ")}.</p>
                                        {player.profile && <p>{player.profile}</p>}
                                        <SeasonTable player={player} college={college} />
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
                {left.length === 0 && <p className={styles.noMatch}>Nobody left matches that.</p>}
                {left.length > limit && (
                    <button
                        type='button'
                        className={`${adminStyles.secondaryBtn} ${styles.more}`}
                        onClick={() => setLimit(limit + PAGE_SIZE)}
                    >
                        Show more players
                    </button>
                )}
            </div>
        </>
    );
}

// Every pick in a round, filling in as teams choose, or all of one team's picks.
function PickFeed({ picks, byKey }) {
    const [team, setTeam] = useState("");
    const [chosen, setChosen] = useState(null);
    const listRef = useRef(null);

    // The list follows the draft. A round you choose stays up until the next one starts.
    const currentRound = (SLOTS[picks.length] ?? SLOTS.at(-1)).round;
    const round = chosen?.during === currentRound ? chosen.round : currentRound;
    const rows = SLOTS.filter((slot) => (team ? slot.team === team : slot.round === round));

    // Keeps the team on the clock in sight where the list scrolls on its own.
    useEffect(() => {
        const list = listRef.current;
        const item = list.querySelector("[data-now]");
        const fromTop = item
            ? item.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop
            : 0;
        list.scrollTop = Math.max(0, fromTop - list.clientHeight / 2);
    }, [picks.length, round, team]);

    return (
        <>
            <div className={styles.panelHead}>
                <div className={styles.headRow}>
                    <h2 className={styles.heading}>{team ? TEAM_NAMES[team] : "Picks so far"}</h2>
                    <FormField label='Team' htmlFor='sim-team' isSelect className={styles.teamFilter}>
                        <select id='sim-team' value={team} onChange={(event) => setTeam(event.target.value)}>
                            <option value=''>All teams</option>
                            {TEAMS.map(([abbr, name]) => (
                                <option key={abbr} value={abbr}>{name}</option>
                            ))}
                        </select>
                    </FormField>
                </div>
                {team ? (
                    <p className={styles.needs}>Needs, most urgent first: {TEAM_NEEDS[team].join(", ")}</p>
                ) : (
                    <div className={styles.rounds} role='group' aria-label='Round'>
                        {ROUNDS.map((number) => (
                            <button
                                key={number}
                                type='button'
                                aria-label={`Round ${number}`}
                                aria-pressed={number === round}
                                onClick={() => setChosen({ round: number, during: currentRound })}
                            >
                                R{number}
                            </button>
                        ))}
                    </div>
                )}
            </div>
            <div className={styles.scroller} ref={listRef}>
                <ol className={styles.feed}>
                    {rows.map((slot) => {
                        const player = byKey.get(picks[slot.overall - 1]);
                        const isNow = slot.overall === picks.length + 1;
                        const emptyText = [
                            team && `Round ${slot.round}`,
                            isNow ? "On the clock" : "No pick yet",
                        ].filter(Boolean).join(", ");
                        return (
                            <li
                                key={slot.overall}
                                className={`${slot.team === US ? styles.ours : ""} ${isNow ? styles.now : ""}`}
                                data-now={isNow || undefined}
                            >
                                <span className={styles.overall}>{slot.overall}</span>
                                <button
                                    type='button'
                                    className={styles.team}
                                    aria-label={`See every ${TEAM_NAMES[slot.team]} pick`}
                                    onClick={() => setTeam(slot.team)}
                                >
                                    {slot.team}
                                </button>
                                {player ? (
                                    <>
                                        <span>
                                            <strong>{player.name}</strong>{" "}
                                            <span className={styles.soft}>
                                                {player.position}, {player.school}
                                            </span>
                                        </span>
                                        <Difference player={player} overall={slot.overall} />
                                    </>
                                ) : (
                                    <span className={styles.soft}>{emptyText}{fromTeam(slot)}</span>
                                )}
                            </li>
                        );
                    })}
                </ol>
            </div>
        </>
    );
}

function Result({ picks, players, byKey }) {
    const queryClient = useQueryClient();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [savedVersion, setSavedVersion] = useState(null);

    const save = async () => {
        setBusy(true);
        setError("");
        try {
            // Read again now, so the mock gets the next free version number.
            const { results, mocks } = await loadDraftRoom(YEAR);
            const version = Math.max(0, ...mocks.map((mock) => mock.version)) + 1;
            await saveMock(
                YEAR,
                toMock({ picks, players, held: results.picks, version, date: today() }),
            );
            queryClient.invalidateQueries({ queryKey: ["draft_room_admin", YEAR] });
            setSavedVersion(version);
        } catch (err) {
            setError(err.message);
        }
        setBusy(false);
    };

    return (
        <section className={`${styles.panel} ${styles.result}`}>
            <div className={`${styles.panelHead} ${styles.headRow}`}>
                <h2 className={styles.heading}>Your Dolphins draft</h2>
                <button
                    type='button'
                    className={adminStyles.primaryBtn}
                    onClick={save}
                    disabled={busy || savedVersion !== null}
                >
                    {busy ? "Saving…" : savedVersion !== null ? "Saved" : "Save as a mock draft"}
                </button>
            </div>
            {error && <p role='alert' className={`${adminStyles.error} ${styles.message}`}>Not saved. {error}</p>}
            {savedVersion !== null && (
                <p role='status' className={`${styles.saved} ${styles.message}`}>
                    Saved as version {savedVersion}. Visitors can't see it until you publish it.{" "}
                    <Link to='/admin/mocks'>Add your analysis in Mock drafts</Link>
                </p>
            )}
            <ol className={`${styles.scroller} ${styles.resultList}`}>
                {OUR_SLOTS.map((slot) => {
                    const player = byKey.get(picks[slot.overall - 1]);
                    return (
                        <li key={slot.overall}>
                            <span className={styles.resultNumber}>{slot.overall}</span>
                            <div>
                                <strong>{player.name}</strong>
                                <p className={styles.soft}>
                                    {player.position}, {player.school}. Round {slot.round}{fromTeam(slot)}.
                                </p>
                            </div>
                            <Difference player={player} overall={slot.overall} />
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}

function DraftRoom({ players, college }) {
    const byKey = useMemo(() => new Map(players.map((player) => [player.key, player])), [players]);
    const othersBoard = useMemo(() => rankForOthers(players), [players]);
    const [picks, setPicks] = useState(() => readPicks(byKey));
    const [tab, setTab] = useState("board");
    const [showBoard, setShowBoard] = useState(false);
    const clockRef = useRef(null);

    const over = isOver(picks);
    const ourTurn = isOurTurn(picks);
    const slot = SLOTS[picks.length];
    const nextOurs = OUR_SLOTS.find((ours) => ours.overall > picks.length);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(picks));
        } catch {
            // Without storage, a reload starts over.
        }
    }, [picks]);

    // The other teams pick one at a time until we're up.
    useEffect(() => {
        if (over || ourTurn) return;
        const timer = setTimeout(
            () => setPicks([...picks, pickForTeam(picks, othersBoard)]),
            PICK_DELAY,
        );
        return () => clearTimeout(timer);
    }, [picks, over, ourTurn, othersBoard]);

    const draft = (key) => {
        const next = [...picks, key];
        const isLast = !OUR_SLOTS.some((ours) => ours.overall > next.length);
        setPicks(isLast ? skipToUs(next, othersBoard) : next);
        // The button that was pressed is gone, so go on from who's picking.
        clockRef.current.focus({ preventScroll: true });
        window.scrollTo(0, 0);
    };
    const skip = () => {
        setPicks(skipToUs(picks, othersBoard));
        clockRef.current.focus({ preventScroll: true });
    };
    // A finished draft opens on its results.
    const goBack = (next) => {
        setShowBoard(false);
        setPicks(next);
    };
    const startOver = () => goBack([]);

    let title = `The ${TEAM_NAMES[slot?.team]} are picking at No. ${slot?.overall}`;
    let detail = `Round ${slot?.round}. We're up again at No. ${nextOurs?.overall}.`;
    if (over) {
        title = "The draft is over";
        detail = "Check your picks, then save them or start over.";
    } else if (ourTurn) {
        const gone = picks.slice(-3).map((key) => byKey.get(key).name);
        title = `Miami is on the clock at No. ${slot.overall}`;
        detail = gone.length
            ? `Just gone: ${gone.join(", ")}`
            : `Round ${slot.round}. Pick anyone on the board.`;
    }

    return (
        <>
            <div className={`${styles.clock} ${ourTurn ? styles.ourClock : ""} ${over ? styles.overClock : ""}`}>
                <div className={styles.clockText} aria-live={ourTurn || over ? "polite" : "off"}>
                    <h2 ref={clockRef} tabIndex={-1}>{title}</h2>
                    <p className={styles.soft}>{detail}</p>
                </div>
                <div className={styles.clockActions}>
                    {!over && !ourTurn && (
                        <button
                            type='button'
                            className={adminStyles.primaryBtn}
                            onClick={skip}
                        >
                            Skip to our pick
                        </button>
                    )}
                    <button
                        type='button'
                        className={adminStyles.secondaryBtn}
                        disabled={picks.length === 0}
                        onClick={() => goBack(undoOurPick(picks))}
                    >
                        Undo our last pick
                    </button>
                    <button type='button' className={adminStyles.secondaryBtn} onClick={startOver}>
                        Start over
                    </button>
                    {over && (
                        <button
                            type='button'
                            className={adminStyles.secondaryBtn}
                            onClick={() => setShowBoard(!showBoard)}
                        >
                            {showBoard ? "Show results" : "Show draft board"}
                        </button>
                    )}
                </div>
            </div>

            <OurPicks picks={picks} byKey={byKey} />

            <div className={styles.workspace}>
                {/* Hidden rather than removed, so it remembers that it was saved. */}
                {over && (
                    <div hidden={showBoard} className={styles.resultWrap}>
                        <Result picks={picks} players={players} byKey={byKey} />
                    </div>
                )}
                {(!over || showBoard) && (
                    <>
                        <div className={styles.tabs} role='group' aria-label='Show'>
                            <button type='button' aria-pressed={tab === "board"} onClick={() => setTab("board")}>
                                Our Big Board
                            </button>
                            <button type='button' aria-pressed={tab === "picks"} onClick={() => setTab("picks")}>
                                Picks so far
                            </button>
                        </div>
                        <div className={styles.columns} data-tab={tab}>
                            <section className={`${styles.panel} ${styles.boardColumn}`}>
                                <Board players={players} picks={picks} college={college} onDraft={draft} />
                            </section>
                            <section className={`${styles.panel} ${styles.feedColumn}`}>
                                <PickFeed picks={picks} byKey={byKey} />
                            </section>
                        </div>
                    </>
                )}
            </div>
        </>
    );
}

export default function Simulator() {
    const { data, error } = useBoardAdminQuery();
    // Once it's loaded, the board stays as it was, so a refresh in the
    // background can't change a draft that's under way.
    const [players, setPlayers] = useState(null);
    if (!players && data?.prospects.length) setPlayers(buildPlayers(data.prospects));
    const college = useCollegeStats(players);

    return (
        <main className={`${adminStyles.frontOffice} ${styles.simulator}`}>
            <PageTitle title='Draft Simulator - The 305 Gridiron' />
            <TopBar players={players} college={college} />
            {players ? (
                <DraftRoom players={players} college={college} />
            ) : (
                <div className={styles.workspace}>
                    <div className={`${styles.panel} ${styles.notice}`}>
                        {error && <p role='alert'>{error.message}</p>}
                        {!error && !data && <p>Loading the Big Board…</p>}
                        {data?.prospects.length === 0 && (
                            <p>
                                There's no {YEAR} Big Board here yet.{" "}
                                <Link to='/admin'>Go to This week</Link>, check Josh's file and publish it,
                                then come back.
                            </p>
                        )}
                    </div>
                </div>
            )}
        </main>
    );
}
