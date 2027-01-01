import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { setBoardPublic } from "@/admin/timeMachineAdmin";
import { BOARD_ADMIN_QUERY_KEY, useBoardAdminQuery } from "@/hooks/useBoardAdminQuery";
import styles from "./FrontOffice.module.css";

// Shows or hides the 2027 Big Board. Publishing Josh's file never does this.
export default function BoardCard() {
    const queryClient = useQueryClient();
    const { data, error: loadError } = useBoardAdminQuery();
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
        <section>
            <h2 className={styles.sectionTitle}>2027 Big Board</h2>
            <div className={styles.card} aria-live='polite'>
                {!data && !loadError && <p>Loading…</p>}
                {loadError && <p className={styles.error}>{loadError.message}</p>}

                {data && (
                    <>
                        <h3 className={styles.cardTitle}>
                            {data.isPublic ? "Visitors can see it" : "Hidden from visitors"}
                        </h3>
                        <p className={styles.soft}>
                            {data.isPublic
                                ? "Publishing Josh's file updates it too."
                                : 'The page says "Coming soon". Publishing Josh\'s file won\'t change that.'}
                        </p>
                    </>
                )}
                {confirming && (
                    <p>
                        This shows all {data.prospects.length} players to everyone, with their
                        rankings and write-ups. Is Josh ready for that?
                    </p>
                )}
                {error && <p role='alert' className={styles.error}>Nothing changed. {error}</p>}

                {data?.isPublic && (
                    <button
                        type='button'
                        className={styles.secondaryBtn}
                        onClick={() => change(false)}
                        disabled={busy}
                    >
                        {busy ? "Hiding…" : "Hide it"}
                    </button>
                )}
                {data && !data.isPublic && !confirming && (
                    <button
                        type='button'
                        className={styles.secondaryBtn}
                        onClick={() => setConfirming(true)}
                        disabled={data.prospects.length === 0}
                    >
                        Show it to visitors
                    </button>
                )}
                {data && !data.isPublic && confirming && (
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
            </div>
        </section>
    );
}
