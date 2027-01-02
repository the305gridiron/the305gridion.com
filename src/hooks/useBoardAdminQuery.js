import { useQuery } from "@tanstack/react-query";
import { loadBoard } from "@/admin/timeMachineAdmin";

export const BOARD_ADMIN_QUERY_KEY = ["board_admin"];

// The Big Board from Josh's file, even while visitors can't see it.
export const useBoardAdminQuery = () =>
    useQuery({
        queryKey: BOARD_ADMIN_QUERY_KEY,
        queryFn: loadBoard,
        staleTime: 0,
        gcTime: 0,
        retry: false,
        meta: { persist: false },
    });
