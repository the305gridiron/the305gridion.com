import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
    QueryClient,
    QueryClientProvider,
    defaultShouldDehydrateQuery,
} from "@tanstack/react-query";
import { persistQueryClient } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { EPISODES_QUERY_KEY } from "@/hooks/useEpisodesQuery";
import { startBoops } from "@/components/icons/boop";
import { startClickSounds } from "@/sound/sound";
import App from "./App.jsx";

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 1000 * 60 * 5,
            refetchOnWindowFocus: false,
        },
    },
});

const persister = createAsyncStoragePersister({
    storage: window.localStorage,
});

persistQueryClient({
    queryClient,
    persister,
    dehydrateOptions: {
        // Episodes aren't kept between visits, so a reload always shows the
        // newest list. Admin data opts out with meta: { persist: false }.
        shouldDehydrateQuery: (query) =>
            query.queryKey[0] !== EPISODES_QUERY_KEY[0] &&
            query.meta?.persist !== false &&
            defaultShouldDehydrateQuery(query),
    },
});

startBoops();
startClickSounds();

createRoot(document.getElementById("root")).render(
    <QueryClientProvider client={queryClient}>
        <StrictMode>
            <App />
            <ReactQueryDevtools initialIsOpen={false} buttonPosition='bottom-left' />
        </StrictMode>
    </QueryClientProvider>,
);
