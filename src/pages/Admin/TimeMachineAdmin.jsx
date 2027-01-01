import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, UploadCloud } from "lucide-react";
import { checkWorkbook, publishWorkbook } from "@/admin/timeMachineAdmin";
import { TIME_MACHINE_QUERY_KEY } from "@/hooks/useTimeMachineQuery";
import SavingOverlay from "./SavingOverlay";
import styles from "./Admin.module.css";

const show = (value) => value ?? "blank";
const formatDate = (iso) =>
    new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function Changes({ changes }) {
    const { added, removed, changed, pastPlayers } = changes;
    return (
        <ul>
            {added.length > 0 && <li><strong>Added:</strong> {added.join(", ")}</li>}
            {removed.length > 0 && <li><strong>Removed:</strong> {removed.join(", ")}</li>}
            {changed.map(({ player, fields }) => (
                <li key={player}>
                    <strong>{player}:</strong>{" "}
                    {fields.map((f) => `${f.name} ${show(f.from)} to ${show(f.to)}`).join(", ")}
                </li>
            ))}
            {(pastPlayers.added > 0 || pastPlayers.removed > 0) && (
                <li>
                    <strong>Past drafts:</strong> {pastPlayers.added} new or edited rows,{" "}
                    {pastPlayers.removed} old rows replaced or removed
                </li>
            )}
        </ul>
    );
}

export default function TimeMachineAdmin() {
    const queryClient = useQueryClient();
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");
    const [checked, setChecked] = useState(null);
    const [published, setPublished] = useState(null);

    const run = async (label, action) => {
        setBusy(label);
        setError("");
        try {
            await action();
        } catch (err) {
            setChecked(null);
            setError(err.message);
        } finally {
            setBusy("");
        }
    };

    const refresh = () =>
        run("Reading Josh's file…", async () => {
            setPublished(null);
            setChecked(await checkWorkbook());
        });

    const publish = () =>
        run("Publishing…", async () => {
            setPublished(await publishWorkbook(checked.version));
            setChecked(null);
            queryClient.invalidateQueries({ queryKey: TIME_MACHINE_QUERY_KEY });
        });

    return (
        <div>
            {busy && <SavingOverlay label={busy} />}

            <p>
                The Time Machine reads Josh's Excel file from Google Drive. After he saves a
                new version over the same Drive file, press Refresh to see what changed. Nothing
                goes live until you publish.
            </p>
            <button type='button' className={styles.addBtn} onClick={refresh} disabled={!!busy}>
                <RefreshCw size={14} /> Refresh
            </button>

            <div className={styles.refreshResult} aria-live='polite'>
                {error && (
                    <p role='alert'>
                        <strong>Nothing was changed on the site.</strong> {error}
                    </p>
                )}

                {published && (
                    <p>
                        <strong>Published {published.fileName}.</strong> Visitors will see it
                        within a few minutes.
                    </p>
                )}

                {checked && (
                    <>
                        <h2 className={styles.adminSubheading}>{checked.fileName}</h2>
                        <p>
                            {checked.prospects} prospects and {checked.pastPlayers.toLocaleString()}{" "}
                            past players. All {checked.checks.toLocaleString()} results match the
                            Excel file.
                            {checked.live &&
                                ` The live version is ${checked.live.fileName}, published ${formatDate(checked.live.publishedAt)}.`}
                        </p>
                        {checked.upToDate ? (
                            <p><strong>The site already matches this file.</strong></p>
                        ) : (
                            <>
                                {checked.changes ? (
                                    <Changes changes={checked.changes} />
                                ) : (
                                    <p>This will be the first version on the site.</p>
                                )}
                                <button
                                    type='button'
                                    className={styles.pushAllBtn}
                                    onClick={publish}
                                    disabled={!!busy}
                                >
                                    <UploadCloud size={14} /> Publish
                                </button>
                            </>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
