import type { Status } from '../passages';

/** Something the text itself records, with the verses that carry it. */
export type Told = { text: string; refs: string };

/** One person in the story: what the text says, what had shaped them, one way it might have felt, and what followed. */
export type Soul = {
  who: string; role: string; textSays: string; refs: string;
  /** What had already happened to them before this moment. Recorded, never guessed. */
  shaped: Told[];
  /** Imagined. "Picture…", "maybe…", "might have…": a possibility, never a fact. */
  imagine: string[];
  otherWay?: string;
  /** What it cost them, or what came next. Recorded, never guessed. */
  cost: Told[];
};

export type Story = {
  book: string; chapter: number; title: string; status: Status;
  /** Said before the story opens when it deals with something heavy. */
  headsUp?: string;
  people: Soul[];
  /** How it travelled: what the text shows happening to the people around them and after them. */
  chain?: { title: string; links: Told[] };
  /** One question for the reader to sit with. */
  ask: string;
};
