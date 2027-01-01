import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { checkWorkbook, publishWorkbook } from "@/admin/timeMachineAdmin";
import { TIME_MACHINE_QUERY_KEY } from "@/hooks/useTimeMachineQuery";
import styles from "./FrontOffice.module.css";

const show = (value) => value ?? "blank";
const formatDate = (iso) =>
    new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

const countPlayers = (number) => `${number} player${number === 1 ? "" : "s"}`;

function summarize({ added, removed, changed, pastPlayers }) {
    const parts = [
        added.length && `${countPlayers(added.length)} added`,
        removed.length && `${countPlayers(removed.length)} removed`,
        changed.length && `${countPlayers(changed.length)} changed`,
        (pastPlayers.added || pastPlayers.removed) && "past drafts edited",
    ].filter(Boolean);
    return parts.join(", ");
}

function Changes({ changes }) {
    const { added, removed, changed, pastPlayers } = changes;
    return (
        <details className={styles.changes}>
            <summary>{summarize(changes)}</summary>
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

// Josh's workbook, which feeds the Big Board and the Time Machine. It's read
// when the screen opens; nothing goes live until someone publishes.
export default function FileCard({ onNeedsYou }) {
    const queryClient = useQueryClient();
    const [state, setState] = useState({ status: "checking" });

    const check = useCallback(async () => {
        setState({ status: "checking" });
        try {
            const result = await checkWorkbook();
            setState({ status: "checked", result });
            onNeedsYou(!result.upToDate);
        } catch (error) {
            setState({ status: "error", message: error.message });
            onNeedsYou(true);
        }
    }, [onNeedsYou]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the file once when the screen opens
        check();
    }, [check]);

    const publish = async () => {
        const { result } = state;
        setState({ status: "publishing", result });
        try {
            const { publishedAt } = await publishWorkbook(result.version);
            setState({
                status: "checked",
                result: {
                    ...result,
                    upToDate: true,
                    live: { fileName: result.fileName, publishedAt },
                },
            });
            onNeedsYou(false);
            queryClient.invalidateQueries({ queryKey: TIME_MACHINE_QUERY_KEY });
            queryClient.invalidateQueries({ queryKey: ["prospects"] });
        } catch (error) {
            setState({ status: "error", message: error.message });
        }
    };

    const { status, result, message } = state;
    const needsYou = status === "error" || (result && !result.upToDate);

    return (
        <section>
            <h2 className={styles.sectionTitle}>Josh's file</h2>
            <div className={`${styles.card} ${needsYou ? styles.taskCard : ""}`} aria-live='polite'>
                {status === "checking" && <p>Checking the file for changes…</p>}

                {status === "error" && (
                    <>
                        <h3 className={styles.cardTitle}>The file couldn't be used</h3>
                        <p>{message}</p>
                        <p className={styles.soft}>The site still shows the last published version.</p>
                    </>
                )}

                {result && (
                    <>
                        <h3 className={styles.cardTitle}>
                            {result.upToDate ? "The site matches the file" : "The file has changes to publish"}
                        </h3>
                        {!result.upToDate && !result.boardIsLive && (
                            <p>
                                Publishing puts all {result.prospects} players on the 2027 Big
                                Board for the first time.
                            </p>
                        )}
                        {!result.upToDate && result.changes && summarize(result.changes) && (
                            <Changes changes={result.changes} />
                        )}
                        <p className={styles.soft}>
                            Feeds the Big Board and the Time Machine.
                            {result.live && ` Last published ${formatDate(result.live.publishedAt)}.`}
                        </p>
                    </>
                )}

                {status !== "checking" && (
                    <div className={styles.actions}>
                        {result && !result.upToDate && (
                            <button
                                type='button'
                                className={styles.primaryBtn}
                                onClick={publish}
                                disabled={status === "publishing"}
                            >
                                {status === "publishing" ? "Publishing…" : "Publish"}
                            </button>
                        )}
                        <button
                            type='button'
                            className={styles.secondaryBtn}
                            onClick={check}
                            disabled={status === "publishing"}
                        >
                            Check again
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
}
