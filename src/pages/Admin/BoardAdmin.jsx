import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { publishWorkbook, setBoardPublic } from "@/admin/timeMachineAdmin";
import { summarizeChanges } from "@/admin/workbookChanges";
import { BOARD_ADMIN_QUERY_KEY, useBoardAdminQuery } from "@/hooks/useBoardAdminQuery";
import { TIME_MACHINE_QUERY_KEY } from "@/hooks/useTimeMachineQuery";
import { WORKBOOK_QUERY_KEY, useWorkbookQuery } from "@/hooks/useWorkbookQuery";
import styles from "./FrontOffice.module.css";

const show = (value) => value ?? "blank";
const formatDate = (iso) =>
    new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
const formatTime = (time) =>
    new Date(time).toLocaleTimeString("en-US", { timeStyle: "short" });

function Changes({ changes }) {
    const { added, removed, changed, pastPlayers } = changes;
    return (
        <details className={styles.changes}>
            <summary>{summarizeChanges(changes)}</summary>
            <ul>
                {added.length > 0 && <li><strong>Added:</strong> {added.join(", ")}</li>}
                {removed.length > 0 && <li><strong>Removed:</strong> {removed.join(", ")}</li>}
                {changed.map(({ player, fields }) => (
                    <li key={player}>
                        <strong>{player}:</strong>{" "}
                        {fields
                            .map((f) =>
                                f.rewritten
                                    ? `${f.name} rewritten`
                                    : `${f.name} ${show(f.from)} to ${show(f.to)}`,
                            )
                            .join(", ")}
                    </li>
                ))}
                {(pastPlayers.added > 0 || pastPlayers.removed > 0) && (
                    <li>
                        <strong>Past drafts:</strong> {pastPlayers.added} new or edited rows,{" "}
                        {pastPlayers.removed} old rows replaced or removed
                    </li>
                )}
            </ul>
        </details>
    );
}

// Josh's workbook. Reading it changes nothing; publishing puts it on the site.
function FileCard() {
    const queryClient = useQueryClient();
    const { data, error, isFetching, dataUpdatedAt, refetch } = useWorkbookQuery();
    const [publishing, setPublishing] = useState(false);
    const [publishError, setPublishError] = useState("");

    const publish = async () => {
        setPublishing(true);
        setPublishError("");
        try {
            const { publishedAt } = await publishWorkbook(data.version);
            queryClient.setQueryData(WORKBOOK_QUERY_KEY, {
                ...data,
                upToDate: true,
                live: { fileName: data.fileName, publishedAt },
            });
            queryClient.invalidateQueries({ queryKey: TIME_MACHINE_QUERY_KEY });
            queryClient.invalidateQueries({ queryKey: BOARD_ADMIN_QUERY_KEY });
            queryClient.invalidateQueries({ queryKey: ["prospects"] });
        } catch (err) {
            setPublishError(err.message);
        }
        setPublishing(false);
    };

    const refresh = () => {
        setPublishError("");
        refetch();
    };

    // After a failed read, what was read before it isn't safe to publish.
    const file = error ? null : data;
    const hasChanges = file && !file.upToDate;
    const needsYou = error || hasChanges;

    return (
        <div className={`${styles.card} ${needsYou ? styles.attention : ""}`} aria-live='polite'>
            {error && (
                <>
                    <h3 className={styles.cardTitle}>Josh's file couldn't be used</h3>
                    <p>{error.message}</p>
                    <p className={styles.soft}>The site still shows the last published version.</p>
                </>
            )}
            {!error && !file && <p>Reading Josh's file…</p>}
            {file && (
                <>
                    <h3 className={styles.cardTitle}>
                        {hasChanges ? "Josh's file has changes" : "The site matches Josh's file"}
                    </h3>
                    {hasChanges && summarizeChanges(file.changes) && <Changes changes={file.changes} />}
                    <p className={styles.soft}>
                        {hasChanges && "Nothing goes live until you publish. "}
                        File read at {formatTime(dataUpdatedAt)}.
                        {file.live && ` Last published ${formatDate(file.live.publishedAt)}.`}
                    </p>
                </>
            )}
            {publishError && (
                <p role='alert' className={styles.error}>Not published. {publishError}</p>
            )}
            {(file || error) && (
                <div className={styles.actions}>
                    {hasChanges && (
                        <button
                            type='button'
                            className={styles.primaryBtn}
                            onClick={publish}
                            disabled={publishing || isFetching}
                        >
                            {publishing ? "Publishing…" : "Publish changes"}
                        </button>
                    )}
                    <button
                        type='button'
                        className={styles.secondaryBtn}
                        onClick={refresh}
                        disabled={publishing || isFetching}
                    >
                        {isFetching ? "Reading the file…" : "Refresh from Josh's file"}
                    </button>
                </div>
            )}
        </div>
    );
}

// Shows or hides the 2027 Big Board. Publishing Josh's file never does this.
function BoardRow({ board, loadError }) {
    const queryClient = useQueryClient();
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const change = async (isPublic) => {
        setBusy(true);
        setError("");
        try {
            await setBoardPublic(isPublic);
            await queryClient.invalidateQueries({ queryKey: BOARD_ADMIN_QUERY_KEY });
            queryClient.invalidateQueries({ queryKey: ["prospects"] });
            setConfirming(false);
        } catch (err) {
            setError(err.message);
        }
        setBusy(false);
    };

    return (
        <li className={styles.row} aria-live='polite'>
            <div className={styles.rowText}>
                <h4 className={styles.cardTitle}>2027 Big Board</h4>
                <p className={styles.soft}>
                    {loadError
                        ? loadError.message
                        : !board
                          ? "Loading…"
                          : board.isPublic
                            ? "Visitors can see it"
                            : 'Hidden. The page says "Coming soon".'}
                </p>
                {confirming && (
                    <p>
                        This shows all {board.prospects.length} players to everyone, with their
                        rankings and write-ups, and opens the simulator. Is Josh ready for that?
                    </p>
                )}
                {error && <p role='alert' className={styles.error}>Nothing changed. {error}</p>}
            </div>
            {board?.isPublic && (
                <button
                    type='button'
                    className={styles.secondaryBtn}
                    onClick={() => change(false)}
                    disabled={busy}
                >
                    {busy ? "Hiding…" : "Hide it"}
                </button>
            )}
            {board && !board.isPublic && !confirming && (
                <button
                    type='button'
                    className={styles.secondaryBtn}
                    onClick={() => setConfirming(true)}
                    disabled={board.prospects.length === 0}
                >
                    Show it
                </button>
            )}
            {board && !board.isPublic && confirming && (
                <div className={styles.actions}>
                    <button
                        type='button'
                        className={styles.primaryBtn}
                        onClick={() => change(true)}
                        disabled={busy}
                    >
                        {busy ? "Showing…" : "Yes, show it"}
                    </button>
                    <button
                        type='button'
                        className={styles.linkBtn}
                        onClick={() => setConfirming(false)}
                        disabled={busy}
                    >
                        Keep it hidden
                    </button>
                </div>
            )}
        </li>
    );
}

function StatusRow({ title, text }) {
    return (
        <li className={styles.row}>
            <div className={styles.rowText}>
                <h4 className={styles.cardTitle}>{title}</h4>
                <p className={styles.soft}>{text}</p>
            </div>
        </li>
    );
}

export default function BoardAdmin() {
    const { data: workbook, isPending } = useWorkbookQuery();
    const { data: board, error: boardError } = useBoardAdminQuery();

    const simulator = !board
        ? boardError ? "Couldn't check" : "Loading…"
        : board.isPublic
          ? "Open to visitors. It closes if you hide the Big Board."
          : "Closed while the Big Board is hidden";
    const timeMachine = workbook
        ? workbook.live ? "Visitors can see it" : "Empty until you publish"
        : isPending ? "Loading…" : "Shows the last published version";

    return (
        <div className={styles.page}>
            <div>
                <h2 className={styles.pageTitle}>Big Board data</h2>
                <p className={styles.soft}>
                    Josh's Excel file is the source. One publish updates all three places below.
                </p>
            </div>
            <FileCard />
            <section>
                <h3 className={styles.sectionTitle}>Where it shows up</h3>
                <ul className={styles.rows}>
                    <BoardRow board={board} loadError={boardError} />
                    <StatusRow title='Mock draft simulator' text={simulator} />
                    <StatusRow title='Time Machine' text={timeMachine} />
                </ul>
            </section>
        </div>
    );
}
