import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BridgePort } from "../../../shared/obr/autoLink.ts";
import { createRoomLink } from "../../../obr/src/roomLink.ts";
import { createTabLink, type OpenRoom } from "../tabLink.ts";

/** Both real ends over a real BroadcastChannel; only the lock manager is a stand-in. */
class Locks {
  private holder: { reject: (error: Error) => void } | null = null;
  private queue: Array<() => void> = [];
  request(_name: string, options: LockOptions, callback: () => Promise<void> | undefined) {
    return new Promise<void>((_resolve, reject) => {
      const entry = { reject };
      const take = () => {
        this.holder = entry;
        void callback();
      };
      if (options.steal) {
        this.holder?.reject(new Error("stolen"));
        take();
        return;
      }
      options.signal?.addEventListener("abort", () => {
        this.queue = this.queue.filter((waiting) => waiting !== take);
        reject(new Error("aborted"));
      });
      if (this.holder) this.queue.push(take);
      else take();
    });
  }
  tabClosed() {
    this.holder = null;
    this.queue.shift()?.();
  }
}

let name = 0;
let locks: Locks;
let cleanup: Array<() => void> = [];
const until = (check: () => void) => vi.waitFor(check, { timeout: 4_000, interval: 10 });

beforeEach(() => {
  name += 1;
  locks = new Locks();
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
  vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
});
afterEach(() => {
  for (const stop of cleanup.splice(0)) stop();
  vi.unstubAllGlobals();
});

const channel = () => new BroadcastChannel(`tab-link-test-${name}`);

function openRoom(roomId = "room") {
  const received: unknown[] = [];
  let port: BridgePort | null = null;
  const release = () => {
    port?.close();
    port = null;
    link.released();
    link.announce();
  };
  const link = createRoomLink({
    roomId,
    openChannel: async () => channel(),
    adopt: (next) => {
      port?.close();
      port = next;
      next.addEventListener("message", (event) => {
        received.push(event.data);
        next.postMessage(`${roomId} heard ${String(event.data)}`);
      });
      next.start();
    },
    hasConnection: () => port !== null,
    onLeave: release,
    label: () => roomId,
    onState: () => {},
  });
  cleanup.push(() => link.dispose());
  return { link, received, release, isLinked: () => port !== null };
}

function openTab(id: string, focused = false) {
  const tab = { focused, heard: [] as unknown[], rooms: [] as OpenRoom[], claims: 0 };
  let port: BridgePort | null = null;
  const release = () => {
    port?.close();
    port = null;
    link.closed();
  };
  const link = createTabLink({
    channel: channel(),
    locks: locks as unknown as LockManager,
    canJoin: () => port === null,
    isFocused: () => tab.focused,
    onClaim: () => (tab.claims += 1),
    onUnclaimed: () => {},
    settled: async () => {},
    adopt: (next) => {
      port?.close();
      port = next;
      next.addEventListener("message", (event) => tab.heard.push(event.data));
      next.start();
      next.postMessage(id);
    },
    release,
    onRooms: (rooms) => (tab.rooms = rooms),
  });
  const close = () => {
    port?.close();
    link.dispose();
    if (port) locks.tabClosed();
  };
  cleanup.push(() => link.dispose());
  return Object.assign(tab, { link, release, close, isLinked: () => port !== null });
}

it("links in either order and carries messages both ways", async () => {
  const tab = openTab("a");
  const room = openRoom();
  await until(() => expect(tab.heard).toEqual(["room heard a"]));
  expect(room.received).toEqual(["a"]);
});

it("links again when the room reloads", async () => {
  const first = openRoom();
  const tab = openTab("a");
  await until(() => expect(tab.isLinked()).toBe(true));
  first.link.dispose();
  await until(() => expect(tab.isLinked()).toBe(false));
  openRoom();
  await until(() => expect(tab.heard).toHaveLength(2));
});

it("moves to the tab in use, and to the other one when that closes", async () => {
  openRoom();
  const a = openTab("a");
  await until(() => expect(a.isLinked()).toBe(true));
  const b = openTab("b", true);
  await until(() => expect(b.heard).toEqual(["room heard b"]));
  expect(a.isLinked()).toBe(false);
  expect(b.claims).toBe(1);
  b.close();
  await until(() => expect(a.isLinked()).toBe(true));
});

it("stays disconnected on purpose, across a reload, until a room is chosen", async () => {
  const room = openRoom();
  const tab = openTab("a");
  await until(() => expect(tab.isLinked()).toBe(true));
  room.link.pause();
  tab.link.pause();
  tab.release();
  room.release();
  room.link.dispose();
  openRoom();
  await until(() => expect(tab.rooms).toMatchObject([{ paused: true }]));
  await new Promise((resolve) => setTimeout(resolve, 400));
  expect(tab.isLinked()).toBe(false);
  tab.link.choose(tab.rooms[0]!.boot);
  await until(() => expect(tab.isLinked()).toBe(true));
});

it("asks which room when several are open and none was used before", async () => {
  openRoom("one");
  const two = openRoom("two");
  const tab = openTab("a");
  await until(() => expect(tab.rooms).toHaveLength(2));
  await new Promise((resolve) => setTimeout(resolve, 400));
  expect(tab.isLinked()).toBe(false);
  tab.link.choose(tab.rooms.find((room) => room.roomId === "two")!.boot);
  await until(() => expect(two.isLinked()).toBe(true));
});
