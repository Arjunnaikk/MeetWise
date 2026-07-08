import { EventEmitter } from "events";

const globalForEvents = globalThis as unknown as {
  roomEvents: EventEmitter | undefined;
};

export const roomEvents = globalForEvents.roomEvents ?? new EventEmitter();

// Avoid multiple EventEmitters in next.js live reloading
if (process.env.NODE_ENV !== "production") {
  globalForEvents.roomEvents = roomEvents;
}
