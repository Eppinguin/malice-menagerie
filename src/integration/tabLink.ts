import {
  BroadcastPort,
  isLinkMessage,
  type BridgePort,
  type LinkMessage,
} from "../../shared/obr/autoLink.ts";
import { newMessageId } from "../../shared/obr/protocol.ts";

/** An Owlbear room open in this browser that Malice can link to. */
export interface OpenRoom {
  boot: string;
  roomId: string;
  label: string;
  /** Disconnected on purpose; links again only when asked. */
  paused: boolean;
}

const LOCK = "malice-menagerie/owlbear-link";
const LAST_ROOM_KEY = "malice-menagerie/owlbear-last-room";
/** Lets every open room answer before one is picked. */
const PICK_DELAY_MS = 200;
const CLAIM_RETRY_MS = 1_000;
/** A room that reloads after a crash never said goodbye; its old self stays silent. */
const ANSWER_MS = 1_500;

/** The room this browser last linked to by itself, or "" if it never has. */
export function lastRoom(): string {
  try {
    return localStorage.getItem(LAST_ROOM_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * Malice's end of the automatic link.
 *
 * One tab holds the link at a time, guarded by a Web Lock: the one the Director
 * is using. Another tab asks for it when it gains focus, and the browser passes
 * the lock on when the linking tab closes. All tabs share the same saved
 * encounters, so it does not matter to the table which one it is.
 */
export function createTabLink(options: {
  channel: BroadcastChannel;
  locks: Pick<LockManager, "request">;
  /** False while this tab is connected, or being connected, another way. */
  canJoin: () => boolean;
  isFocused: () => boolean;
  /** The Director came to this tab while another may hold the link. */
  onClaim: () => void;
  /** Nothing was linked elsewhere after all. */
  onUnclaimed: () => void;
  /** Resolves once edits already made here have reached Owlbear. */
  settled: () => Promise<void>;
  adopt: (port: BridgePort, sessionId: string, pairingToken: string) => void;
  release: (reason: string, lost: boolean) => void;
  onRooms: (rooms: OpenRoom[]) => void;
}) {
  const { channel } = options;
  const tabId = newMessageId();
  const rooms = new Map<string, OpenRoom & { busy: boolean; seenAt: number }>();
  let current: { boot: string; roomId: string; sessionId: string; port: BroadcastPort } | null =
    null;
  let owner = false;
  let joining = false;
  let yielding = false;
  let disposed = false;
  let claiming = false;
  let chosen = "";
  let lockAttempt = 0;
  let queued: AbortController | null = null;
  let pickTimer: ReturnType<typeof setTimeout> | undefined;
  let claimTimer: ReturnType<typeof setTimeout> | undefined;
  let pruneTimer: ReturnType<typeof setTimeout> | undefined;

  function post(message: LinkMessage): void {
    if (disposed) return;
    try {
      channel.postMessage(message);
    } catch {
      /* Closing. */
    }
  }

  function publishRooms(): void {
    options.onRooms(
      [...rooms.values()].map(({ boot, roomId, label, paused }) => ({
        boot,
        roomId,
        label,
        paused,
      })),
    );
  }

  // ----- Which tab holds the link -----

  function requestLock(steal = false): void {
    const attempt = ++lockAttempt;
    queued?.abort();
    queued = steal ? null : new AbortController();
    const hold = () => {
      if (disposed || attempt !== lockAttempt) return undefined;
      owner = true;
      claiming = false;
      clearTimeout(claimTimer);
      schedulePick();
      // Held until the tab closes, or until another tab takes it over.
      return new Promise<void>(() => {});
    };
    options.locks
      .request(LOCK, steal || !queued ? { steal: true } : { signal: queued.signal }, hold)
      .catch(() => {
        if (disposed || attempt !== lockAttempt) return;
        owner = false;
        yielding = false;
        drop("Owlbear is linked to your other Malice tab.", false);
        requestLock();
      });
  }

  function claim(): void {
    clearTimeout(claimTimer);
    if (disposed || owner || !rooms.size || !options.isFocused() || !options.canJoin()) return;
    if (!claiming) options.onClaim();
    claiming = true;
    post({ kind: "claim", tabId });
    claimTimer = setTimeout(claim, CLAIM_RETRY_MS);
  }

  async function answerClaim(to: string): Promise<void> {
    // A connection made another way stays with the tab that made it.
    if (!owner || yielding || (!current && !options.canJoin())) return;
    yielding = true;
    await options.settled();
    if (disposed || !owner) return;
    const linked = current !== null;
    drop("Owlbear is linked to your other Malice tab.", false);
    post({ kind: "yield", tabId: to, linked });
    setTimeout(() => {
      // The other tab closed before it could take over.
      if (!owner || !yielding) return;
      yielding = false;
      schedulePick();
    }, CLAIM_RETRY_MS);
  }

  // ----- Which room it links to -----

  function drop(reason: string, lost: boolean): void {
    if (!current) return;
    current = null;
    options.release(reason, lost);
  }

  function schedulePick(delay = PICK_DELAY_MS): void {
    clearTimeout(pickTimer);
    pickTimer = setTimeout(pick, delay);
  }

  function pick(): void {
    if (disposed || !owner || yielding) return;
    const wanted = rooms.get(chosen);
    if (wanted) {
      chosen = "";
      join(wanted, true);
      return;
    }
    if (current || !options.canJoin()) return;
    const open = [...rooms.values()].filter((room) => !room.paused && !room.busy);
    const previous = lastRoom();
    // With several rooms open and none used before, only the Director can tell.
    const room =
      open.find((entry) => entry.roomId === previous) ??
      (new Set(open.map((entry) => entry.roomId)).size === 1 ? open[0] : undefined);
    if (room) join(room, false);
  }

  function join(room: OpenRoom, resume: boolean): void {
    const sessionId = newMessageId();
    const token = newMessageId();
    const port = new BroadcastPort(
      (body) => post({ kind: "data", sessionId, from: "tab", body }),
      () => post({ kind: "leave", sessionId }),
    );
    try {
      localStorage.setItem(LAST_ROOM_KEY, room.roomId);
    } catch {
      /* Optional. */
    }
    // Adopting closes the previous connection, which must not clear this one.
    joining = true;
    post({ kind: "join", boot: room.boot, sessionId, token, resume });
    current = { boot: room.boot, roomId: room.roomId, sessionId, port };
    try {
      options.adopt(port, sessionId, token);
    } finally {
      joining = false;
    }
  }

  function forgetRoom(boot: string): void {
    if (!rooms.delete(boot)) return;
    publishRooms();
    if (current?.boot === boot) {
      drop("The Owlbear room closed. Malice links again when you reopen it.", true);
      schedulePick();
    }
  }

  function dropSilentRooms(): void {
    clearTimeout(pruneTimer);
    const askedAt = Date.now();
    post({ kind: "who" });
    pruneTimer = setTimeout(() => {
      for (const room of rooms.values()) if (room.seenAt < askedAt) forgetRoom(room.boot);
    }, ANSWER_MS);
  }

  function handle(event: MessageEvent<unknown>): void {
    const message = event.data;
    if (!isLinkMessage(message)) return;
    switch (message.kind) {
      case "room": {
        const isNew = !rooms.has(message.boot);
        const reopened =
          isNew && [...rooms.values()].some((room) => room.roomId === message.roomId);
        const { boot, roomId, label, paused, busy } = message;
        rooms.set(boot, { boot, roomId, label, paused, busy, seenAt: Date.now() });
        publishRooms();
        if (reopened) dropSilentRooms();
        if (owner) {
          if (!current) schedulePick();
        } else if (isNew) claim();
        return;
      }
      case "gone":
        forgetRoom(message.boot);
        return;
      case "data":
        if (message.from === "room" && message.sessionId === current?.sessionId)
          current.port.receive(message.body);
        return;
      case "claim":
        void answerClaim(message.tabId);
        return;
      case "yield":
        if (message.tabId !== tabId || owner) return;
        if (!message.linked) options.onUnclaimed();
        requestLock(true);
        return;
      default:
        return;
    }
  }

  channel.addEventListener("message", handle);
  requestLock();
  post({ kind: "who" });

  return {
    /** The Director came to this tab. */
    focus(): void {
      claiming = false;
      claim();
    },
    /** The Director chose a room, including one they disconnected before. */
    choose(boot: string): void {
      chosen = boot;
      if (owner) schedulePick(0);
      else claim();
    },
    /** An explicit Disconnect: wait for the Director rather than linking again. */
    pause(): void {
      const room = current && rooms.get(current.boot);
      if (!room) return;
      room.paused = true;
      publishRooms();
    },
    /** The bridge closed, for whatever reason. */
    closed(): void {
      if (joining || !current) return;
      current = null;
      schedulePick();
    },
    dispose(): void {
      disposed = true;
      queued?.abort();
      for (const timer of [pickTimer, claimTimer, pruneTimer]) clearTimeout(timer);
      channel.removeEventListener("message", handle);
      channel.close();
    },
  };
}
