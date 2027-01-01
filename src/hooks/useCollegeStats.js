import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { loadCollegeStats, refreshCollegeStats } from "@/admin/collegeStatsAdmin";

const QUERY_KEY = ["college_stats"];

// The saved college seasons, and a way to read them again from the source.
export function useCollegeStats(players) {
    const queryClient = useQueryClient();
    const { data, error } = useQuery({
        queryKey: QUERY_KEY,
        queryFn: loadCollegeStats,
        staleTime: Infinity,
        retry: false,
    });
    const [busyYear, setBusyYear] = useState(null);
    const [refreshError, setRefreshError] = useState("");

    const refresh = async () => {
        setRefreshError("");
        try {
            const fresh = await refreshCollegeStats(data.seasons, players, setBusyYear);
            queryClient.setQueryData(QUERY_KEY, fresh);
        } catch (err) {
            setRefreshError(err.message);
            // Some seasons may have been saved before it stopped.
            queryClient.invalidateQueries({ queryKey: QUERY_KEY });
        }
        setBusyYear(null);
    };

    return { data, error: error?.message ?? "", refresh, refreshError, busyYear };
}
