import { Link } from "react-router-dom";
import { CircleAlert, CircleCheck } from "lucide-react";
import { gameLabel } from "@/admin/gameTasks";
import { summarizeChanges } from "@/admin/workbookChanges";
import { useAdminTasks } from "@/hooks/useAdminTasks";
import { useBoardAdminQuery } from "@/hooks/useBoardAdminQuery";
import { useEpisodesQuery } from "@/hooks/useEpisodesQuery";
import { useScheduleQuery } from "@/hooks/useScheduleQuery";
import { useWorkbookQuery } from "@/hooks/useWorkbookQuery";
import { formatEpisodeDate, listEpisodes } from "@/utils/episodes";
import { formatKickoff, matchup } from "./gameFormat";
import styles from "./FrontOffice.module.css";

function Row({ title, text, to, action, isTask = false }) {
    return (
        <li className={styles.row}>
            <div className={styles.rowText}>
                <h3 className={styles.cardTitle}>{title}</h3>
                <p className={styles.soft}>{text}</p>
            </div>
            <Link to={to} className={isTask ? styles.primaryBtn : styles.openLink}>
                {action}
                {!isTask && <span className={styles.srOnly}> {title}</span>}
            </Link>
        </li>
    );
}

const heading = (count) => {
    if (count === 0) return "You're all set";
    return count === 1 ? "One thing needs you" : `${count} things need you`;
};

export default function Overview() {
    const { next, games, file, localEdits, count } = useAdminTasks();
    const { isPending: scheduleLoading, isError: scheduleFailed } = useScheduleQuery();
    const { data: episodeData, isError: episodesFailed } = useEpisodesQuery();
    const { data: workbook, error: fileError, isPending: fileLoading } = useWorkbookQuery();
    const { data: board, isError: boardFailed } = useBoardAdminQuery();

    const StatusIcon = count > 0 ? CircleAlert : CircleCheck;
    const isLoading = count === 0 && (scheduleLoading || fileLoading);
    const episodes = episodeData && listEpisodes(episodeData);

    const videosLine = episodes
        ? `${episodes.length} episodes, newest from ${formatEpisodeDate(episodes[0]?.publishedAt)}`
        : episodesFailed
          ? "The video list didn't load. Missing videos can't be found right now."
          : "Loading…";
    const scheduleLine = scheduleLoading
        ? "Loading…"
        : scheduleFailed
          ? "The schedule didn't load. Reload the page to try again."
          : next
            ? `Next game: ${gameLabel(next)} ${matchup(next)}, ${formatKickoff(next)}`
            : "No games left this season";
    const boardLine = [
        board && (board.isPublic ? "Visitors can see the Big Board" : "The Big Board is hidden"),
        boardFailed && "The Big Board didn't load",
        workbook && (workbook.upToDate ? "the site matches Josh's file" : "changes waiting in Josh's file"),
        fileLoading && "checking Josh's file…",
    ]
        .filter(Boolean)
        .join(", ");

    return (
        <div className={styles.page}>
            <div className={`${styles.status} ${count > 0 ? styles.statusNeedsYou : ""}`}>
                {!isLoading && <StatusIcon size={24} aria-hidden='true' />}
                <div>
                    <h2 className={styles.statusTitle}>{isLoading ? "Checking…" : heading(count)}</h2>
                    <p className={styles.soft}>
                        {isLoading
                            ? "Looking for anything that needs you."
                            : count === 0
                              ? "Nothing to do right now."
                              : "Each one opens the place to fix it."}
                    </p>
                </div>
            </div>

            {count > 0 && (
                <ul className={`${styles.rows} ${styles.attention}`}>
                    {games.map(({ game, title }) => (
                        <Row
                            key={game.id}
                            title={title}
                            text={`${matchup(game, true)}, ${formatKickoff(game)}`}
                            to={`/admin/schedule?game=${game.id}`}
                            action='Update the game'
                            isTask
                        />
                    ))}
                    {file && (
                        <Row
                            title={fileError ? "Josh's file couldn't be used" : "Josh's file has changes"}
                            text={
                                fileError
                                    ? "The site still shows the last published version."
                                    : summarizeChanges(workbook.changes) || "Ready to publish"
                            }
                            to='/admin/board'
                            action={fileError ? "See why" : "Review them"}
                            isTask
                        />
                    )}
                    {localEdits > 0 && (
                        <Row
                            title={
                                localEdits === 1
                                    ? "1 old edit was never published"
                                    : `${localEdits} old edits were never published`
                            }
                            text="They're saved only in this browser, from the older screens."
                            to='/admin/old'
                            action='Open older screens'
                            isTask
                        />
                    )}
                </ul>
            )}

            <section>
                <h2 className={styles.sectionTitle}>What's on the site now</h2>
                <ul className={styles.rows}>
                    <Row title='Homepage videos' text={videosLine} to='/admin/videos' action='Open' />
                    <Row title='Schedule' text={scheduleLine} to='/admin/schedule' action='Open' />
                    <Row title='Big Board data' text={boardLine || "Loading…"} to='/admin/board' action='Open' />
                </ul>
            </section>
        </div>
    );
}
