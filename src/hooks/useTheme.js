import { useSyncExternalStore } from "react";
import { getTheme, saveTheme, subscribeToTheme } from "@/utils/theme";

export const useTheme = () => {
    const theme = useSyncExternalStore(subscribeToTheme, getTheme);
    return {
        theme,
        toggleTheme: () => saveTheme(theme === "dark" ? "light" : "dark"),
    };
};
