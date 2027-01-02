import { Link } from "react-router-dom";
import { GlassEdge } from "@/components/ui";
import ToolCard from "./ToolCard";
import YoutubeEmbed from "./YoutubeEmbed";
import { HOME_TOOLS, episodePath, formatEpisodeDate, headlineTitle } from "@/utils/episodes";
import styles from "./HeroBento.module.css";

// The homepage's first screen: the latest video's title as a headline, over the
// video and a card for each draft tool that together are as tall as it.
export default function HeroBento({ video }) {
    return (
        <section className={styles.hero}>
            <div className={`container ${styles.bento}`}>
                <header className={styles.headline}>
                    <p className={styles.label}>
                        {video.isLive ? (
                            "Live now"
                        ) : (
                            <>
                                Latest show <span>{formatEpisodeDate(video.publishedAt)}</span>
                            </>
                        )}
                    </p>
                    <h2 className={styles.title}>
                        <Link to={episodePath(video)}>{headlineTitle(video)}</Link>
                    </h2>
                </header>
                <div className={styles.video}>
                    <GlassEdge />
                    <YoutubeEmbed
                        videoId={video.videoId}
                        thumbnail={video.thumbnail}
                        title={video.title}
                        thumbnailStyles={{ border: 0 }}
                        autoplay={video.isLive}
                    />
                </div>
                {HOME_TOOLS.map((tool) => (
                    <ToolCard key={tool.path} {...tool} />
                ))}
            </div>
        </section>
    );
}
