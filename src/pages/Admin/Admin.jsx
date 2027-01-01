import { Link, NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { PageTitle } from "@/components/layout";
import { useAuth } from "@/admin/useAuth";
import ThisWeek from "./ThisWeek";
import MockDraftsAdmin from "./MockDraftsAdmin";
import DraftResultsAdmin from "./DraftResultsAdmin";
import TimestampsAdmin from "./TimestampsAdmin";
import OldScreens from "./OldScreens";
import styles from "./FrontOffice.module.css";

const tabClass = ({ isActive }) =>
    `${styles.tab} ${isActive ? styles.tabActive : ""}`;

export default function Admin() {
    const { logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/", { replace: true });
    };

    return (
        <div className={styles.frontOffice}>
            <PageTitle title='The Front Office - The 305 Gridiron' />
            <header className={styles.topBar}>
                <h1 className={styles.siteTitle}>The Front Office</h1>
                <nav className={styles.tabs} aria-label='Admin'>
                    <NavLink to='/admin' end className={tabClass}>This week</NavLink>
                    <NavLink to='/admin/mocks' className={tabClass}>Mock drafts</NavLink>
                    <NavLink to='/admin/results' className={tabClass}>Draft results</NavLink>
                    <NavLink to='/admin/timestamps' className={tabClass}>Timestamps</NavLink>
                </nav>
            </header>

            <Routes>
                <Route index element={<ThisWeek />} />
                <Route path='mocks' element={<MockDraftsAdmin />} />
                <Route path='results' element={<DraftResultsAdmin />} />
                <Route path='timestamps' element={<TimestampsAdmin />} />
                <Route path='old' element={<OldScreens />} />
                <Route path='*' element={<Navigate to='/admin' replace />} />
            </Routes>

            <footer className={styles.footer}>
                <Link to='/admin/old'>Older screens</Link>
                <button type='button' className={styles.linkBtn} onClick={handleLogout}>
                    Log out
                </button>
            </footer>
        </div>
    );
}
