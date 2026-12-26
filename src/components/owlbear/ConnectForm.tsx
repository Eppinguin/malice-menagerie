import { disclosureDetails } from "../../lib/disclosure.ts";
import { useEffect, useRef, useState } from "preact/hooks";
import {
  connectFromSite,
  disconnectOwlbear,
  linkOwlbearRoom,
  owlbearConnection,
  owlbearLinksItself,
  owlbearRooms,
  owlbearStore,
} from "../../integration/controller.ts";
import {
  EXTENSION_MANIFEST_PATH,
  extensionOrigin,
  owlbearRoomUrl,
  preferredExtensionAddress,
} from "../../../shared/obr/siteLink.ts";
import { toast } from "../../store.ts";

function savedConnectionField(key: string, fallback = ""): string {
  try {
    return localStorage.getItem(`malice-menagerie/owlbear-${key}`) ?? fallback;
  } catch {
    return fallback;
  }
}

function defaultManifestUrl(): string {
  const origin =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? window.location.origin
      : "https://malice-menagerie.pages.dev";
  return `${origin}${EXTENSION_MANIFEST_PATH}`;
}

/** The extension's own Connect button is the way in; a room link is the side door. */
export function OwlbearConnectForm() {
  const [room, setRoom] = useState(() => savedConnectionField("room"));
  // Left blank unless it differs from the usual address, so it reads as the option it is.
  const [extension, setExtension] = useState(() => {
    const preferred = preferredExtensionAddress(
      savedConnectionField("extension"),
      owlbearStore.value.trustedOrigins,
      window.location.origin,
    );
    return preferred === defaultManifestUrl() ? "" : preferred;
  });
  // Every link, from either side, leaves a trusted origin behind.
  const [returning] = useState(() => Boolean(room) || owlbearStore.value.trustedOrigins.length > 0);
  const [linkDefault] = useState(() => Boolean(room));
  const [copied, setCopied] = useState(false);
  const [formError, setFormError] = useState<{
    field: "room" | "extension";
    message: string;
  } | null>(null);
  const roomInputRef = useRef<HTMLInputElement>(null);
  const extensionInputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== undefined) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const typedExtension = extension.trim();
  const manifestUrl = extensionOrigin(typedExtension) ? typedExtension : defaultManifestUrl();
  const waiting = owlbearConnection.value.status === "connecting";

  // One open room links by itself. A choice is only needed after a Disconnect,
  // or when several rooms are open.
  const rooms = owlbearRooms.value;
  const choices = waiting || (rooms.length === 1 && !rooms[0]!.paused) ? [] : rooms;

  const linksItself = owlbearLinksItself.value;

  const copyManifest = async () => {
    try {
      await navigator.clipboard.writeText(manifestUrl);
      setCopied(true);
      toast("Extension manifest URL copied.");
      if (copyTimerRef.current !== undefined) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = undefined;
        setCopied(false);
      }, 2_000);
    } catch {
      toast("Could not copy automatically. Select the URL to copy it.");
    }
  };

  const connect = () => {
    const trimmedRoom = room.trim();
    if (!owlbearRoomUrl(trimmedRoom)) {
      setFormError({
        field: "room",
        message: "Paste an Owlbear Rodeo room link (https://www.owlbear.rodeo/room/…).",
      });
      roomInputRef.current?.focus();
      return;
    }
    if (typedExtension && !extensionOrigin(typedExtension)) {
      setFormError({
        field: "extension",
        message: "Enter an HTTPS address, or leave this blank for the usual one.",
      });
      extensionInputRef.current?.focus();
      return;
    }
    setFormError(null);
    try {
      localStorage.setItem("malice-menagerie/owlbear-room", trimmedRoom);
      localStorage.setItem("malice-menagerie/owlbear-extension", typedExtension);
    } catch {
      /* Remembering addresses is optional. */
    }
    connectFromSite(trimmedRoom, manifestUrl);
  };

  const errorFor = (field: "room" | "extension") =>
    formError?.field === field ? (
      <p id="owlbear-connect-error" class="owlbear-error" role="alert">
        {formError.message}
      </p>
    ) : null;

  const steps = (
    <>
      <details class="owlbear-step" {...disclosureDetails("owlbear-install", !returning)}>
        <summary>Install the extension</summary>
        <div class="owlbear-step-body">
          <p class="settings-note">
            In Owlbear Rodeo, open Extensions, choose Add Custom Extension and paste this address.
            Then enable it in your room.
          </p>
          <div class="owlbear-manifest-row">
            <code class="owlbear-origin" title={manifestUrl}>
              {manifestUrl}
            </code>
            <button
              class="secondary compact-button"
              type="button"
              onClick={() => void copyManifest()}
            >
              {copied ? "Copied" : "Copy URL"}
            </button>
          </div>
        </div>
      </details>
      <section class="owlbear-step">
        <h3>Link your room</h3>
        <p class="settings-note">
          Open the Malice extension in your room and press Link Malice, then allow it when the
          browser asks. From then on, Malice links by itself whenever both are open.
        </p>
        <p class="settings-note">
          If the button says Connect instead, this browser can't link by itself. Connect opens
          Malice in a new tab.
        </p>
      </section>
    </>
  );

  return (
    <div class="owlbear-connect">
      {waiting ? (
        <button
          class="secondary owlbear-connect-cancel"
          type="button"
          onClick={() => void disconnectOwlbear()}
        >
          Cancel connecting
        </button>
      ) : returning || linksItself ? null : (
        <p class="settings-lede">
          Send this encounter's tokens to your map, then keep Stamina, conditions and turns in sync.
        </p>
      )}
      {choices.length ? (
        <section class="owlbear-room-choice">
          <h3>{choices.length > 1 ? "Choose a room" : "Your room is open"}</h3>
          <ul class="owlbear-rooms">
            {choices.map((entry) => (
              <li key={entry.boot}>
                <span>{entry.label || "Owlbear room"}</span>
                <button
                  class="primary"
                  type="button"
                  aria-label={`Link ${entry.label || "this room"}`}
                  onClick={() => linkOwlbearRoom(entry.boot)}
                >
                  Link
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : linksItself && !waiting ? (
        <>
          <p class="settings-lede">
            Open your room in this browser and Malice links by itself. For a new room, turn on the
            Malice extension there first.
          </p>
          <details class="settings-fold" {...disclosureDetails("owlbear-setup", false)}>
            <summary>Set up again</summary>
            <div class="owlbear-connect">{steps}</div>
          </details>
        </>
      ) : (
        steps
      )}
      <details class="settings-fold" {...disclosureDetails("owlbear-room-link", linkDefault)}>
        <summary>Use a room link instead</summary>
        <form
          class="settings-fold-body"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            connect();
          }}
        >
          <label class="owlbear-field">
            <span>Room link</span>
            <input
              ref={roomInputRef}
              type="url"
              required
              value={room}
              disabled={waiting}
              spellcheck={false}
              aria-invalid={formError?.field === "room" ? "true" : undefined}
              aria-describedby={formError?.field === "room" ? "owlbear-connect-error" : undefined}
              placeholder="https://www.owlbear.rodeo/room/…"
              onInput={(event) => {
                setRoom(event.currentTarget.value);
                if (formError?.field === "room") setFormError(null);
              }}
            />
          </label>
          {errorFor("room")}
          <label class="owlbear-field">
            <span>
              Extension address <small>Optional, if self-hosted</small>
            </span>
            <input
              ref={extensionInputRef}
              type="url"
              value={extension}
              disabled={waiting}
              spellcheck={false}
              aria-invalid={formError?.field === "extension" ? "true" : undefined}
              aria-describedby={
                formError?.field === "extension" ? "owlbear-connect-error" : undefined
              }
              placeholder={defaultManifestUrl()}
              onInput={(event) => {
                setExtension(event.currentTarget.value);
                if (formError?.field === "extension") setFormError(null);
              }}
            />
          </label>
          {errorFor("extension")}
          <button class="primary" type="submit" disabled={waiting}>
            {waiting ? "Connecting…" : "Open room and connect"}
          </button>
        </form>
      </details>
    </div>
  );
}
