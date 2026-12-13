// Pure logic for the up vs down game. No Slack or DOM access, so it can be
// tested with plain node:test.
//
// The bot's rules, from git.sr.ht/~domthedome/ups-and-downs-rtm (src/index.ts):
// - ignore messages with a subtype or a thread parent
// - `parseInt(message.text)`, and ignore anything that is NaN
// - the same person cannot count twice in a row
// - team UP's next number is count + 1, team DOWN's is count - 1
// - a wrong or double count moves the game 5 points the other way (7 for a delete)
// - reaching +100 or -100 wins and resets the game to 0

export type Team = 'up' | 'down';
export type Verdict = 'counted' | 'screwed' | 'pending' | 'fake';

export type GameState = {
  number: number;
  lastCounter: string | null;
  upWins?: number;
  downWins?: number;
  source: 'api' | 'history';
};

export type ParsedCount = {
  /** What the bot's parseInt would see, or null when the bot would ignore it. */
  value: number | null;
  /** True when it only looks like a number to a person, so the bot will not count it. */
  looksLikeNumber: boolean;
  text: string;
};

type Reaction = { name?: string; count?: number };
type HistoryMessage = {
  text?: unknown;
  ts?: unknown;
  user?: unknown;
  subtype?: unknown;
  thread_ts?: unknown;
  reactions?: unknown;
};

// Invisible and bidi characters people use to fake a number.
const INVISIBLE = /[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFE00-\uFE0F\uFEFF]/g;

export const CHECKMARK = 'white_check_mark';
export const BANG = 'bangbang';
export const TADA = 'tada';

export function reactionNames(message: { reactions?: unknown } | undefined): Set<string> {
  const names = new Set<string>();
  if (!message || !Array.isArray(message.reactions)) return names;
  for (const reaction of message.reactions as Reaction[]) {
    if (reaction && typeof reaction.name === 'string' && (reaction.count ?? 1) > 0) names.add(reaction.name);
  }
  return names;
}

export function hasReaction(message: { reactions?: unknown } | undefined, name: string): boolean {
  return reactionNames(message).has(name);
}

/** Mirrors the counting bot: parseInt, with NaN meaning "this is not a count". */
export function parseCount(text: unknown): ParsedCount {
  const raw = typeof text === 'string' ? text : '';
  const parsed = Number.parseInt(raw, 10);
  const value = Number.isNaN(parsed) ? null : parsed;
  return { value, looksLikeNumber: value === null && looksLikeCount(raw), text: raw };
}

/** True for things a person reads as a number even though parseInt would not take them. */
export function looksLikeCount(text: string): boolean {
  const cleaned = text
    .replace(INVISIBLE, '')
    .replace(/[*_~`]/g, '')
    .replace(/[\u2212\u2013\u2014\uFE63\uFF0D]/g, '-')
    .replace(/\s+/g, '');
  return /^[+-]?\p{Nd}{1,7}$/u.test(cleaned);
}

export function nextFor(team: Team, current: number): number {
  return team === 'up' ? current + 1 : current - 1;
}

export function teamLabel(team: Team): string {
  return team === 'up' ? 'Team Up' : 'Team Down';
}

/** Formats a number with a real minus sign so it reads like the channel. */
export function formatNumber(value: number): string {
  return String(value).replace('-', '\u2212');
}

export function parseGames(payload: unknown): GameState | null {
  const list = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { games?: unknown }).games)
      ? ((payload as { games: unknown[] }).games as unknown[])
      : null;
  if (!list) return null;
  const game = list.find(
    (item): item is Record<string, unknown> =>
      !!item && typeof item === 'object' && Number.isInteger((item as { number?: unknown }).number),
  );
  if (!game) return null;
  const number = game.number as number;
  return {
    number: Math.abs(number) >= 100 ? 0 : number,
    lastCounter: typeof game.lastCounter === 'string' ? game.lastCounter : null,
    upWins: typeof game.upTeamWins === 'number' ? game.upTeamWins : undefined,
    downWins: typeof game.downTeamWins === 'number' ? game.downTeamWins : undefined,
    source: 'api',
  };
}

/**
 * Works out the current number from channel messages (newest first) when the
 * score API is not reachable. The newest count with the bot's checkmark wins.
 */
export function stateFromHistory(messages: unknown): GameState | null {
  if (!Array.isArray(messages)) return null;
  for (const message of messages as HistoryMessage[]) {
    if (!message || typeof message !== 'object') continue;
    if (message.subtype || message.thread_ts) continue;
    const { value } = parseCount(message.text);
    if (value === null) continue;
    if (!hasReaction(message as { reactions?: unknown }, CHECKMARK)) continue;
    if (value >= 100 || value <= -100) {
      return { number: 0, lastCounter: null, source: 'history' };
    }
    return {
      number: value,
      lastCounter: typeof message.user === 'string' ? message.user : null,
      source: 'history',
    };
  }
  return null;
}

/**
 * How a message should be marked in the channel.
 * - counted: the bot added its checkmark
 * - screwed: the bot rejected it (wrong number, double count, edit or delete)
 * - pending: looks countable, still waiting for the bot's answer
 * - fake: it will never count (invisible characters, markdown, or no answer at all)
 *
 * Slack keeps reactions off the message object, so callers pass the names they
 * collected from Slack's ReactionBar component.
 */
export function classifyMessage(
  message: HistoryMessage | undefined,
  options: { now: number; graceMs: number; reactionNames?: Iterable<string> },
): Verdict | null {
  if (!message || typeof message !== 'object') return null;
  if (message.subtype || message.thread_ts) return null;
  const parsed = parseCount(message.text);
  if (parsed.value === null) return parsed.looksLikeNumber ? 'fake' : null;
  const names = reactionNames(message as { reactions?: unknown });
  for (const extra of options.reactionNames ?? []) names.add(extra);
  if (names.has(BANG)) return 'screwed';
  if (names.has(CHECKMARK)) return 'counted';
  const ts = typeof message.ts === 'string' ? Number(message.ts) : 0;
  const age = ts ? options.now - ts * 1000 : options.graceMs;
  return age < options.graceMs ? 'pending' : 'fake';
}

export type CheckPlan = {
  kind: 'ok' | 'fake' | 'wrong' | 'double' | 'no-team';
  expected?: number;
  current?: number;
  typed?: number;
  team?: Team;
};

/** Decides what to warn about before a count is sent. */
export function planCheck(input: {
  text: string;
  team: Team | null;
  state: GameState | null;
  selfUserId?: string;
  warnDouble: boolean;
  warnWrong: boolean;
  warnFake: boolean;
}): CheckPlan {
  const parsed = parseCount(input.text);
  if (parsed.value === null) {
    if (!parsed.looksLikeNumber || !input.warnFake) return { kind: 'ok' };
    return { kind: 'fake' };
  }
  if (!input.team) return { kind: 'no-team', typed: parsed.value };
  if (!input.state) return { kind: 'ok', typed: parsed.value, team: input.team };
  const expected = nextFor(input.team, input.state.number);
  if (input.warnDouble && input.state.lastCounter && input.selfUserId === input.state.lastCounter) {
    return {
      kind: 'double',
      expected,
      current: input.state.number,
      typed: parsed.value,
      team: input.team,
    };
  }
  if (input.warnWrong && parsed.value !== expected) {
    return {
      kind: 'wrong',
      expected,
      current: input.state.number,
      typed: parsed.value,
      team: input.team,
    };
  }
  return { kind: 'ok', expected, current: input.state.number, typed: parsed.value, team: input.team };
}
