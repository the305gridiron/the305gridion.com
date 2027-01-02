import { useState, useEffect } from "react";
import { Link, NavLink } from "react-router-dom";
import Logo from "@/assets/the-305-gridiron-logo.webp";
import styles from "./Header.module.css";
import { PlaySquare, X, Menu } from "@/components/icons";
import navItems from "@/constants/navItems";
import ThemeToggle from "./ThemeToggle";

export default function Header() {
    const [drawerOpen, setDrawerOpen] = useState(false);

    useEffect(() => {
        if (drawerOpen) {
            document.body.classList.add("noScroll");
        } else {
            document.body.classList.remove("noScroll");
        }

        return () => {
            document.body.classList.remove("noScroll");
        };
    }, [drawerOpen]);

    return (
        <>
            <header className={styles.pageHeader}>
                <div className={styles.pageHeaderContainer}>
                    <figure className={styles.logo}>
                        <Link to='/'>
                            <img src={Logo} alt='The 305 Gridiron Logo' />
                        </Link>
                    </figure>

                    <ThemeToggle />

                    <button
                        className={styles.pageNavToggle}
                        onClick={() => setDrawerOpen((prev) => !prev)}
                        aria-label='Toggle menu'
                        aria-expanded={drawerOpen}
                    >
                        {drawerOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>

                    <nav
                        className={`${styles.pageNav} ${drawerOpen ? styles.open : ""}`}
                        onClick={() => setDrawerOpen(false)}
                    >
                        {navItems.map((item) => (
                            <NavLink
                                to={item.href}
                                className={styles.navLink}
                                key={item.href}
                            >
                                <item.icon size={20} /> {item.label}
                            </NavLink>
                        ))}

                        <a
                            className={styles.subscribeBtn}
                            href='https://www.youtube.com/channel/UC2FolYfTCRIBP1s3ckiPb_w?sub_confirmation=1'
                            target='_blank'
                            rel='noopener noreferrer'
                        >
                            <PlaySquare />
                            <span className={styles.subscribeBtnText}>
                                Subscribe
                            </span>
                        </a>
                    </nav>
                </div>
            </header>

            {drawerOpen && (
                <div
                    className={styles.backdrop}
                    onClick={() => setDrawerOpen(false)}
                />
            )}
        </>
    );
}