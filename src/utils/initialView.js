// The page's own episodes, written into the HTML by
// netlify/edge-functions/episodes.js. Lets the first page show at once instead
// of a spinner. Only good for the URL the visitor landed on.
const element = document.getElementById("initial-view");
const initialUrl = window.location.pathname + window.location.search;
const initialView = element ? JSON.parse(element.textContent) : null;

export const getInitialView = ({ pathname, search }) =>
    pathname + search === initialUrl ? initialView : null;
