import { useLocation, useSearchParams } from "react-router-dom";
import { ClipLoader } from "react-spinners";
import { Hero, PageTitle } from "@/components/layout";
import { HeroVideo, VideoGrid } from "@/components/media";
import { Pagination } from "@/components/ui";
import { useEpisodesQuery } from "@/hooks/useEpisodesQuery";
import { useScrollTopOnNavigate } from "@/hooks/useScrollTopOnNavigate";
import { getHomeView, homePath, homeTitle, parsePage } from "@/utils/episodes";
import { getInitialView } from "@/utils/initialView";

import styles from "./Home.module.css";

export default function Home() {
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const requestedPage = parsePage(searchParams.get("page"));
    const { data, isError } = useEpisodesQuery();

    const view = data
        ? getHomeView(data, requestedPage)
        : getInitialView(location);

    useScrollTopOnNavigate(requestedPage);

    if (!view) {
        return (
            <>
                <PageTitle title={homeTitle(requestedPage)} />
                {isError ? (
                    <div className='no-results'>
                        Episodes couldn't be loaded. Please try again shortly.
                    </div>
                ) : (
                    <div className='loading'>
                        <ClipLoader color='#007bff' size={50} />
                    </div>
                )}
            </>
        );
    }

    return (
        <>
            <PageTitle title={homeTitle(view.page)} />
            <div className={styles.homePage}>
                {view.hero ? (
                    <HeroVideo
                        key={view.hero.videoId}
                        video={view.hero}
                        isPreview
                    />
                ) : (
                    <Hero>
                        <Hero.Title>All Episodes</Hero.Title>
                    </Hero>
                )}

                <main className='container'>
                    <VideoGrid videos={view.videos} />
                    <Pagination
                        currentPage={view.page}
                        totalPages={view.totalPages}
                        getHref={homePath}
                    />
                </main>
            </div>
        </>
    );
}
