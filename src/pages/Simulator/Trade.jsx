import { useMemo, useRef, useState } from "react";
import { ArrowLeftRight, X } from "@/components/icons";
import { TEAM_NAMES } from "@/simulator/draft2027";
import { US, ourSlots } from "@/simulator/engine";
import { assetName, assetsOf, judge, offersFor, tradeOutcome, tradeText } from "@/simulator/trades";
import { playSound } from "@/sound/sound";
import adminStyles from "../Admin/FrontOffice.module.css";
import simStyles from "./Simulator.module.css";
import styles from "./Trade.module.css";

const points = (value) => Math.round(value).toLocaleString("en-US");
const TEAMS = Object.entries(TEAM_NAMES)
    .filter(([team]) => team !== US)
    .sort((a, b) => a[1].localeCompare(b[1]));

const offerText = (ids) => ids.map((id) => assetName(id).replace("No. ", "")).join(", ");

// The picks one side can trade, as buttons that switch on and off.
function Side({ title, team, assets, chosen, sum, onToggle }) {
    return (
        <div className={styles.side} role='group' aria-label={title}>
            <div className={styles.sideHead}>
                <h3>{title}</h3>
                <span><strong>{points(sum)}</strong> points</span>
            </div>
            <div className={styles.assets}>
                {assets.map(({ id, overall, year, round, origin, value }) => {
                    const from = origin && origin !== team ? origin : "";
                    return (
                        <button
                            key={id}
                            type='button'
                            aria-pressed={chosen.includes(id)}
                            aria-label={`${assetName(id)}${from ? ` from the ${TEAM_NAMES[from]}` : ""}, ${points(value)} points`}
                            onClick={() => onToggle(id)}
                        >
                            <strong>{overall ?? year}</strong>
                            <span>{from ? `${from} R${round}` : `Rd ${round}`}</span>
                            <span>{points(value)}</span>
                        </button>
                    );
                })}
                {assets.length === 0 && <p className={simStyles.soft}>No picks left to trade.</p>}
            </div>
        </div>
    );
}

// `done` is set once a trade goes through. It keeps what the window showed, since the
// picks have moved on by then.
const EMPTY = { offer: -1, give: [], get: [], isRejected: false, done: null };

// Offers for the pick we're on, and a trade of your own with any team.
export default function Trade({ picks, othersBoard, onOpenChange, onTrade, ...now }) {
    const dialogRef = useRef(null);
    const bodyRef = useRef(null);
    const made = picks.length;
    const newOffers = useMemo(
        () => (now.ourTurn ? offersFor(now.holdings, picks, othersBoard) : []),
        [now.holdings, now.ourTurn, picks, othersBoard],
    );
    const [plan, setPlan] = useState({ ...EMPTY, team: TEAMS[0][0] });
    const { team, offer, isRejected, done } = plan;
    const { holdings, ourTurn, offers } = done ?? { ...now, offers: newOffers };

    const choose = (index) => setPlan({ ...EMPTY, team, ...offers[index], offer: index });
    const open = () => {
        // A trade of your own starts with whoever picks next.
        const next = now.holdings.slots.slice(made).find((slot) => slot.team !== US)?.team ?? team;
        setPlan({ ...EMPTY, team: next, ...newOffers[0], offer: newOffers.length ? 0 : -1 });
        bodyRef.current.scrollTop = 0;
    };
    const show = () => {
        open();
        onOpenChange(true);
        dialogRef.current.showModal();
    };
    const close = () => dialogRef.current.close();
    // Any change makes it a new proposal.
    const toggle = (side) => (id) =>
        setPlan((was) => ({
            ...was,
            offer: -1,
            isRejected: false,
            [side]: was[side].includes(id) ? was[side].filter((each) => each !== id) : [...was[side], id],
        }));

    const ours = assetsOf(holdings, US, made);
    const theirs = assetsOf(holdings, team, made);
    const give = ours.filter(({ id }) => plan.give.includes(id));
    const get = theirs.filter(({ id }) => plan.get.includes(id));
    const { gives, gets, share, theyMoveDown, weMoveDown, isAccepted, likelihood, needed } = judge(give, get);
    const name = TEAM_NAMES[team];
    const most = Math.max(gives, gets, 1);

    const thisYear = (assets) => assets.filter(({ overall }) => overall).length;
    const picksLeft = ourSlots(holdings.slots).length - thisYear(give) + thisYear(get);
    const canPropose = likelihood !== "" && picksLeft > 0;

    const more = `about ${points(needed)} more ${Math.round(needed) === 1 ? "point" : "points"}`;
    let detail = `Miami offers ${Math.round(share * 100)}% of what it asks for on the chart.`;
    if (!likelihood) detail = "Choose what each side gives up.";
    else if (picksLeft < 1) detail = "Miami has to keep at least one pick in this draft.";
    else if (isRejected) detail = `The ${name} turned it down. Add ${more}, or force it.`;
    else if (!isAccepted && theyMoveDown) detail = `They'd move down, so they want extra. Add ${more} to get in range.`;
    else if (!isAccepted) detail = `Add ${more} to get in range.`;
    else if (weMoveDown && gives >= gets) detail = "Miami moves down for less than it gives up. Ask for a sweetener.";
    else if (share > 1.2) detail = `Miami gives up ${points(gives - gets)} points more than it gets.`;
    else if (needed) detail = `In range. Add ${more} to make it likely.`;

    const trade = { team, give: give.map(({ id }) => id), get: get.map(({ id }) => id) };
    const finish = (forced) => {
        playSound(forced ? "force" : "accept");
        setPlan({ ...plan, isRejected: false, done: { holdings, ourTurn, offers, forced } });
        onTrade({ ...trade, forced });
    };
    const propose = () => {
        if (isAccepted) return finish(false);
        playSound("reject");
        setPlan({ ...plan, isRejected: true });
    };
    if (done) {
        detail = `${done.forced ? `The ${name} had no say` : `The ${name} said yes`}: ${tradeText(trade)}.`;
    }

    return (
        <>
            <button type='button' className={`${adminStyles.secondaryBtn} ${styles.open}`} onClick={show}>
                <ArrowLeftRight size={16} aria-hidden='true' />
                Trade
                {newOffers.length > 0 && (
                    <span className={styles.count}>{newOffers.length} {newOffers.length === 1 ? "offer" : "offers"}</span>
                )}
            </button>
            <dialog
                ref={dialogRef}
                className={styles.dialog}
                aria-labelledby='trade-title'
                onClose={() => onOpenChange(false)}
                onClick={(event) => event.target === dialogRef.current && close()}
            >
                <div className={styles.head}>
                    <h2 id='trade-title' className={simStyles.heading}>
                        Trade: {ourTurn ? "Miami is" : `the ${TEAM_NAMES[holdings.slots[made].team]} are`} at No. {made + 1}
                    </h2>
                    <button type='button' className={styles.close} aria-label='Close' onClick={close}>
                        <X size={20} aria-hidden='true' />
                    </button>
                </div>
                <div className={styles.body} ref={bodyRef} inert={done !== null}>
                    {offers.length > 0 && (
                        <div className={styles.offers} role='group' aria-label='Offers'>
                            {offers.map((each, index) => (
                                <button
                                    key={each.team}
                                    type='button'
                                    aria-pressed={offer === index}
                                    onClick={() => choose(index)}
                                >
                                    <strong>{TEAM_NAMES[each.team]} offer</strong>
                                    <span>{offerText(each.get)}</span>
                                    <small>They want {each.target.position} {each.target.name}</small>
                                </button>
                            ))}
                            <button type='button' aria-pressed={offer === -1} onClick={() => choose(-1)}>
                                <strong>Build your own</strong>
                                <small>Any team, any picks</small>
                            </button>
                        </div>
                    )}
                    <div className={styles.builder}>
                        <label className={styles.team}>
                            Trade with
                            <select
                                value={team}
                                onChange={(event) =>
                                    setPlan({ ...EMPTY, team: event.target.value, give: plan.give })
                                }
                            >
                                {TEAMS.map(([abbr, label]) => (
                                    <option key={abbr} value={abbr}>{label}</option>
                                ))}
                            </select>
                        </label>
                        <div className={styles.sides}>
                            <Side title='Miami gives' team={US} assets={ours} chosen={plan.give} sum={gives} onToggle={toggle("give")} />
                            <Side title={`${name} give`} team={team} assets={theirs} chosen={plan.get} sum={gets} onToggle={toggle("get")} />
                        </div>
                    </div>
                </div>
                <div className={styles.foot} data-likelihood={done ? (done.forced ? "Forced" : "High") : likelihood}>
                    <div role='status'>
                        <p className={styles.verdict}>
                            {done || isRejected ? (
                                <strong className={styles.outcome}>{done ? tradeOutcome(done) : "Rejected"}</strong>
                            ) : (
                                <>Likelihood of Acceptance{likelihood && <>: <strong>{likelihood}</strong></>}</>
                            )}
                        </p>
                        <p className={simStyles.soft}>{detail}</p>
                    </div>
                    <div className={styles.bars} aria-hidden='true'>
                        <span>Miami</span><i style={{ "--fill": gives / most }} />
                        <span>{name}</span><i style={{ "--fill": gets / most }} />
                    </div>
                    {done ? (
                        <div className={styles.after}>
                            <button type='button' className={adminStyles.secondaryBtn} onClick={open}>
                                Trade again
                            </button>
                            <button type='button' className={adminStyles.primaryBtn} autoFocus onClick={close}>
                                Done
                            </button>
                        </div>
                    ) : isRejected ? (
                        <button type='button' className={`${adminStyles.secondaryBtn} ${styles.force}`} onClick={() => finish(true)}>
                            Force trade
                        </button>
                    ) : (
                        <button type='button' className={adminStyles.primaryBtn} disabled={!canPropose} onClick={propose}>
                            {offer >= 0 ? "Accept offer" : "Propose trade"}
                        </button>
                    )}
                </div>
            </dialog>
        </>
    );
}

// The trades made so far, under Miami's picks.
export function MadeTrades({ trades }) {
    if (!trades.length) return null;
    return (
        <section className={styles.made} aria-labelledby='made-trades'>
            <h2 id='made-trades'>Trades</h2>
            <ul>
                {trades.map((trade, index) => (
                    <li key={index}>
                        <strong>{TEAM_NAMES[trade.team]}:</strong>{" "}
                        {tradeText(trade).replaceAll("No. ", "No.\u00a0")}
                    </li>
                ))}
            </ul>
        </section>
    );
}
