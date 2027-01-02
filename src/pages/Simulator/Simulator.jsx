import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Tooltip from "@mui/material/Tooltip";
import { ChevronLeft, ChevronRight, Info, SlidersHorizontal, X } from "@/components/icons";
import Logo from "@/assets/the-305-gridiron-logo.webp";
import { Footnotes, PageTitle, Switches } from "@/components/layout";
import { FormField } from "@/components/ui";
import { useAuth } from "@/admin/useAuth";
import { FIRST_NEW_DRAFT_YEAR } from "@/constants/years";
import { useBoardAdminQuery } from "@/hooks/useBoardAdminQuery";
import { useProspectsQuery } from "@/hooks/useProspectsQuery";
import { TEAM_NAMES, TEAM_NEEDS } from "@/simulator/draft2027";
import {
    SLOTS,
    US,
    buildPlayers,
    fromTeam,
    isOurTurn,
    isOver,
    ourSlots,
    pickForTeam,
    rankForOthers,
    skipToUs,
} from "@/simulator/engine";
import { applyTrades, undoOurMove } from "@/simulator/trades";
import { isSoundOn, playSound, setSound, useSound, warmSounds } from "@/sound/sound";
import { SeasonTable, StatsStatus } from "./CollegeStats";
import Result from "./Result";
import Trade, { MadeTrades } from "./Trade";
import { Difference } from "./Difference";
import adminStyles from "../Admin/FrontOffice.module.css";
import styles from "./Simulator.module.css";

const YEAR = FIRST_NEW_DRAFT_YEAR;
const PAGE_SIZE = 25;
// How long each of the other teams takes, in milliseconds. At 0 they're all done at once.
const SPEEDS = [
    { name: "Slow", delay: 600 },
    { name: "Normal", delay: 110 },
    { name: "Instant", delay: 0 },
];
const SPEED_KEY = "simulator:speed";
// With sound on, our chime lands before the other teams go on.
const AFTER_OUR_PICK = 700;
const POSITIONS = ["QB", "RB", "WR", "TE", "OT", "IOL", "EDGE", "DL", "LB", "CB", "S"];
const ROUNDS = [...new Set(SLOTS.map((slot) => slot.round))];
const TEAMS = Object.entries(TEAM_NAMES).sort((a, b) => a[1].localeCompare(b[1]));

const NOTES = [
    "The number beside each pick compares it with our rank: + went earlier, \u2212 went later, and NR isn't on our board.",
    "A finished draft gets a grade for each pick. Right at our rank is a B+, later is better and earlier is worse, and the same gap counts for more near the top. The best player left on our board is never worse than an A. NR players are graded on the outside boards' rank. The draft grade averages the picks, and early rounds count more.",
    "The other 31 teams go by what they need, the best players left on a blend of our board and outside boards, and a little luck. A team that trades up with Miami comes for one player, and takes them. Jeremiah Smith is a can't-miss talent, so only a quarterback goes before him.",
    <>
        Trades are scored on the{" "}
        <a href='https://www.nbcmiami.com/news/sports/nfl/nfl-draft-pick-trade-value-chart-breakdown/'>Jimmy Johnson chart</a>.
        A team accepts down to 90% of what it gives up, but a team that moves down has to come out
        ahead. You can force any trade a team rejects. The chart only covers one draft, so a pick next year counts as the middle
        of the next round down, and two rounds down the year after. We assume every team still has
        its own picks in those years.
    </>,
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
    <>
        College stats come from{" "}
        <a href='https://collegefootballdata.com/'>CollegeFootballData</a>. Offensive linemen
        show only their years and schools.
    </>,
];

const NEW_DRAFT = { picks: [], trades: [] };

// The draft in progress, kept in this browser. A new file from Josh can rename or
// drop a player, and then the draft can't be picked up again.
function readDraft(storageKey, byKey) {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        // Before trades, a draft was saved as just its picks.
        const { picks, trades } = Array.isArray(saved) ? { picks: saved, trades: [] } : saved;
        const isUsable =
            Array.isArray(picks) &&
            picks.length <= SLOTS.length &&
            new Set(picks).size === picks.length &&
            picks.every((key) => byKey.has(key)) &&
            trades.every(({ at }) => at <= picks.length) &&
            applyTrades(trades) !== null;
        return isUsable ? { picks, trades } : NEW_DRAFT;
    } catch {
        return NEW_DRAFT;
    }
}

// Where the numbers come from, out of the draft's way.
function Notes({ players, isAdmin }) {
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
                {isAdmin && players && <StatsStatus players={players} />}
            </dialog>
        </>
    );
}

function TopBar({ players, isAdmin }) {
    const { state } = useLocation();
    return (
        <header className={styles.topBar}>
            <Link to='/' className={styles.logo}>
                <img src={Logo} alt='The 305 Gridiron Logo' />
            </Link>
            <h1>{YEAR} Draft Simulator</h1>
            <Notes players={players} isAdmin={isAdmin} />
            <Switches />
            <Tooltip title='Back to Mock Drafts'>
                <Link to={state?.from ?? "/mocks"} className={`${styles.topLink} ${styles.close}`}>
                    <X size={22} aria-hidden='true' />
                </Link>
            </Tooltip>
        </header>
    );
}

// Miami's picks in a scores-style bar, filling in as the draft goes.
function OurPicks({ picks, slots, byKey, hasStarted }) {
    const listRef = useRef(null);
    const [canScroll, setCanScroll] = useState({ back: false, on: false });
    const ours = ourSlots(slots);
    const nextSlot = ours.find((slot) => slot.overall > picks.length);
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
                {ours.map((slot) => {
                    const player = byKey.get(picks[slot.overall - 1]);
                    const isNext = slot === nextSlot;
                    const status = hasStarted && isOurTurn(picks, slots) ? "On the clock" : "Up next";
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

function Board({ players, picks, canDraft, isAdmin, onDraft }) {
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("");
    const [limit, setLimit] = useState(PAGE_SIZE);
    const [openKey, setOpenKey] = useState(null);
    const scrollerRef = useRef(null);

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
                                        <SeasonTable player={player} isAdmin={isAdmin} />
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
function PickFeed({ picks, slots, byKey, hasStarted }) {
    const [team, setTeam] = useState("");
    const [chosen, setChosen] = useState(null);
    const listRef = useRef(null);

    // The list follows the draft. A round you choose stays up until the next one starts.
    const currentRound = (SLOTS[picks.length] ?? SLOTS.at(-1)).round;
    const round = chosen?.during === currentRound ? chosen.round : currentRound;
    const rows = slots.filter((slot) => (team ? slot.team === team : slot.round === round));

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
                            isNow ? (hasStarted ? "On the clock" : "Up first") : "No pick yet",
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

// What you hear as the picks come in. Undo, start over and trades play their own.
function usePickSounds(picks, slots, over, ourTurn) {
    const heard = useRef(picks.length);

    useEffect(warmSounds, []);

    useEffect(() => {
        const before = heard.current;
        heard.current = picks.length;
        if (picks.length <= before) return;
        if (over) {
            playSound("done");
            return;
        }
        const weJustPicked = slots[before].team === US;
        if (weJustPicked) playSound("draft");
        if (ourTurn) {
            const timer = setTimeout(() => playSound("clock"), weJustPicked ? AFTER_OUR_PICK : 220);
            return () => clearTimeout(timer);
        }
        if (weJustPicked) return;
        const nextOurs = ourSlots(slots).find((slot) => slot.overall > picks.length);
        const wait = nextOurs ? nextOurs.overall - picks.length : SLOTS.length;
        playSound("tick", { near: Math.max(0, 1 - wait / 32) });
    }, [picks, slots, over, ourTurn]);
}

const readSpeed = () => {
    try {
        return SPEEDS.find(({ name }) => name === localStorage.getItem(SPEED_KEY)) ?? SPEEDS[1];
    } catch {
        return SPEEDS[1];
    }
};

// A label and a row of buttons, one of them on.
function Choice({ label, options, value, onChange, ...rest }) {
    return (
        <div className={styles.choice} role='group' aria-label={label} {...rest}>
            <span aria-hidden='true'>{label}</span>
            <div>
                {options.map((option) => (
                    <button
                        key={option}
                        type='button'
                        aria-pressed={option === value}
                        onClick={() => onChange(option)}
                    >
                        {option}
                    </button>
                ))}
            </div>
        </div>
    );
}

// Opens over the blurred board before a draft, which can't begin until Start draft is
// pressed. Once it has, the Options button opens it again for the same choices.
function StartWindow({ hasStarted, isOpen, opener, speed, onSpeed, onStart, onClose }) {
    const dialogRef = useRef(null);
    const mainRef = useRef(null);
    const { state } = useLocation();
    const { soundOn } = useSound();
    const isShown = isOpen || !hasStarted;

    useEffect(() => {
        if (!isShown) {
            dialogRef.current.close();
        } else if (!dialogRef.current.open) {
            dialogRef.current.showModal();
            mainRef.current.focus();
        }
    }, [isShown]);

    return (
        <dialog
            ref={dialogRef}
            className={styles.startWindow}
            aria-labelledby='start-title'
            onCancel={(event) => {
                event.preventDefault();
                if (hasStarted) onClose();
            }}
            onClick={(event) => hasStarted && event.target === dialogRef.current && onClose()}
            // Some browsers close it on a second Escape anyway.
            onClose={() => (hasStarted ? onClose() : dialogRef.current.showModal())}
        >
            <div className={styles.startHead}>
                <h2 id='start-title'>{hasStarted ? "Options" : `The ${YEAR} draft is ready`}</h2>
                {hasStarted ? (
                    <button type='button' className={styles.startClose} aria-label='Close' onClick={onClose}>
                        <X size={20} />
                    </button>
                ) : (
                    <Link to={state?.from ?? "/mocks"} className={styles.startClose} aria-label='Leave the simulator'>
                        <X size={20} />
                    </Link>
                )}
            </div>
            <div className={styles.startBody}>
                <p>{hasStarted ? "The draft is paused while this is open." : `${opener} first. Ready when you are.`}</p>
                <Choice
                    label='Sound'
                    options={["Off", "On"]}
                    value={soundOn ? "On" : "Off"}
                    onChange={(option) => setSound(option === "On")}
                    data-own-sound
                />
                <Choice
                    label='Pick speed'
                    options={SPEEDS.map(({ name }) => name)}
                    value={speed.name}
                    onChange={(option) => onSpeed(SPEEDS.find(({ name }) => name === option))}
                />
                <button
                    ref={mainRef}
                    type='button'
                    className={`${adminStyles.primaryBtn} ${styles.startMain}`}
                    onClick={hasStarted ? onClose : onStart}
                >
                    {hasStarted ? "Done" : "Start draft"}
                </button>
            </div>
        </dialog>
    );
}

function DraftRoom({ players, isAdmin }) {
    const byKey = useMemo(() => new Map(players.map((player) => [player.key, player])), [players]);
    const othersBoard = useMemo(() => rankForOthers(players), [players]);
    // The same for fans and admins, so logging in or out doesn't lose a draft.
    const storageKey = `simulator:${YEAR}`;
    const [{ picks, trades }, setDraft] = useState(() => readDraft(storageKey, byKey));
    const holdings = useMemo(() => applyTrades(trades), [trades]);
    const { slots } = holdings;
    // A draft that was under way picks up where it left off.
    const [hasStarted, setHasStarted] = useState(picks.length > 0 || trades.length > 0);
    const [speed, setSpeed] = useState(readSpeed);
    const [isChoosing, setIsChoosing] = useState(false);
    const [isTrading, setIsTrading] = useState(false);
    const [tab, setTab] = useState("board");
    const [showBoard, setShowBoard] = useState(false);
    const clockRef = useRef(null);

    const over = isOver(picks);
    const ourTurn = hasStarted && isOurTurn(picks, slots);
    const slot = slots[picks.length];
    const nextOurs = ourSlots(slots).find((ours) => ours.overall > picks.length);

    usePickSounds(picks, slots, over, ourTurn);

    useEffect(() => {
        try {
            localStorage.setItem(storageKey, JSON.stringify({ picks, trades }));
        } catch {
            // Without storage, a reload starts over.
        }
    }, [storageKey, picks, trades]);

    // After a trade the draft waits, so there's time to make another.
    const isWaiting = !over && !ourTurn && trades.at(-1)?.at === picks.length;
    const pickOnce = () =>
        setDraft({ picks: [...picks, pickForTeam(picks, othersBoard, slots)], trades });

    // The other teams pick one at a time until we're up. They wait during a trade.
    useEffect(() => {
        if (!hasStarted || over || ourTurn || isChoosing || isTrading || isWaiting) return;
        const isAfterOurs = slots[picks.length - 1]?.team === US;
        const wait = isAfterOurs && isSoundOn() ? AFTER_OUR_PICK : speed.delay;
        const timer = setTimeout(
            () =>
                setDraft({
                    picks: speed.delay
                        ? [...picks, pickForTeam(picks, othersBoard, slots)]
                        : skipToUs(picks, othersBoard, slots),
                    trades,
                }),
            speed.delay ? wait : 0,
        );
        return () => clearTimeout(timer);
    }, [picks, trades, slots, hasStarted, over, ourTurn, isChoosing, isTrading, isWaiting, othersBoard, speed]);

    const draft = (key) => {
        const next = [...picks, key];
        const isLast = !ourSlots(slots).some((ours) => ours.overall > next.length);
        setDraft({ picks: isLast ? skipToUs(next, othersBoard, slots) : next, trades });
        // The button that was pressed is gone, so go on from who's picking.
        clockRef.current.focus({ preventScroll: true });
        window.scrollTo(0, 0);
    };
    const skip = () => {
        setDraft({ picks: skipToUs(picks, othersBoard, slots), trades });
        clockRef.current.focus({ preventScroll: true });
    };
    const resume = () => {
        pickOnce();
        clockRef.current.focus({ preventScroll: true });
    };
    // A finished draft opens on its results.
    const goBack = (next) => {
        playSound("undo");
        setShowBoard(false);
        setDraft({ picks: next.picks, trades: next.trades });
    };
    const startOver = () => {
        goBack(NEW_DRAFT);
        setHasStarted(false);
    };
    const closeOptions = () => {
        setIsChoosing(false);
        // After Start draft there's no button to go back to, so go on from who's picking.
        if (document.activeElement === document.body) clockRef.current.focus({ preventScroll: true });
    };
    const changeSpeed = (next) => {
        setSpeed(next);
        try {
            localStorage.setItem(SPEED_KEY, next.name);
        } catch {
            // The choice still holds until the page is reloaded.
        }
    };
    const start = () => {
        setHasStarted(true);
        if (isOurTurn(picks, slots)) playSound("clock");
    };
    const undone = undoOurMove({ picks, trades });
    const trade = (next) => {
        setDraft({ picks, trades: [...trades, { ...next, at: picks.length }] });
    };

    const opener = slots[0].team === US ? "Miami picks" : `The ${TEAM_NAMES[slots[0].team]} pick`;
    let title = `The ${TEAM_NAMES[slot?.team]} are picking at No. ${slot?.overall}`;
    let detail = nextOurs
        ? `Round ${slot?.round}. We're up again at No. ${nextOurs.overall}.`
        : `Round ${slot?.round}. Miami has no picks left.`;
    if (!hasStarted) {
        title = `The ${YEAR} draft is ready`;
        detail = `${opener} first.`;
    } else if (over) {
        title = "The draft is over";
        detail = "Share your picks, or start over and try again.";
    } else if (isWaiting) {
        title = `The ${TEAM_NAMES[slot.team]} are up at No. ${slot.overall}`;
        detail = "The draft is paused. Make another trade, or continue.";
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
                <div className={styles.clockText} aria-live={!hasStarted || ourTurn || over || isWaiting ? "polite" : "off"}>
                    <h2 ref={clockRef} tabIndex={-1}>{title}</h2>
                    <p className={styles.soft}>{detail}</p>
                </div>
                {hasStarted && !over && (
                    <button
                        type='button'
                        className={`${adminStyles.secondaryBtn} ${styles.optionsBtn}`}
                        onClick={() => setIsChoosing(true)}
                    >
                        <SlidersHorizontal size={16} />
                        <span>Options</span>
                    </button>
                )}
                <div className={styles.clockActions}>
                    {hasStarted && !over && (
                        <Trade
                            picks={picks}
                            holdings={holdings}
                            othersBoard={othersBoard}
                            ourTurn={ourTurn}
                            onOpenChange={setIsTrading}
                            onTrade={trade}
                        />
                    )}
                    {hasStarted && !over && !ourTurn && (
                        <button
                            type='button'
                            className={adminStyles.primaryBtn}
                            onClick={isWaiting ? resume : skip}
                        >
                            {isWaiting ? "Continue draft" : nextOurs ? "Skip to our pick" : "Skip to the end"}
                        </button>
                    )}
                    {hasStarted && (
                        <>
                            <button
                                type='button'
                                className={adminStyles.secondaryBtn}
                                disabled={!undone.undid}
                                onClick={() => goBack(undone)}
                            >
                                Undo last {undone.undid || "pick"}
                            </button>
                            <button type='button' className={adminStyles.secondaryBtn} onClick={startOver}>
                                Start over
                            </button>
                        </>
                    )}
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

            <StartWindow
                hasStarted={hasStarted}
                isOpen={isChoosing}
                opener={opener}
                speed={speed}
                onSpeed={changeSpeed}
                onStart={start}
                onClose={closeOptions}
            />

            <OurPicks picks={picks} slots={slots} byKey={byKey} hasStarted={hasStarted} />
            <MadeTrades trades={trades} />

            <div className={styles.workspace}>
                {/* Hidden rather than removed, so it remembers that it was saved. */}
                {over && (
                    <div hidden={showBoard} className={styles.resultWrap}>
                        <Result
                            picks={picks}
                            trades={trades}
                            slots={slots}
                            players={players}
                            byKey={byKey}
                            isAdmin={isAdmin}
                        />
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
                                <Board
                                    players={players}
                                    picks={picks}
                                    canDraft={ourTurn}
                                    isAdmin={isAdmin}
                                    onDraft={draft}
                                />
                            </section>
                            <section className={`${styles.panel} ${styles.feedColumn}`}>
                                <PickFeed picks={picks} slots={slots} byKey={byKey} hasStarted={hasStarted} />
                            </section>
                        </div>
                    </>
                )}
            </div>
        </>
    );
}

function SimulatorPage({ prospects, error, isAdmin = false, isExpired = false }) {
    // Once it's loaded, the board stays as it was, so a refresh in the
    // background can't change a draft that's under way.
    const [players, setPlayers] = useState(null);
    if (!players && prospects?.length) setPlayers(buildPlayers(prospects));

    return (
        <main className={`${adminStyles.frontOffice} ${styles.simulator}`}>
            <PageTitle title={`${YEAR} Dolphins Mock Draft Simulator - The 305 Gridiron`} />
            <TopBar players={players} isAdmin={isAdmin} />
            {isExpired && (
                <p role='status' className={styles.loggedOut}>
                    You've been logged out, so this is what fans see.{" "}
                    <Link to='/login' state={{ from: { pathname: "/simulator" } }}>Log in again</Link>
                </p>
            )}
            {players ? (
                <DraftRoom players={players} isAdmin={isAdmin} />
            ) : (
                <div className={styles.workspace}>
                    <div className={`${styles.panel} ${styles.notice}`}>
                        {error && <p role='alert'>{error.message}</p>}
                        {!error && !prospects && <p>Loading the Big Board…</p>}
                        {prospects?.length === 0 &&
                            (isAdmin ? (
                                <p>
                                    There's no {YEAR} Big Board here yet.{" "}
                                    <Link to='/admin/board'>Go to Big Board data</Link>, publish
                                    Josh's file, then come back.
                                </p>
                            ) : (
                                <p>
                                    The simulator is closed while we work on our Big Board. Check
                                    back soon, or <Link to='/mocks'>see our mock drafts</Link>.
                                </p>
                            ))}
                    </div>
                </div>
            )}
        </main>
    );
}

// For fans: no login, and it only reads what's already public.
function FanSimulator({ isExpired }) {
    const { data, error } = useProspectsQuery(YEAR);
    return <SimulatorPage prospects={data} error={error} isExpired={isExpired} />;
}

// Once you're logged in, it also saves mocks, loads college stats and works while the
// Big Board is hidden from visitors. The server checks the login for all of that.
function AdminSimulator() {
    const { data, error } = useBoardAdminQuery();
    return <SimulatorPage prospects={data?.prospects} error={error} isAdmin />;
}

export default function Simulator() {
    const { isAuthenticated, isLoading, isExpired } = useAuth();
    if (isLoading) return <SimulatorPage />;
    return isAuthenticated ? <AdminSimulator /> : <FanSimulator isExpired={isExpired} />;
}
