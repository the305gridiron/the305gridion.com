import { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useScheduleQuery } from "@/hooks/useScheduleQuery";
import { useEpisodesQuery } from "@/hooks/useEpisodesQuery";
import { gameLabel, getWeek, watchUrl } from "@/admin/gameTasks";
import { countLocalEdits } from "@/admin/localStore";
import { saveGame } from "@/admin/saveGame";
import { getYouTubeVideoId } from "@/pages/Schedule/scheduleConfig";
import BoardCard from "./BoardCard";
import EpisodesCard from "./EpisodesCard";
import FileCard from "./FileCard";
import GameEditor from "./GameEditor";
import styles from "./FrontOffice.module.css";

const OLD_TABLES = [
    "players", "transactions", "schools", "expiring_contracts", "prospect", "schedule",
];

const opponentOf = (game) => game.opponent_details?.nickname ?? "opponent";

const formatKickoff = (game) =>
    game.game_date
        ? new Date(Number(game.game_date)).toLocaleString("en-US", {
              weekday: "long",
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
          })
        : "Kickoff time not set";

// Which parts of the editor each kind of task opens.
const TASK_FIELDS = { score: ["score"], kickoff: ["kickoff"] };

function TaskCard({ task, onSave }) {
    const [picking, setPicking] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const { game, suggestion } = task;

    const applySuggestion = async () => {
        setBusy(true);
        setError("");
        try {
            await onSave(game, {
                [`${task.kind}_video_url`]: watchUrl(suggestion.videoId),
            });
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    const fields = TASK_FIELDS[task.type] ?? [task.kind];
    const isEditing = task.type !== "video" || picking || !suggestion;

    return (
        <li className={`${styles.card} ${styles.taskCard}`}>
            <h3 className={styles.cardTitle}>{task.title}</h3>
            {isEditing ? (
                <GameEditor
                    game={game}
                    fields={fields}
                    onSave={onSave}
                    onCancel={picking ? () => setPicking(false) : undefined}
                />
            ) : (
                <>
                    <p>Found: {suggestion.title}</p>
                    {error && <p role='alert' className={styles.error}>Not saved. {error}</p>}
                    <div className={styles.actions}>
                        <button
                            type='button'
                            className={styles.primaryBtn}
                            onClick={applySuggestion}
                            disabled={busy}
                        >
                            {busy ? "Saving…" : "Use this video"}
                        </button>
                        <button
                            type='button'
                            className={styles.linkBtn}
                            onClick={() => setPicking(true)}
                            disabled={busy}
                        >
                            Pick another
                        </button>
                    </div>
                </>
            )}
        </li>
    );
}

function VideoLine({ label, url, episodes }) {
    const id = getYouTubeVideoId(url);
    const title = episodes.find((episode) => episode.videoId === id)?.title;
    return (
        <li className={id ? undefined : styles.missing}>
            {id ? <Check size={16} aria-hidden='true' /> : <span aria-hidden='true'>–</span>}
            <span>
                {label}: {id ? (title ?? "added") : "none yet"}
            </span>
        </li>
    );
}

function GameCard({ heading, game, episodes, onSave }) {
    const [editing, setEditing] = useState(false);
    const home = game.location_type === "HOME";

    return (
        <section>
            <h2 className={styles.sectionTitle}>{heading}</h2>
            <div className={styles.card}>
                <h3 className={styles.cardTitle}>
                    {gameLabel(game)} {home ? "vs" : "at"} {opponentOf(game)}
                </h3>
                <p className={styles.soft}>{formatKickoff(game)}</p>
                {editing ? (
                    <GameEditor
                        game={game}
                        onSave={async (...args) => {
                            await onSave(...args);
                            setEditing(false);
                        }}
                        onCancel={() => setEditing(false)}
                    />
                ) : (
                    <>
                        {game.result && (
                            <dl className={styles.score}>
                                <dt>Dolphins</dt>
                                <dd>{game.dolphins_score}</dd>
                                <dt>{opponentOf(game)}</dt>
                                <dd>{game.opponents_score}</dd>
                            </dl>
                        )}
                        <ul className={styles.videoLines}>
                            <VideoLine label='Preview' url={game.preview_video_url} episodes={episodes} />
                            <VideoLine label='Reaction' url={game.reaction_video_url} episodes={episodes} />
                        </ul>
                        <button
                            type='button'
                            className={styles.secondaryBtn}
                            onClick={() => setEditing(true)}
                        >
                            Edit
                        </button>
                    </>
                )}
            </div>
        </section>
    );
}

export default function ThisWeek() {
    const queryClient = useQueryClient();
    const { data: schedule, isError } = useScheduleQuery();
    const { data: episodeData, isError: episodesFailed } = useEpisodesQuery();
    const [toast, setToast] = useState(null);
    const [fileNeedsYou, setFileNeedsYou] = useState(false);
    const [localEdits] = useState(() => countLocalEdits(OLD_TABLES));

    const episodes = episodeData?.videos ?? [];
    const refetch = () => queryClient.invalidateQueries({ queryKey: ["schedule"] });

    const save = async (game, changes) => {
        const before = await saveGame(game.id, changes);
        setToast({ text: `${gameLabel(game)} is live on the schedule.`, game, before });
        await refetch();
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

    if (isError && !schedule) {
        return (
            <div className={styles.column}>
                <p role='alert'>The schedule didn't load. Reload the page to try again.</p>
            </div>
        );
    }
    if (!schedule) return <div className={styles.column}><p>Loading…</p></div>;

    const { last, next, tasks } = getWeek(schedule, episodes);
    const count = tasks.length + (fileNeedsYou ? 1 : 0) + (localEdits > 0 ? 1 : 0);

    return (
        <div className={styles.column}>
            <div>
                <h2 className={styles.pageTitle}>
                    {count === 0
                        ? "You're all set"
                        : count === 1
                          ? "One thing needs you"
                          : `${count} things need you`}
                </h2>
                <p className={styles.soft}>
                    {count === 0
                        ? "Nothing to do right now."
                        : "Anything you save here goes straight to the live site."}
                </p>
                {episodesFailed && (
                    <p role='alert' className={styles.error}>
                        Your episodes didn't load, so missing videos can't be found right now.
                    </p>
                )}
            </div>

            {(tasks.length > 0 || localEdits > 0) && (
                <ul className={styles.taskList}>
                    {tasks.map((task) => (
                        <TaskCard key={task.key} task={task} onSave={save} />
                    ))}
                    {localEdits > 0 && (
                        <li className={`${styles.card} ${styles.taskCard}`}>
                            <h3 className={styles.cardTitle}>
                                {localEdits === 1
                                    ? "1 old edit was never published"
                                    : `${localEdits} old edits were never published`}
                            </h3>
                            <p>They're saved only in this browser, from the older screens.</p>
                            <Link to='/admin/old'>Open the older screens</Link>
                        </li>
                    )}
                </ul>
            )}

            <EpisodesCard />
            <FileCard onNeedsYou={setFileNeedsYou} />
            <BoardCard />

            {last && (
                <GameCard heading='Last game' game={last} episodes={episodes} onSave={save} />
            )}
            {next && (
                <GameCard heading='Next game' game={next} episodes={episodes} onSave={save} />
            )}
            <p className={styles.soft}>
                To change any other game, tap its pencil on the{" "}
                <Link to='/schedule'>schedule page</Link>.
            </p>

            {toast && (
                <div className={styles.toast} role='status'>
                    <span>{toast.text}</span>
                    {toast.before && (
                        <button type='button' className={styles.toastBtn} onClick={undo}>
                            Undo
                        </button>
                    )}
                    <button
                        type='button'
                        className={styles.toastBtn}
                        onClick={() => setToast(null)}
                    >
                        Close
                    </button>
                </div>
            )}
        </div>
    );
}
