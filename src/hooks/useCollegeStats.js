import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { loadCollegeStats, refreshCollegeStats } from "@/admin/collegeStatsAdmin";
import { fetchCollegeStats } from "@/api";

const queryKey = (isAdmin) => ["college_stats", isAdmin ? "admin" : "public"];

// The saved college seasons. Only asked for once a player is opened.
export const useCollegeStatsQuery = (isAdmin) =>
    useQuery({
        queryKey: queryKey(isAdmin),
        queryFn: isAdmin ? loadCollegeStats : fetchCollegeStats,
        staleTime: Infinity,
        retry: false,
    });

// Admin only: reads every season from the source again.
export function useCollegeStatsRefresh(seasons, players) {
    const queryClient = useQueryClient();
    const [busyYear, setBusyYear] = useState(null);
    const [refreshError, setRefreshError] = useState("");

    const refresh = async () => {
        setRefreshError("");
        try {
            const fresh = await refreshCollegeStats(seasons, players, setBusyYear);
            queryClient.setQueryData(queryKey(true), fresh);
            // The fans' page may have been opened in this tab before the load.
            queryClient.removeQueries({ queryKey: queryKey(false) });
        } catch (err) {
            setRefreshError(err.message);
            // Some seasons may have been saved before it stopped.
            queryClient.invalidateQueries({ queryKey: queryKey(true) });
        }
        setBusyYear(null);
    };

    return { refresh, refreshError, busyYear };
}
