import { useState } from "react";
import { Trash2, ChevronDown } from "@/components/icons";
import { clearAllLocalData } from "@/admin/localStore";
import PlayersAdmin from "./PlayersAdmin";
import TransactionsAdmin from "./TransactionsAdmin";
import SchoolsAdmin from "./SchoolsAdmin";
import ExpiringContractsAdmin from "./ExpiringContractsAdmin";
import ProspectsAdmin from "./ProspectsAdmin";
import ScheduleAdmin from "./ScheduleAdmin";
import styles from "./Admin.module.css";

// The table editors from before the weekly screen. Kept for jobs it doesn't do,
// such as adding a new season's games or signed UDFAs.
const TABS = [
    { key: "players", label: "Players", Component: PlayersAdmin },
    { key: "transactions", label: "Transactions", Component: TransactionsAdmin },
    { key: "schools", label: "Schools", Component: SchoolsAdmin },
    { key: "expiring_contracts", label: "Expiring Contracts", Component: ExpiringContractsAdmin },
    { key: "prospects", entity: "prospect", label: "Prospects", Component: ProspectsAdmin },
    { key: "schedule", label: "Schedule", Component: ScheduleAdmin },
];

export default function OldScreens() {
    const [activeTab, setActiveTab] = useState("players");
    const { Component: ActiveComponent, entity = activeTab } = TABS.find((tab) => tab.key === activeTab);

    const handleResetLocal = () => {
        if (
            !window.confirm(
                `Discard all local ${activeTab} edits and revert to what Xano returns? This can't be undone.`,
            )
        ) {
            return;
        }
        clearAllLocalData(entity);
        window.location.reload();
    };

    return (
        // These have no dark styles, so they stay light in both modes.
        <div className={styles.lightPage} data-theme='light'>
            <div className={styles.adminContainer}>
                <div className={styles.tabRow}>
                    <div className={styles.tabSelectWrap}>
                        <select
                            className={styles.tabSelect}
                            value={activeTab}
                            onChange={(e) => setActiveTab(e.target.value)}
                        >
                            {TABS.map((tab) => (
                                <option key={tab.key} value={tab.key}>
                                    {tab.label}
                                </option>
                            ))}
                        </select>
                        <ChevronDown size={16} className={styles.tabSelectCaret} />
                    </div>

                    <div className={styles.headerActions}>
                        <button
                            className={styles.resetBtn}
                            onClick={handleResetLocal}
                        >
                            <Trash2 size={14} /> Clear Edits
                        </button>
                    </div>
                </div>

                <ActiveComponent />
            </div>
        </div>
    );
}
