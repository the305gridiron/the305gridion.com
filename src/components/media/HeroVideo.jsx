import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { GlassEdge } from "@/components/ui";
import YoutubeEmbed from "./YoutubeEmbed";
import styles from "./HeroVideo.module.css";
import {
    episodePath,
    episodeSummary,
    formatEpisodeDate,
} from "@/utils/episodes";

// Shows only as much of the description as fits beside the video, however long
// it is. Once the text sits below the video, the stylesheet's own limit applies.
function useFittedSummary(enabled) {
    const videoRef = useRef(null);
    const detailsRef = useRef(null);
    const summaryRef = useRef(null);

    useEffect(() => {
        if (!enabled) return;

        const fit = () => {
            const video = videoRef.current;
            const details = detailsRef.current;
            const summary = summaryRef.current;
            const isBeside = details.offsetLeft > video.offsetLeft;
            if (!isBeside) {
                summary.style.removeProperty("--summary-lines");
                return;
            }

            // Everything in the column except the summary: title, gaps, link.
            const last = details.lastElementChild;
            const others =
                last.offsetTop +
                last.offsetHeight -
                details.firstElementChild.offsetTop -
                summary.offsetHeight;
            const lineHeight = parseFloat(getComputedStyle(summary).lineHeight);
            const lines = Math.floor((video.offsetHeight - others) / lineHeight);
            summary.style.setProperty("--summary-lines", Math.max(2, lines));
        };

        const observer = new ResizeObserver(fit);
        observer.observe(videoRef.current);
        observer.observe(detailsRef.current.firstElementChild);
        return () => observer.disconnect();
    }, [enabled]);

    return { videoRef, detailsRef, summaryRef };
}

// isPreview is the homepage version: the title links to the episode's page, and
// so does a "Read more" after the part of the description that fits.
export default function HeroVideo({
    video,
    titleAs = "h2",
    isPreview = false,
    showDate = false,
    showPlayer = false,
}) {
    const { videoRef, detailsRef, summaryRef } = useFittedSummary(
        isPreview && Boolean(video),
    );

    if (!video) return null;

    const Title = titleAs;
    const title = video.title.replace("|", "");

    return (
        <section className={styles.heroVideo}>
            <div className={`container ${isPreview ? "" : styles.flow}`}>
                <div className={styles.videoWrapper} ref={videoRef}>
                    <GlassEdge />
                    <YoutubeEmbed
                        videoId={video.videoId}
                        thumbnail={video.thumbnail}
                        title={video.title}
                        thumbnailStyles={{ border: 0 }}
                        autoplay={video.isLive}
                        showPlayer={showPlayer}
                    />
                </div>
                <div className={styles.videoDetails} ref={detailsRef}>
                    <Title className={styles.title}>
                        {isPreview ? (
                            <Link to={episodePath(video)}>{title}</Link>
                        ) : (
                            title
                        )}
                    </Title>
                    {showDate && video.publishedAt && (
                        <p className={styles.date}>
                            {formatEpisodeDate(video.publishedAt)}
                        </p>
                    )}
                    <p
                        className={`${styles.description} ${isPreview ? styles.summary : ""}`}
                        ref={summaryRef}
                    >
                        {episodeSummary(video)}
                    </p>
                    {isPreview && (
                        <Link
                            className={styles.readMore}
                            to={episodePath(video)}
                            aria-label={`Read more about ${title}`}
                        >
                            Read more <ArrowRight size={16} aria-hidden='true' />
                        </Link>
                    )}
                </div>
            </div>
        </section>
    );
}
