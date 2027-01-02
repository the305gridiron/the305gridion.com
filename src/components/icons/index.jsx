// The site's icons: Lucide's drawings (https://lucide.dev, ISC license), split into parts
// that can move. Import icons from here rather than lucide-react, and they "boop" when
// their button or link is pointed at. a to d mark the moving parts; icons.css moves them.
import "./icons.css";

const icon = (name, parts) =>
    function Icon({ size = 24, ...props }) {
        return (
            <svg
                data-icon={name}
                width={size}
                height={size}
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                aria-hidden={props["aria-label"] ? undefined : true}
                role={props["aria-label"] ? "img" : undefined}
                {...props}
            >
                {parts}
            </svg>
        );
    };

export const CalendarDays = icon(
    "schedule",
    <>
        <g className='a'>
            <path d='M8 2v4' />
            <path d='M16 2v4' />
        </g>
        <rect width='18' height='18' x='3' y='4' rx='2' />
        <path d='M3 10h18' />
        <g className='b'>
            <path d='M8 14h.01' />
            <path d='M8 18h.01' />
        </g>
        <g className='c'>
            <path d='M12 14h.01' />
            <path d='M12 18h.01' />
        </g>
        <g className='d'>
            <path d='M16 14h.01' />
            <path d='M16 18h.01' />
        </g>
    </>,
);

export const ListOrdered = icon(
    "board",
    <>
        <path className='a' d='M11 5h10' />
        <path className='b' d='M11 12h10' />
        <path className='c' d='M11 19h10' />
        <path d='M4 4h1v5' />
        <path d='M4 9h2' />
        <path d='M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02' />
    </>,
);

export const ClipboardList = icon(
    "mocks",
    <>
        <rect width='8' height='4' x='8' y='2' rx='1' />
        <path d='M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2' />
        <path className='a' d='M12 11h4' />
        <path className='b' d='M12 16h4' />
        <path d='M8 11h.01' />
        <path d='M8 16h.01' />
    </>,
);

export const History = icon(
    "history",
    <>
        <g className='a'>
            <path d='M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' />
            <path d='M3 3v5h5' />
        </g>
        <path className='b' d='M12 7v5l4 2' />
    </>,
);

export const Rewind = icon(
    "rewind",
    <>
        <path className='a' d='M12 6a2 2 0 0 0-3.414-1.414l-6 6a2 2 0 0 0 0 2.828l6 6A2 2 0 0 0 12 18z' />
        <path className='b' d='M22 6a2 2 0 0 0-3.414-1.414l-6 6a2 2 0 0 0 0 2.828l6 6A2 2 0 0 0 22 18z' />
    </>,
);

export const PlaySquare = icon(
    "subscribe",
    <>
        <rect width='18' height='18' x='3' y='3' rx='2' />
        <path className='a' d='M9 9.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997A1 1 0 0 1 9 14.996z' />
    </>,
);

export const Sun = icon(
    "sun",
    <>
        <circle className='b' cx='12' cy='12' r='4' />
        <g className='a'>
            <path d='M12 2v2' />
            <path d='M12 20v2' />
            <path d='m4.93 4.93 1.41 1.41' />
            <path d='m17.66 17.66 1.41 1.41' />
            <path d='M2 12h2' />
            <path d='M20 12h2' />
            <path d='m6.34 17.66-1.41 1.41' />
            <path d='m19.07 4.93-1.41 1.41' />
        </g>
    </>,
);

export const Moon = icon(
    "moon",
    <>
        <path className='a' d='M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401' />
    </>,
);

export const Menu = icon(
    "menu",
    <>
        <path className='a' d='M4 5h16' />
        <path className='b' d='M4 12h16' />
        <path className='c' d='M4 19h16' />
    </>,
);

export const X = icon(
    "close",
    <>
        <path className='a' d='M18 6 6 18' />
        <path className='b' d='m6 6 12 12' />
    </>,
);

export const ArrowRight = icon(
    "arrow",
    <>
        <path className='a' d='M5 12h14' />
        <path className='b' d='m12 5 7 7-7 7' />
    </>,
);

export const ArrowLeftRight = icon(
    "trade",
    <>
        <g className='a'>
            <path d='M8 3 4 7l4 4' />
            <path d='M4 7h16' />
        </g>
        <g className='b'>
            <path d='m16 21 4-4-4-4' />
            <path d='M20 17H4' />
        </g>
    </>,
);

export const Info = icon(
    "info",
    <>
        <circle cx='12' cy='12' r='10' />
        <path className='a' d='M12 16v-4' />
        <path className='b' d='M12 8h.01' />
    </>,
);

export const ChevronLeft = icon(
    "left",
    <>
        <path className='a' d='m15 18-6-6 6-6' />
    </>,
);

export const ChevronRight = icon(
    "right",
    <>
        <path className='a' d='m9 18 6-6-6-6' />
    </>,
);

export const ChevronDown = icon(
    "down",
    <>
        <path className='a' d='m6 9 6 6 6-6' />
    </>,
);

export const ChevronUp = icon(
    "up",
    <>
        <path className='a' d='m18 15-6-6-6 6' />
    </>,
);

export const MapPin = icon(
    "pin",
    <>
        <g className='a'>
            <path d='M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0' />
            <circle cx='12' cy='10' r='3' />
        </g>
    </>,
);

export const Play = icon(
    "play",
    <>
        <path className='a' d='M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z' />
    </>,
);

export const Download = icon(
    "download",
    <>
        <g className='a'>
            <path d='M12 15V3' />
            <path d='m7 10 5 5 5-5' />
        </g>
        <path className='b' d='M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' />
    </>,
);

export const ExternalLink = icon(
    "external",
    <>
        <g className='a'>
            <path d='M15 3h6v6' />
            <path d='M10 14 21 3' />
        </g>
        <path d='M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' />
    </>,
);

export const Share2 = icon(
    "share",
    <>
        <path d='m8.59 13.51 6.83 3.98' />
        <path d='m15.41 6.51-6.82 3.98' />
        <circle className='a' cx='18' cy='5' r='3' />
        <circle className='b' cx='6' cy='12' r='3' />
        <circle className='c' cx='18' cy='19' r='3' />
    </>,
);

export const Search = icon(
    "search",
    <>
        <g className='a'>
            <path d='m21 21-4.34-4.34' />
            <circle cx='11' cy='11' r='8' />
        </g>
    </>,
);

export const Plus = icon(
    "plus",
    <>
        <g className='a'>
            <path d='M5 12h14' />
            <path d='M12 5v14' />
        </g>
    </>,
);

export const Check = icon(
    "check",
    <>
        <path className='a' pathLength='1' d='M4 12l5 5L20 6' />
    </>,
);

export const Trash2 = icon(
    "trash",
    <>
        <path d='M10 11v6' />
        <path d='M14 11v6' />
        <path d='M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' />
        <g className='a'>
            <path d='M3 6h18' />
            <path d='M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' />
        </g>
    </>,
);

export const Pencil = icon(
    "pencil",
    <>
        <g className='a'>
            <path d='M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z' />
            <path d='m15 5 4 4' />
        </g>
    </>,
);

export const UploadCloud = icon(
    "upload",
    <>
        <path d='M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242' />
        <g className='a'>
            <path d='M12 13v8' />
            <path d='m8 17 4-4 4 4' />
        </g>
    </>,
);

export const Volume2 = icon(
    "soundOn",
    <>
        <path d='M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z' />
        <path className='a' d='M16 9a5 5 0 0 1 0 6' />
        <path className='b' d='M19.364 18.364a9 9 0 0 0 0-12.728' />
    </>,
);

export const VolumeX = icon(
    "soundOff",
    <>
        <path d='M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z' />
        <g className='a'>
            <path d='m16 9 6 6' />
            <path d='m22 9-6 6' />
        </g>
    </>,
);

export const Bell = icon(
    "bell",
    <>
        <g className='a'>
            <path d='M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326' />
            <path className='b' d='M10.268 21a2 2 0 0 0 3.464 0' />
        </g>
    </>,
);

export const SlidersHorizontal = icon(
    "options",
    <>
        <path d='M10 5H3' />
        <path d='M21 5h-7' />
        <path d='M8 12H3' />
        <path d='M21 12h-9' />
        <path d='M12 19H3' />
        <path d='M21 19h-5' />
        <path className='a' d='M14 3v4' />
        <path className='b' d='M8 10v4' />
        <path className='c' d='M16 17v4' />
    </>,
);
