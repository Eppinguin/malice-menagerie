import {
  AUTO_LINK_CHANNEL,
  BroadcastPort,
  isLinkMessage,
  type BridgePort,
  type LinkMessage,
} from "../../shared/obr/autoLink.ts";
import { newMessageId } from "../../shared/obr/protocol.ts";

/** `off`: the Director has not allowed it here, or this browser cannot. */
export type RoomLinkState = "off" | "ready" | "paused";

interface StorageAccessChannels {
  BroadcastChannel?: (name: string) => BroadcastChannel;
}

/** Chrome's form of the request, ahead of the project's DOM typings. */
export function requestLinkAccess(): Promise<StorageAccessChannels | undefined> {
  const request = document.requestStorageAccess as unknown as (types: {
    BroadcastChannel: true;
  }) => Promise<StorageAccessChannels | undefined>;
  return request.call(document, { BroadcastChannel: true });
}

let supported: boolean | undefined;

/**
 * Other browsers accept the request but only share cookies, so never ask there.
 * Only a browser that can share a channel reads the option. The blank document
 * is not on screen, so this can neither prompt nor grant anything.
 */
export function supportsRoomLink(): boolean {
  if (supported !== undefined) return supported;
  supported = false;
  try {
    const blank = document.implementation.createHTMLDocument("");
    const request = blank.requestStorageAccess as unknown as (types: object) => Promise<unknown>;
    const types = {
      get BroadcastChannel() {
        supported = true;
        return true;
      },
    };
    request.call(blank, types).catch(() => {});
  } catch {
    /* No Storage Access API at all. */
  }
  return supported;
}

/** Opens the shared channel without a click, once the Director has allowed it. */
export async function openAllowedChannel(): Promise<BroadcastChannel | null> {
  if (!supportsRoomLink()) return null;
  try {
    const permission = await navigator.permissions.query({
      name: "storage-access" as PermissionName,
    });
    if (permission.state !== "granted") return null;
    const access = await requestLinkAccess();
    return access?.BroadcastChannel?.(AUTO_LINK_CHANNEL) ?? null;
  } catch {
    return null;
  }
}

/** The room's end of the automatic link. Lives in the extension background. */
export function createRoomLink(options: {
  roomId: string;
  openChannel: () => Promise<BroadcastChannel | null>;
  adopt: (port: BridgePort, sessionId: string, pairingToken: string) => void;
  /** The linked tab closed or let go. */
  onLeave: () => void;
  hasConnection: () => boolean;
  label: () => string;
  onState: () => void;
}) {
  const boot = newMessageId();
  const pausedKey = `malice-menagerie/auto-link-paused/${options.roomId}`;
  let channel: BroadcastChannel | null = null;
  let active: { sessionId: string; port: BroadcastPort } | null = null;
  let joining = false;
  let disposed = false;
  let paused = false;
  try {
    paused = localStorage.getItem(pausedKey) === "true";
  } catch {
    /* Without storage a Disconnect lasts until the room reloads. */
  }

  function post(message: LinkMessage): void {
    try {
      channel?.postMessage(message);
    } catch {
      /* Closing. */
    }
  }

  function setPaused(next: boolean): void {
    paused = next;
    try {
      if (next) localStorage.setItem(pausedKey, "true");
      else localStorage.removeItem(pausedKey);
    } catch {
      /* Optional. */
    }
  }

  function announce(): void {
    if (joining) return;
    post({
      kind: "room",
      boot,
      roomId: options.roomId,
      label: options.label().slice(0, 200),
      paused,
      busy: options.hasConnection() && !active,
    });
  }

  function handle(event: MessageEvent<unknown>): void {
    const message = event.data;
    if (!isLinkMessage(message)) return;
    switch (message.kind) {
      case "who":
        announce();
        return;
      case "join": {
        if (message.boot !== boot) return;
        if (!message.resume && (paused || (options.hasConnection() && !active))) {
          announce();
          return;
        }
        if (paused) setPaused(false);
        const { sessionId } = message;
        const port = new BroadcastPort((body) =>
          post({ kind: "data", sessionId, from: "room", body }),
        );
        // Adopting closes the previous connection, which must not clear this one.
        joining = true;
        active = { sessionId, port };
        try {
          options.adopt(port, sessionId, message.token);
        } finally {
          joining = false;
        }
        announce();
        options.onState();
        return;
      }
      case "data":
        if (message.from === "tab" && message.sessionId === active?.sessionId)
          active.port.receive(message.body);
        return;
      case "leave":
        if (message.sessionId === active?.sessionId) options.onLeave();
        return;
      default:
        return;
    }
  }

  const sayGone = () => post({ kind: "gone", boot });

  async function open(): Promise<boolean> {
    if (channel) return true;
    const opened = await options.openChannel();
    if (!opened) return false;
    if (disposed || channel) {
      opened.close();
      return !disposed;
    }
    channel = opened;
    channel.onmessage = handle;
    window.addEventListener("pagehide", sayGone);
    announce();
    options.onState();
    return true;
  }

  void open();

  return {
    get state(): RoomLinkState {
      return !channel ? "off" : paused ? "paused" : "ready";
    },
    announce,
    /** The Director pressed Link: allow it if needed, and lift an earlier Disconnect. */
    async resume(): Promise<boolean> {
      setPaused(false);
      const opened = await open();
      announce();
      options.onState();
      return opened;
    },
    /** An explicit Disconnect lasts until someone links again. */
    pause(): void {
      setPaused(true);
      announce();
    },
    /** The bridge closed. */
    released(): void {
      if (joining) return;
      active = null;
    },
    dispose(): void {
      disposed = true;
      sayGone();
      window.removeEventListener("pagehide", sayGone);
      channel?.close();
      channel = null;
      active = null;
    },
  };
}
