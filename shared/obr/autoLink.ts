/**
 * The automatic link between an Owlbear room and open Malice tabs.
 *
 * Browsers keep the extension's frames, embedded in Owlbear, apart from Malice
 * tabs of the same origin. Once the Director allows it, the Storage Access API
 * hands those frames a `BroadcastChannel` that does reach them, so neither side
 * has to open a window. Only pages of this origin can join the channel, and only
 * frames the Director allowed; every envelope is still validated by the bridge.
 *
 * A `BroadcastChannel` cannot carry a `MessagePort`, so `BroadcastPort` gives
 * the bridge the part of a port it uses.
 */
export const AUTO_LINK_CHANNEL = "malice-menagerie/auto-link/v1";

export type LinkMessage =
  /** Any tab: which rooms are open? */
  | { kind: "who" }
  /** A room says it is there. `boot` names this one load of the room. */
  | { kind: "room"; boot: string; roomId: string; label: string; paused: boolean; busy: boolean }
  | { kind: "gone"; boot: string }
  /** The linking tab connects. `resume` also lifts an earlier Disconnect. */
  | { kind: "join"; boot: string; sessionId: string; token: string; resume: boolean }
  | { kind: "leave"; sessionId: string }
  /** The tab in use asks the linking tab for the link, which answers when it is done sending. */
  | { kind: "claim"; tabId: string }
  | { kind: "yield"; tabId: string; linked: boolean }
  | { kind: "data"; sessionId: string; from: "room" | "tab"; body: unknown };

const TEXT_FIELDS: Record<LinkMessage["kind"], readonly string[]> = {
  who: [],
  room: ["boot", "roomId"],
  gone: ["boot"],
  join: ["boot", "sessionId", "token"],
  leave: ["sessionId"],
  claim: ["tabId"],
  yield: ["tabId"],
  data: ["sessionId", "from"],
};

export function isLinkMessage(value: unknown): value is LinkMessage {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  const kind = data["kind"];
  if (typeof kind !== "string" || !Object.hasOwn(TEXT_FIELDS, kind)) return false;
  const valid = TEXT_FIELDS[kind as LinkMessage["kind"]].every((field) => {
    const text = data[field];
    return typeof text === "string" && text.length > 0 && text.length <= 300;
  });
  if (!valid) return false;
  if (kind === "room")
    return (
      typeof data["label"] === "string" &&
      typeof data["paused"] === "boolean" &&
      typeof data["busy"] === "boolean"
    );
  if (kind === "yield") return typeof data["linked"] === "boolean";
  if (kind === "join") return typeof data["resume"] === "boolean";
  return true;
}

/** The part of a `MessagePort` that the bridge uses. */
export interface BridgePort {
  addEventListener(type: string, listener: (event: MessageEvent<unknown>) => void): void;
  removeEventListener(type: string, listener: (event: MessageEvent<unknown>) => void): void;
  postMessage(message: unknown): void;
  start(): void;
  close(): void;
}

export class BroadcastPort implements BridgePort {
  private readonly listeners = new Set<(event: MessageEvent<unknown>) => void>();
  private readonly send: (body: unknown) => void;
  private readonly onClose: () => void;
  private early: unknown[] | null = [];
  private closed = false;

  constructor(send: (body: unknown) => void, onClose: () => void = () => {}) {
    this.send = send;
    this.onClose = onClose;
  }

  addEventListener(type: string, listener: (event: MessageEvent<unknown>) => void): void {
    if (type === "message") this.listeners.add(listener);
  }

  removeEventListener(type: string, listener: (event: MessageEvent<unknown>) => void): void {
    if (type === "message") this.listeners.delete(listener);
  }

  postMessage(message: unknown): void {
    if (!this.closed) this.send(message);
  }

  start(): void {
    const waiting = this.early;
    this.early = null;
    for (const body of waiting ?? []) this.receive(body);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.listeners.clear();
    this.onClose();
  }

  /** Called by the owner of the channel for each message meant for this port. */
  receive(body: unknown): void {
    if (this.closed) return;
    if (this.early) {
      this.early.push(body);
      return;
    }
    const event = new MessageEvent("message", { data: body });
    for (const listener of this.listeners) listener(event);
  }
}
