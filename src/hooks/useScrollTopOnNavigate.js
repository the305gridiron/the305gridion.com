import { useEffect } from "react";
import { useNavigationType } from "react-router-dom";

// Starts a newly opened page at the top. Back and Forward keep the browser's
// own scroll position.
export function useScrollTopOnNavigate(key) {
    const navigationType = useNavigationType();

    useEffect(() => {
        if (navigationType !== "POP") window.scrollTo(0, 0);
    }, [key, navigationType]);
}
