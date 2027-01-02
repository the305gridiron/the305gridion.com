import { useQuery } from "@tanstack/react-query";
import { checkWorkbook } from "@/admin/timeMachineAdmin";

export const WORKBOOK_QUERY_KEY = ["workbook_check"];

// Reads Josh's file and compares it with the site. Nothing goes live from this.
export const useWorkbookQuery = () =>
    useQuery({
        queryKey: WORKBOOK_QUERY_KEY,
        queryFn: checkWorkbook,
        retry: false,
        meta: { persist: false },
    });
