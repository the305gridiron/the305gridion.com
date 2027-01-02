import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown } from "@/components/icons";
import { FormField } from "@/components/ui";
import { gameLabel, isIncomplete } from "@/admin/gameTasks";
import { saveGame } from "@/admin/saveGame";
import { useAdminTasks } from "@/hooks/useAdminTasks";
import { useEpisodesQuery } from "@/hooks/useEpisodesQuery";
import { useScheduleQuery } from "@/hooks/useScheduleQuery";
import GameEditor from "./GameEditor";
import { formatKickoff, matchup } from "./gameFormat";
import styles from "./FrontOffice.module.css";

function VideoMark({ label, url }) {
    return (
        <span className={`${styles.videoMark} ${url ? styles.hasVideo : styles.soft}`}>
            {url ? <Check size={16} aria-hidden='true' /> : null}
            {url ? label : `No ${label.toLowerCase()}`}
        </span>
    );
}

function GameRow({ game, task, isOpen, onToggle, onSave }) {
    const rowRef = useRef(null);
    const openedByLink = useRef(isOpen);
    const videos = [game.preview_video_url, game.reaction_video_url].filter(Boolean).length;

    // A link from the overview opens one game, which can be down the page.
    useEffect(() => {
        if (openedByLink.current) rowRef.current.scrollIntoView({ block: "center" });
    }, []);

    return (
        <li ref={rowRef} className={`${styles.game} ${task ? styles.needsYou : ""}`}>
            <h3 className={styles.gameHeading}>
                <button
                    type='button'
                    className={styles.gameToggle}
                    onClick={onToggle}
                    aria-expanded={isOpen}
                >
                    <span className={styles.gameWeek}>{gameLabel(game)}</span>
                    <span>
                        <span className={styles.gameName}>{matchup(game)}</span>
                        <span className={styles.gameDate}>{formatKickoff(game)}</span>
                    </span>
                    <span className={styles.gameScore}>
                        {game.result
                            ? `${game.dolphins_score}-${game.opponents_score}`
                            : "No score"}
                        <span className={styles.videoCount}>{videos} of 2 videos</span>
                    </span>
                    <VideoMark label='Preview' url={game.preview_video_url} />
                    <VideoMark label='Reaction' url={game.reaction_video_url} />
                    <ChevronDown
                        size={18}
                        aria-hidden='true'
                        className={isOpen ? styles.arrowOpen : undefined}
                    />
                </button>
            </h3>
            {isOpen && (
                <div className={styles.gameBody}>
                    {task && <p>{task.title}.</p>}
                    <GameEditor
                        game={game}
                        suggestions={task?.suggestions}
                        onSave={onSave}
                        onCancel={onToggle}
                    />
                </div>
            )}
        </li>
    );
}

// Every game of a season, newest first, edited in place.
export default function GamesAdmin() {
    const queryClient = useQueryClient();
    const [params, setParams] = useSearchParams();
    const { data: schedule, isError } = useScheduleQuery();
    const { isPending: episodesLoading, isError: episodesFailed } = useEpisodesQuery();
    const { last, next, games: tasks } = useAdminTasks();
    const [pickedYear, setPickedYear] = useState(null);
    const [onlyMissing, setOnlyMissing] = useState(false);
    const [toast, setToast] = useState(null);

    if (isError && !schedule) {
        return <p role='alert'>The schedule didn't load. Reload the page to try again.</p>;
    }
    // The editor fills in the videos it's given when it opens, so they come first.
    if (!schedule || episodesLoading) return <p>Loading…</p>;

    const openId = Number(params.get("game")) || null;
    const setOpen = (id) => setParams(id ? { game: id } : {}, { replace: true });
    const taskFor = (game) => tasks.find((task) => task.game.id === game.id);

    const played = schedule.filter((game) => !game.is_bye_week);
    const years = [...new Set(played.map((game) => game.year))].sort((a, b) => b - a);
    const year =
        pickedYear ??
        played.find((game) => game.id === openId)?.year ??
        (next ?? last)?.year ??
        years[0];
    const games = played
        .filter((game) => game.year === year)
        .filter((game) => !onlyMissing || isIncomplete(game) || taskFor(game))
        .sort(
            (a, b) =>
                (a.season_type === "PRE") - (b.season_type === "PRE") || b.week - a.week,
        );

    const refetch = () => queryClient.invalidateQueries({ queryKey: ["schedule"] });

    const save = async (game, changes) => {
        const before = await saveGame(game.id, changes);
        setToast({ text: `${gameLabel(game)} is live on the schedule.`, game, before });
        await refetch();
        setOpen(null);
    };

    const undo = async () => {
        const { game, before } = toast;
        setToast({ text: "Undoing…" });
        try {
            await saveGame(game.id, before);
            await refetch();
            setToast({ text: `${gameLabel(game)} is back to how it was.` });
        } catch (error) {
            setToast({ text: `Couldn't undo. ${error.message}`, game, before });
        }
    };

    return (
        <div className={styles.page}>
            <div>
                <h2 className={styles.pageTitle}>{year} schedule</h2>
                <p className={styles.soft}>
                    Open a game to change its score, videos or kickoff. Saving updates the live site.
                </p>
                {episodesFailed && (
                    <p role='alert' className={styles.error}>
                        Your episodes didn't load, so missing videos can't be found right now.
                    </p>
                )}
            </div>

            <div className={styles.toolbar}>
                <div className={styles.actions} role='group' aria-label='Games to show'>
                    {[["All games", false], ["Missing something", true]].map(([label, value]) => (
                        <button
                            key={label}
                            type='button'
                            className={onlyMissing === value ? styles.primaryBtn : styles.secondaryBtn}
                            aria-pressed={onlyMissing === value}
                            onClick={() => setOnlyMissing(value)}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                {years.length > 1 && (
                    <FormField label='Season' htmlFor='admin-season' isSelect>
                        <select
                            id='admin-season'
                            value={year}
                            onChange={(event) => {
                                setPickedYear(Number(event.target.value));
                                setOpen(null);
                            }}
                        >
                            {years.map((option) => <option key={option}>{option}</option>)}
                        </select>
                    </FormField>
                )}
            </div>

            {games.length === 0 ? (
                <p>Nothing is missing.</p>
            ) : (
                <ul className={styles.rows}>
                    {games.map((game) => (
                        <GameRow
                            key={game.id}
                            game={game}
                            task={taskFor(game)}
                            isOpen={game.id === openId}
                            onToggle={() => setOpen(game.id === openId ? null : game.id)}
                            onSave={save}
                        />
                    ))}
                </ul>
            )}

            {toast && (
                <div className={styles.toast} role='status'>
                    <span>{toast.text}</span>
                    {toast.before && (
                        <button type='button' className={styles.toastBtn} onClick={undo}>
                            Undo
                        </button>
                    )}
                    <button type='button' className={styles.toastBtn} onClick={() => setToast(null)}>
                        Close
                    </button>
                </div>
            )}
        </div>
    );
}
