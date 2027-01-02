import { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Play, Plus } from "@/components/icons";
import { deleteMock, saveMock } from "@/admin/draftRoomAdmin";
import { today } from "@/admin/today";
import { useUnsaved } from "@/admin/useUnsaved";
import { FIRST_NEW_DRAFT_YEAR } from "@/constants/years";
import { useDraftRoomAdminQuery } from "@/hooks/useDraftRoomAdminQuery";
import PickList from "./PickList";
import { FormField } from "@/components/ui";
import styles from "./FrontOffice.module.css";

const YEAR = FIRST_NEW_DRAFT_YEAR;

// Dates have no time, so they parse as midnight UTC.
const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// A new mock starts with the picks Miami holds and no players.
const newMock = ({ results, mocks }) => ({
    version: Math.max(0, ...mocks.map((mock) => mock.version)) + 1,
    date: today(),
    published: false,
    savedAt: null,
    picks: results.picks.map((pick) => ({
        ...pick, player: null, analysis: "", draft_grade: "", draft_fit: "",
    })),
});

export default function MockDraftsAdmin() {
    const queryClient = useQueryClient();
    const { data, error: loadError } = useDraftRoomAdminQuery(YEAR);
    // The mock being edited, with isDirty once something has changed.
    const [draft, setDraft] = useUnsaved(`mock-${YEAR}`);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [confirming, setConfirming] = useState(false);

    if (loadError) {
        return <div className={styles.column}><p role='alert'>{loadError.message}</p></div>;
    }
    if (!data) return <div className={styles.column}><p>Loading…</p></div>;

    const open = (mock) => {
        setMessage("");
        setError("");
        setConfirming(false);
        setDraft(mock);
    };
    const edit = (changes) => {
        setMessage("");
        setDraft({ ...draft, ...changes, isDirty: true });
    };

    const run = async (action) => {
        setBusy(true);
        setError("");
        try {
            await action();
            queryClient.invalidateQueries({ queryKey: ["mockDrafts"] });
        } catch (err) {
            setError(err.message);
        }
        setBusy(false);
    };
    const setMocks = (mocks) =>
        queryClient.setQueryData(["draft_room_admin", YEAR], { ...data, mocks });
    const others = draft ? data.mocks.filter((mock) => mock.version !== draft.version) : [];

    const save = (published) =>
        run(async () => {
            const { isDirty: _isDirty, ...mock } = draft;
            const saved = await saveMock(YEAR, { ...mock, published });
            setMocks([...others, saved].sort((a, b) => a.version - b.version));
            setDraft(saved);
            setMessage(
                published
                    ? "Published. Visitors see it within a minute or two."
                    : "Saved. Visitors can't see it until you publish it.",
            );
        });

    const remove = () =>
        run(async () => {
            await deleteMock(YEAR, draft.version);
            setMocks(others);
            setDraft(null);
            setConfirming(false);
        });

    if (!draft) {
        return (
            <div className={styles.column}>
                <div>
                    <h2 className={styles.pageTitle}>{YEAR} mock drafts</h2>
                    <p className={styles.soft}>
                        {data.mocks.length === 0
                            ? "None yet. A new one starts with the picks Miami holds."
                            : "Open one to edit it, or start the next version."}
                    </p>
                </div>
                <ul className={styles.pickList}>
                    {data.mocks.map((mock) => (
                        <li key={mock.version} className={styles.pick}>
                            <button type='button' className={styles.pickToggle} onClick={() => open(mock)}>
                                <span className={styles.pickName}>Version {mock.version}</span>
                                <span className={styles.soft}>
                                    {formatDate(mock.date)}, {mock.published ? "published" : "not published"}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
                <div className={styles.actions}>
                    <button type='button' className={styles.primaryBtn} onClick={() => open(newMock(data))}>
                        <Plus size={16} aria-hidden='true' /> New mock draft
                    </button>
                    <Link to='/simulator' state={{ from: "/admin/mocks" }} className={styles.secondaryBtn}>
                        <Play size={16} aria-hidden='true' /> Run the draft simulator
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.column}>
            <div>
                <h2 className={styles.pageTitle}>Mock draft, version {draft.version}</h2>
                <p className={styles.soft}>
                    {draft.published ? (
                        <>
                            Published on the{" "}
                            <Link to={`/mocks?year=${YEAR}&version=${draft.version}`}>public page</Link>.
                        </>
                    ) : (
                        "Not published. Only you can see it."
                    )}
                </p>
            </div>
            <FormField label='Date shown on the site' htmlFor='mock-date'>
                <input
                    id='mock-date'
                    type='date'
                    value={draft.date}
                    onChange={(event) => edit({ date: event.target.value })}
                />
            </FormField>
            <PickList picks={draft.picks} onChange={(picks) => edit({ picks })} />
            {error && <p role='alert' className={styles.error}>Not saved. {error}</p>}
            {message && <p role='status'>{message}</p>}
            <div className={styles.saveBar}>
                {draft.published ? (
                    <>
                        <button type='button' className={styles.primaryBtn} onClick={() => save(true)} disabled={busy || !draft.isDirty}>
                            {busy ? "Saving…" : "Save to the site"}
                        </button>
                        <button type='button' className={styles.linkBtn} onClick={() => save(false)} disabled={busy}>
                            Unpublish
                        </button>
                    </>
                ) : (
                    <>
                        <button type='button' className={styles.primaryBtn} onClick={() => save(true)} disabled={busy}>
                            {busy ? "Saving…" : "Publish"}
                        </button>
                        <button type='button' className={styles.secondaryBtn} onClick={() => save(false)} disabled={busy}>
                            Save for later
                        </button>
                    </>
                )}
                <button type='button' className={styles.linkBtn} onClick={() => open(null)} disabled={busy}>
                    {draft.isDirty ? "Discard changes" : "Back to all mocks"}
                </button>
            </div>
            {draft.savedAt &&
                (confirming ? (
                    <p>
                        Delete this mock for good?{" "}
                        <button type='button' className={styles.linkBtn} onClick={remove} disabled={busy}>
                            Yes, delete it
                        </button>
                        <button type='button' className={styles.linkBtn} onClick={() => setConfirming(false)}>
                            Keep it
                        </button>
                    </p>
                ) : (
                    <p>
                        <button type='button' className={styles.linkBtn} onClick={() => setConfirming(true)}>
                            Delete this mock
                        </button>
                    </p>
                ))}
        </div>
    );
}
