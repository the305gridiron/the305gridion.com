import { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { saveResults } from "@/admin/draftRoomAdmin";
import { useUnsaved } from "@/admin/useUnsaved";
import { FIRST_NEW_DRAFT_YEAR } from "@/constants/years";
import { useDraftRoomAdminQuery } from "@/hooks/useDraftRoomAdminQuery";
import PickList from "./PickList";
import styles from "./FrontOffice.module.css";

const YEAR = FIRST_NEW_DRAFT_YEAR;

export default function DraftResultsAdmin() {
    const queryClient = useQueryClient();
    const { data, error: loadError } = useDraftRoomAdminQuery(YEAR);
    const [draft, setDraft] = useUnsaved(`results-${YEAR}`);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    if (loadError) {
        return <div className={styles.column}><p role='alert'>{loadError.message}</p></div>;
    }
    if (!data) return <div className={styles.column}><p>Loading…</p></div>;

    const results = draft ?? data.results;

    const save = async () => {
        setBusy(true);
        setError("");
        try {
            const saved = await saveResults(YEAR, results);
            queryClient.setQueryData(["draft_room_admin", YEAR], { ...data, results: saved });
            queryClient.invalidateQueries({ queryKey: ["draftPicks"] });
            setDraft(null);
            setMessage("Saved. Visitors see it within a minute or two.");
        } catch (err) {
            setError(err.message);
        }
        setBusy(false);
    };

    return (
        <div className={styles.column}>
            <div>
                <h2 className={styles.pageTitle}>{YEAR} draft results</h2>
                <p className={styles.soft}>
                    These are the picks Miami holds. Open one to add the player. Saving updates
                    the <Link to={`/drafts?year=${YEAR}`}>public page</Link>.
                </p>
            </div>
            <PickList
                year={YEAR}
                picks={results.picks}
                withGrades
                onChange={(picks) => {
                    setMessage("");
                    setDraft({ ...results, picks });
                }}
            />
            {error && <p role='alert' className={styles.error}>Not saved. {error}</p>}
            {message && <p role='status'>{message}</p>}
            {draft && (
                <div className={styles.saveBar}>
                    <button type='button' className={styles.primaryBtn} onClick={save} disabled={busy}>
                        {busy ? "Saving…" : "Save to the site"}
                    </button>
                    <button type='button' className={styles.linkBtn} onClick={() => setDraft(null)} disabled={busy}>
                        Discard changes
                    </button>
                </div>
            )}
        </div>
    );
}
