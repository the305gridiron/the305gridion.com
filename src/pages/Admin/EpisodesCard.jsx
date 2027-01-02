import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { refreshEpisodes } from "@/admin/episodesAdmin";
import { EPISODES_QUERY_KEY, useEpisodesQuery } from "@/hooks/useEpisodesQuery";
import { formatEpisodeDate } from "@/utils/episodes";
import styles from "./FrontOffice.module.css";

const count = (data) => data.videos.length + (data.liveStream ? 1 : 0);

// Reads the YouTube playlist again, for when a show was added to it late.
export default function EpisodesCard() {
    const queryClient = useQueryClient();
    const { data } = useEpisodesQuery();
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const newest = data && (data.liveStream ?? data.videos[0]);

    const refresh = async () => {
        setBusy(true);
        setMessage("");
        setError("");
        try {
            const { episodes, isLive } = await refreshEpisodes();
            const added = data ? count(episodes) - count(data) : 0;
            queryClient.setQueryData(EPISODES_QUERY_KEY, episodes);
            setMessage(
                !isLive
                    ? "Episodes are up to date, but visitors may see the old list for up to half an hour."
                    : added > 0
                      ? `Done. ${added} new ${added === 1 ? "episode is" : "episodes are"} on the site.`
                      : "Done. The site matches the playlist.",
            );
        } catch (err) {
            setError(err.message);
        }
        setBusy(false);
    };

    return (
        <section>
            <h2 className={styles.sectionTitle}>Episodes</h2>
            <div className={styles.card} aria-live='polite'>
                {newest && (
                    <>
                        <h3 className={styles.cardTitle}>Newest: {newest.title}</h3>
                        <p className={styles.soft}>
                            {formatEpisodeDate(newest.publishedAt)}. {count(data)} episodes on the site.
                        </p>
                    </>
                )}
                <p className={styles.soft}>
                    New shows appear within about an hour of being added to the YouTube
                    playlist. Refresh to show them now.
                </p>
                {message && <p>{message}</p>}
                {error && <p role='alert' className={styles.error}>Nothing changed. {error}</p>}
                <button
                    type='button'
                    className={styles.secondaryBtn}
                    onClick={refresh}
                    disabled={busy}
                >
                    {busy ? "Refreshing…" : "Refresh episodes"}
                </button>
            </div>
        </section>
    );
}
