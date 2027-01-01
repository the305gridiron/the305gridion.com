import { Link } from "react-router-dom";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import styles from "./Pagination.module.css";

// Builds a compact page list like [1, "…", 4, 5, 6, "…", 12] instead of a
// button for every single page once there are a lot of them.
function getPageNumbers(currentPage, totalPages) {
    const delta = 1;
    const range = [];
    const withDots = [];
    let last;

    for (let i = 1; i <= totalPages; i++) {
        if (
            i === 1 ||
            i === totalPages ||
            (i >= currentPage - delta && i <= currentPage + delta)
        ) {
            range.push(i);
        }
    }

    range.forEach((i) => {
        if (last) {
            if (i - last === 2) {
                withDots.push(last + 1);
            } else if (i - last > 2) {
                withDots.push("…");
            }
        }
        withDots.push(i);
        last = i;
    });

    return withDots;
}

// Pass getHref when each page has its own URL: the controls become real links,
// which search engines can follow. Otherwise pass onPageChange.
function PageControl({ page, disabled, getHref, onPageChange, ...props }) {
    if (getHref && !disabled) {
        return <Link to={getHref(page)} {...props} />;
    }
    return (
        <button
            type='button'
            onClick={() => onPageChange?.(page)}
            disabled={disabled}
            {...props}
        />
    );
}

export default function Pagination({
    currentPage,
    totalPages,
    onPageChange,
    getHref,
}) {
    if (totalPages <= 1) return null;

    const control = { getHref, onPageChange };

    return (
        <nav className={styles.pagination} aria-label='Pagination'>
            <PageControl
                {...control}
                page={currentPage - 1}
                className={styles.navBtn}
                disabled={currentPage === 1}
                aria-label='Previous page'
            >
                <ChevronLeftIcon />
            </PageControl>

            {getPageNumbers(currentPage, totalPages).map((page, index) =>
                page === "…" ? (
                    <span key={`dots-${index}`} className={styles.dots}>
                        …
                    </span>
                ) : (
                    <PageControl
                        {...control}
                        key={page}
                        page={page}
                        className={`${styles.pageBtn} ${
                            page === currentPage ? styles.pageBtnActive : ""
                        }`}
                        aria-current={page === currentPage ? "page" : undefined}
                    >
                        {page}
                    </PageControl>
                ),
            )}

            <PageControl
                {...control}
                page={currentPage + 1}
                className={styles.navBtn}
                disabled={currentPage === totalPages}
                aria-label='Next page'
            >
                <ChevronRightIcon />
            </PageControl>
        </nav>
    );
}
