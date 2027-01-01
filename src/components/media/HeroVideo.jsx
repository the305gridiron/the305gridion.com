import { Link } from "react-router-dom";
import YoutubeEmbed from "./YoutubeEmbed";
import styles from "./HeroVideo.module.css";
import {
    episodePath,
    episodeSummary,
    formatEpisodeDate,
} from "@/utils/episodes";

export default function HeroVideo({
    video,
    titleAs = "h2",
    linkTitle = false,
    showDate = false,
    showPlayer = false,
}) {
    if (!video) return null;

    const Title = titleAs;
    const title = video.title.replace("|", "");

    return (
        <section className={styles.heroVideo}>
            <div className='container'>
                <div className={styles.videoWrapper}>
                    <YoutubeEmbed
                        videoId={video.videoId}
                        thumbnail={video.thumbnail}
                        title={video.title}
                        thumbnailStyles={{ border: 0 }}
                        autoplay={video.isLive}
                        showPlayer={showPlayer}
                    />
                </div>
                <div className={styles.videoDetails}>
                    <Title className={styles.title}>
                        {linkTitle ? (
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
                    <p className={styles.description}>
                        {episodeSummary(video)}
                    </p>
                </div>
            </div>
        </section>
    );
}
