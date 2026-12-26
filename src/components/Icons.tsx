import type { ComponentChildren } from "preact";

/** One stroke family for every glyph in the app: 24px grid, 2px round stroke. */
type IconProps = { class?: string };

function Glyph({ class: cls, children }: IconProps & { children: ComponentChildren }) {
  return (
    <svg
      class={cls ? `icon ${cls}` : "icon"}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const PrepIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />
  </Glyph>
);

/** Run: two crossed blades. */
export const RunIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
    <path d="m13 19 6-6M16 16l4 4M19 21l2-2" />
    <path d="M14.5 6.5 18 3h3v3l-3.5 3.5" />
    <path d="m5 14 4 4M7 17l-3 3M3 19l2 2" />
  </Glyph>
);

/** Run as statblock columns. */
export const BoardIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M4 4h16v16H4zM9.5 4v16M14.5 4v16" />
  </Glyph>
);

/** Run as one list of creatures by group. */
export const ListIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M4 4h3v3H4zM11 5.5h9M4 10.5h3v3H4zM11 12h9M4 17h3v3H4zM11 18.5h9" />
  </Glyph>
);

/** Negotiate: a speech balloon with a tail — the negotiation page. */
export const NegotiateIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M20 11.5a6.5 6.5 0 0 1-6.5 6.5H9l-4.5 3.5V15A6.5 6.5 0 0 1 4 6h9.5A6.5 6.5 0 0 1 20 11.5Z" />
  </Glyph>
);

export const CollapseIcon = (p: IconProps) => (
  <Glyph {...p}>
    <rect x="3" y="4" width="18" height="16" rx="1" />
    <path d="M9 4v16" />
  </Glyph>
);

export const MenuIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </Glyph>
);

export const CloseIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Glyph>
);

export const PlusIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M12 5v14M5 12h14" />
  </Glyph>
);

export const MinusIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M5 12h14" />
  </Glyph>
);

/** Undo: an arrow curling back. */
export const UndoIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Glyph>
);

/** Redo: an arrow curling forward. */
export const RedoIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="m15 14 5-5-5-5" />
    <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
  </Glyph>
);

/** Reset: a circular counter-clockwise arrow. */
export const ResetIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </Glyph>
);

/** A box struck off in pen: a spent turn. */
export const StrikeIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M5 5.5 19 18.5" />
    <path d="M18.5 5 5.5 19" />
  </Glyph>
);

export const ExternalIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M14 4h6v6M20 4l-9 9" />
    <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </Glyph>
);

/** Native token selection and viewport location. */
export const CursorIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="m5 3 14 10-7 1-3 7-4-18Z" />
  </Glyph>
);

export const LocateIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M8 3H4v4M16 3h4v4M20 17v4h-4M8 21H4v-4" />
    <circle cx="12" cy="12" r="3" />
  </Glyph>
);

export const SearchIcon = (p: IconProps) => (
  <Glyph {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.4-4.4" />
  </Glyph>
);

export const GripIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3" />
  </Glyph>
);

export const CaretIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="m6 9 6 6 6-6" />
  </Glyph>
);

export const ChevronLeftIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="m15 6-6 6 6 6" />
  </Glyph>
);

export const EyeIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
    <circle cx="12" cy="12" r="3" />
  </Glyph>
);

export const EyeOffIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
    <path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
    <path d="M2 2l20 20" />
  </Glyph>
);

export const PencilIcon = PrepIcon;

export const CopyIcon = (p: IconProps) => (
  <Glyph {...p}>
    <rect x="9" y="9" width="12" height="12" rx="1" />
    <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
  </Glyph>
);

/** Night page: a crescent. */
export const MoonIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
  </Glyph>
);

/** Day page: a sun. */
export const SunIcon = (p: IconProps) => (
  <Glyph {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Glyph>
);

/** The device decides between day and night: its screen. */
export const SystemPageIcon = (p: IconProps) => (
  <Glyph {...p}>
    <rect x="3" y="4" width="18" height="12" rx="1.5" />
    <path d="M12 16v4M8 20h8" />
  </Glyph>
);

/** A captain's rank: two stacked chevrons. */
export const CaptainIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="m6 11 6-5 6 5" />
    <path d="m6 18 6-5 6 5" />
  </Glyph>
);

export const SettingsIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M3 7h3m6 0h9M3 17h9m6 0h3" />
    <circle cx="9" cy="7" r="3" />
    <circle cx="15" cy="17" r="3" />
  </Glyph>
);

/** Send the encounter out to the tabletop. */
export const SendIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M12 15V3m-4 4 4-4 4 4M4 14v6h16v-6" />
  </Glyph>
);

export const SyncIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M20 7a8 8 0 0 0-13-2L3 9m0-6v6h6M4 17a8 8 0 0 0 13 2l4-4m0 6v-6h-6" />
  </Glyph>
);

export const TrashIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6" />
    <path d="M10 11v6M14 11v6" />
  </Glyph>
);

/** Pitfall warning: a triangle with an exclamation mark. */
export const AlertIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </Glyph>
);

/** A d10 face on: the kite of its front face, and the edge below it to the far point. */
export const DiceIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M12 2 22 10.5v3L12 22 2 13.5v-3Z" />
    <path d="M12 2 6.5 13 12 16.5 17.5 13Z" />
    <path d="m2 13.5 4.5-.5M22 13.5l-4.5-.5M12 16.5V22" />
  </Glyph>
);

export const ShareIcon = (p: IconProps) => (
  <Glyph {...p}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
  </Glyph>
);

/** Import: arrow entering a tray/document from the left. */
export const ImportIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M15 3h4a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-4" />
    <path d="M3 12h11m-4-4 4 4-4 4" />
  </Glyph>
);

/** Export / download: downward arrow into a tray. */
export const DownloadIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M12 3v12m-4-4 4 4 4-4" />
    <path d="M4 15v5h16v-5" />
  </Glyph>
);

export const LinkIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M10 13a5 5 0 0 0 7.1 0l2.8-2.8a5 5 0 0 0-7.1-7.1L11 4.9" />
    <path d="M14 11a5 5 0 0 0-7.1 0l-2.8 2.8a5 5 0 0 0 7.1 7.1L13 19.1" />
  </Glyph>
);

export const ArrowUpIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="m6 15 6-6 6 6" />
  </Glyph>
);

export const ArrowDownIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="m6 9 6 6 6-6" />
  </Glyph>
);

export const CheckIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="m5 12 5 5L20 7" />
  </Glyph>
);

export const BookIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5Z" />
    <path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20" />
  </Glyph>
);
