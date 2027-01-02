import { useState } from "react";
import { getWeek, groupByGame } from "@/admin/gameTasks";
import { countLocalEdits } from "@/admin/localStore";
import { useEpisodesQuery } from "./useEpisodesQuery";
import { useScheduleQuery } from "./useScheduleQuery";
import { useWorkbookQuery } from "./useWorkbookQuery";

const OLD_TABLES = [
    "players", "transactions", "schools", "expiring_contracts", "prospect", "schedule",
];

// Everything in the admin that needs a person. The menu counts it, the overview
// lists it, and each page shows its own part.
export const useAdminTasks = () => {
    const { data: schedule } = useScheduleQuery();
    const { data: episodeData } = useEpisodesQuery();
    const { data: workbook, isError: fileFailed } = useWorkbookQuery();
    const [localEdits] = useState(() => countLocalEdits(OLD_TABLES));

    const { last = null, next = null, tasks = [] } = schedule
        ? getWeek(schedule, episodeData?.videos ?? [])
        : {};
    const games = groupByGame(tasks);
    const file = fileFailed || workbook?.upToDate === false;

    return {
        last,
        next,
        games,
        file,
        localEdits,
        count: games.length + (file ? 1 : 0) + (localEdits > 0 ? 1 : 0),
    };
};
