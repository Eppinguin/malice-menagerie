import { signal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { sourceSnapshot } from "../data.ts";
import { BookIcon, CloseIcon } from "./Icons.tsx";

/** Sibling tools by the same author, for tables playing something else. */
const TOOLS = [
  {
    title: "Nimble Nasties",
    game: "Nimble",
    blurb: "Encounter tracker and monster builder",
    href: "https://nimblenasties.pages.dev",
  },
  {
    title: "RED//OPS",
    game: "Cyberpunk RED",
    blurb: "NPC generator and encounter tracker",
    href: "https://red-ops.pages.dev",
  },
  {
    title: "Legend Ledger",
    game: "Legend in the Mist",
    blurb: "Character sheet and play companion",
    href: "https://legend-ledger.pages.dev",
  },
  {
    title: "Daggerheart Toolkit",
    game: "Daggerheart",
    blurb: "Obsidian plugin for statblocks, encounters and Fear",
    href: "https://github.com/Eppinguin/obsidian-daggerheart-toolkit",
  },
];

const LICENSE_URL = "https://www.mcdmproductions.com/draw-steel-creator-license";

const aboutOpen = signal(false);

/** The notice the Draw Steel Creator License requires, word for word. */
function LicenseNotice() {
  return (
    <>
      <p>
        Malice Menagerie is an independent product published under the{" "}
        <a class="rule-link" href={LICENSE_URL} target="_blank" rel="noreferrer">
          <span class="trademark">DRAW STEEL</span> Creator License
        </a>{" "}
        and is not affiliated with MCDM&nbsp;Productions,&nbsp;LLC.
      </p>
      <p>
        <span class="trademark">DRAW STEEL</span> © 2026 MCDM&nbsp;Productions,&nbsp;LLC.
      </p>
    </>
  );
}

/** Closes the Prep and Negotiations pages: the license asks for its notice to be
    visible without opening anything. Every other credit lives in About. */
export function Colophon() {
  return (
    <footer class="colophon">
      <LicenseNotice />
    </footer>
  );
}

function closeAbout(restoreFocus: boolean): void {
  aboutOpen.value = false;
  if (!restoreFocus) return;
  // On phones the button sits in the drawer, which has closed by now.
  const selector = window.matchMedia("(max-width: 900px)").matches
    ? ".menu-toggle"
    : ".sidebar .about-button";
  document.querySelector<HTMLButtonElement>(selector)?.focus();
}

export function AboutButton({
  collapsed = false,
  onOpen,
}: {
  collapsed?: boolean;
  onOpen?: () => void;
}) {
  const open = aboutOpen.value;
  return (
    <button
      type="button"
      class="spine-button about-button"
      aria-label="About"
      title="About, credits and more tools"
      aria-expanded={open}
      aria-controls={open ? "about-panel" : undefined}
      onClick={() => {
        onOpen?.();
        aboutOpen.value = !open;
      }}
    >
      <BookIcon />
      {!collapsed && <span>About</span>}
    </button>
  );
}

/** The app's credits and the author's other tools. Opens beside the spine, in the same place and frame as Settings. */
export function AboutPanel() {
  const open = aboutOpen.value;
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const focusTimer = setTimeout(() => panel.current?.querySelector("button")?.focus(), 0);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      closeAbout(true);
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (panel.current?.contains(target) || target.closest(".about-button")) return;
      closeAbout(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  if (!open) return null;
  return (
    <div
      id="about-panel"
      class="owlbear-panel"
      ref={panel}
      role="dialog"
      aria-labelledby="about-title"
    >
      <header class="owlbear-panel-head">
        <h2 id="about-title">About Malice Menagerie</h2>
        <button
          type="button"
          class="icon-button"
          aria-label="Close about"
          onClick={() => closeAbout(true)}
        >
          <CloseIcon />
        </button>
      </header>
      <div class="about-body">
        <div class="about-notice">
          <span class="about-mark" role="img" aria-label="Powered by Draw Steel" />
          <LicenseNotice />
        </div>
        <section class="about-tools">
          <h3>More tools for the table</h3>
          <ul class="more-tools-list">
            {TOOLS.map((tool) => (
              <li key={tool.href}>
                <a
                  href={tool.href}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => closeAbout(false)}
                >
                  <strong>{tool.title}</strong>
                  <em>{tool.game}</em>
                  <span>{tool.blurb}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <dl class="about-credits">
          <dt>Source</dt>
          <dd>
            <a
              href="https://github.com/Eppinguin/malice-menagerie"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
            , AGPL-3.0
          </dd>
          <dt>Game data</dt>
          <dd>
            <a
              href="https://github.com/SteelCompendium/data-unified"
              target="_blank"
              rel="noreferrer"
            >
              SteelCompendium
            </a>
            {sourceSnapshot.value ? (
              <>
                , snapshot <time>{sourceSnapshot.value.generatedAt.slice(0, 10)}</time>
              </>
            ) : null}
          </dd>
          <dt>Glyph font</dt>
          <dd>
            Draw Steel Glyphs, ©&nbsp;2025&nbsp;MCDM&nbsp;Productions,{" "}
            <a
              href="https://creativecommons.org/licenses/by-sa/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC&nbsp;BY-SA&nbsp;4.0
            </a>
          </dd>
        </dl>
      </div>
    </div>
  );
}
