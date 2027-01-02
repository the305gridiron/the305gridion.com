import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { PageTitle } from "@/components/layout";
import { useAuth } from "@/admin/useAuth";
import { useAdminTasks } from "@/hooks/useAdminTasks";
import { useScrollTopOnNavigate } from "@/hooks/useScrollTopOnNavigate";
import Overview from "./Overview";
import VideosAdmin from "./VideosAdmin";
import GamesAdmin from "./GamesAdmin";
import BoardAdmin from "./BoardAdmin";
import MockDraftsAdmin from "./MockDraftsAdmin";
import DraftResultsAdmin from "./DraftResultsAdmin";
import OldScreens from "./OldScreens";
import styles from "./FrontOffice.module.css";

const linkClass = ({ isActive }) =>
    `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`;

function Shell() {
    const { logout } = useAuth();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { count, games, file } = useAdminTasks();
    useScrollTopOnNavigate(pathname);

    const handleLogout = () => {
        logout();
        navigate("/", { replace: true });
    };

    const item = (to, label, needsYou = 0) => (
        <li>
            <NavLink to={to} end className={linkClass}>
                {label}
                {needsYou > 0 && (
                    <span className={styles.badge}>
                        {needsYou}
                        <span className={styles.srOnly}> to do</span>
                    </span>
                )}
            </NavLink>
        </li>
    );

    return (
        <div className={styles.shell}>
            <h1 className={styles.siteTitle}>The Front Office</h1>
            <div className={styles.side}>
                <nav aria-label='Admin'>
                    <ul className={styles.nav}>
                        {item("/admin", "Overview", count)}
                        <li className={styles.navGroup}>Videos</li>
                        {item("/admin/videos", "Homepage videos")}
                        <li className={styles.navLater}>
                            Upload and schedule <span className={styles.laterTag}>Later</span>
                        </li>
                        <li className={styles.navGroup}>Season</li>
                        {item("/admin/schedule", "Schedule", games.length)}
                        <li className={styles.navGroup}>Draft</li>
                        {item("/admin/board", "Big Board data", file ? 1 : 0)}
                        {item("/admin/mocks", "Mock drafts")}
                        {item("/admin/results", "Draft results")}
                    </ul>
                </nav>
            </div>

            <div className={styles.content}>
                <Outlet />
            </div>

            <div className={styles.sideFooter}>
                <button type='button' className={styles.linkBtn} onClick={handleLogout}>
                    Log out
                </button>
            </div>
        </div>
    );
}

export default function Admin() {
    return (
        <div className={styles.frontOffice}>
            <PageTitle title='The Front Office - The 305 Gridiron' />
            <Routes>
                <Route element={<Shell />}>
                    <Route index element={<Overview />} />
                    <Route path='videos' element={<VideosAdmin />} />
                    <Route path='schedule' element={<GamesAdmin />} />
                    <Route path='board' element={<BoardAdmin />} />
                    <Route path='mocks' element={<MockDraftsAdmin />} />
                    <Route path='results' element={<DraftResultsAdmin />} />
                </Route>
                {/* The table editors from before. Nothing links here, but they're
                    still needed to add a new season's games. */}
                <Route
                    path='old'
                    element={
                        <>
                            <p className={styles.back}>
                                <Link to='/admin'>Back to The Front Office</Link>
                            </p>
                            <OldScreens />
                        </>
                    }
                />
                <Route path='*' element={<Navigate to='/admin' replace />} />
            </Routes>
        </div>
    );
}
