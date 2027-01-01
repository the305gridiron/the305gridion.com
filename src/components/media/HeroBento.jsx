import { Link } from "react-router-dom";
import { GlassEdge } from "@/components/ui";
import ToolCard from "./ToolCard";
import YoutubeEmbed from "./YoutubeEmbed";
import { HOME_TOOLS, episodePath } from "@/utils/episodes";
import styles from "./HeroBento.module.css";

// The homepage's first screen: the latest video's title over the video, and a
// card for each draft tool that together are as tall as both.
export default function HeroBento({ video }) {
    return (
        <section className={styles.hero}>
            <div className={`container ${styles.bento}`}>
                <article className={styles.latest}>
                    <div className={styles.titleCard}>
                        <h2 className={styles.title}>
                            <Link to={episodePath(video)}>{video.title.replace("|", "\u2022")}</Link>
                        </h2>
                    </div>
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
                </article>
                {HOME_TOOLS.map((tool) => (
                    <ToolCard key={tool.path} {...tool} />
                ))}
            </div>
        </section>
    );
}
