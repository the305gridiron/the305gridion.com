import { CalendarDays, ClipboardList, History, ListOrdered, Rewind } from "@/components/icons";

// The main site menu, in order. Both the header and the footer read this list,
// so adding a page here puts it in both places.
const navItems = [
    { label: "Schedule", icon: CalendarDays, href: "/schedule" },
    { label: "Big Board", icon: ListOrdered, href: "/prospects" },
    { label: "Mock Drafts", icon: ClipboardList, href: "/mocks" },
    { label: "Draft Results", icon: History, href: "/drafts" },
    { label: "Time Machine", icon: Rewind, href: "/time-machine" },
];

export default navItems;
