import { Pencil } from "@/components/icons";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/admin/useAuth";
import styles from "./AdminFab.module.css";

// The only way back into /admin from the rest of the site. Visitors never see
// it, and there's no menu link.
export default function AdminFab() {
    const { isAuthenticated } = useAuth();
    const { pathname } = useLocation();

    if (!isAuthenticated || pathname.startsWith("/admin")) return null;

    return (
        <Link to='/admin' className={styles.fab} aria-label='Open the admin'>
            <Pencil size={22} aria-hidden='true' />
            <span className={styles.label}>Admin</span>
        </Link>
    );
}
