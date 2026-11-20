/**
 * A move source anything can feed: the virtual cube sends its turns here, and a smart
 * cube's driver would too. Listeners get each turn in order.
 */
import type { Move } from "@solvepath/cube-core";
import type { MoveSource, SourceKind, TimedMove } from "./types";

export class MoveFeed implements MoveSource {
  readonly kind: SourceKind;
  private readonly listeners = new Set<(move: TimedMove) => void>();

  constructor(kind: SourceKind) {
    this.kind = kind;
  }

  subscribe(onMove: (move: TimedMove) => void): () => void {
    this.listeners.add(onMove);
    return () => this.listeners.delete(onMove);
  }

  /** Reports a turn to everyone listening. */
  push(move: Move, time: number): void {
    for (const listener of [...this.listeners]) listener({ move, time });
  }

  get listening(): number {
    return this.listeners.size;
  }
}
