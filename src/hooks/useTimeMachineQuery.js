import { useQuery } from "@tanstack/react-query";
import { fetchTimeMachine } from "../api";

export const TIME_MACHINE_QUERY_KEY = ["time_machine"];

export const useTimeMachineQuery = () => {
    return useQuery({
        queryKey: TIME_MACHINE_QUERY_KEY,
        queryFn: fetchTimeMachine,
    });
};
