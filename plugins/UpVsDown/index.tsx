// Up vs Down: scores Hack Club's counting game in Slick.
//
// - Asks which team you are on the first time you open the channel, and remembers it.
// - Shows the current number and your next number above the message box.
// - Warns before a wrong number, a double count, or a fake number the bot ignores.
// - Marks messages in the channel: red for fake, yellow while waiting for the bot,
//   and optionally green for numbers the bot counted.

import { SlickPlugin, type Block, type SendCheckContext } from '$slick';
import * as meta from './meta.ts';
import {
  askTeam,
  confirmDoubleCount,
  confirmFakeNumber,
  confirmWrongNumber,
} from './dialog.ts';
import {
  classifyMessage,
  nextFor,
  parseCount,
  parseGames,
  planCheck,
  stateFromHistory,
  type GameState,
  type Team,
  type Verdict,
} from './game.ts';
import { Hud } from './hud.ts';

type RowMessage = {
  channel?: string;
  ts?: string;
  text?: string;
  user?: string;
  subtype?: string;
  thread_ts?: string;
  reactions?: { name?: string; count?: number }[];
  [key: string]: unknown;
};

type RowProps = {
  msg?: RowMessage;
  message?: RowMessage;
  channelId?: string;
  className?: string;
};

type RowFlagProps = {
  Original: (props: RowProps) => any;
  props: RowProps;
  msg: RowMessage;
  channelId: string;
  graceMs: number;
  showCounted: boolean;
  names: Set<string> | undefined;
};

type ReactionBarProps = {
  channelId?: string;
  reactionKey?: string;
  reactions?: { name?: string }[];
};

const STORAGE_TEAMS = 'teams';
const API_TIMEOUT_MS = 3000;
const API_TTL_MS = 4000;
const HISTORY_TTL_MS = 20_000;

const FLAG_LABEL: Record<Verdict, string> = {
  fake: 'FAKE, the bot will not count this',
  pending: 'waiting for the bot',
  screwed: 'wrong number, the bot rejected it',
  counted: 'counted',
};

/** Slack hides reactions on its message objects; the ReactionBar has them. */
function reactionKeyFor(channelId?: string, reactionKey?: string): string | null {
  const match = reactionKey?.match(/(\d{9,}\.\d+)-([A-Z0-9]+)$/);
  if (match) return `${match[1]}:${match[2]}`;
  if (channelId) {
    const ts = reactionKey?.match(/(\d{9,}\.\d+)/);
    if (ts) return `${ts[1]}:${channelId}`;
  }
  return null;
}

function FlaggedRow({ Original, props, msg, channelId, graceMs, showCounted, names }: RowFlagProps) {
  // Reaction bars mount in the same commit as the row, so wait a beat before
  // deciding a number got no checkmark.
  const [ready, setReady] = React.useState(false);
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const timer = setTimeout(() => setReady(true), 250);
    return () => clearTimeout(timer);
  }, []);

  const ts = Number(msg.ts) || 0;
  const verdict = ready ? classifyMessage(msg, { now, graceMs, reactionNames: names }) : null;

  React.useEffect(() => {
    if (!ready || verdict !== 'pending') return;
    const wait = Math.max(0, ts * 1000 + graceMs - Date.now()) + 30;
    const timer = setTimeout(() => setNow(Date.now()), wait);
    return () => clearTimeout(timer);
  }, [ready, verdict, ts, graceMs]);

  if (!verdict) return <Original {...props} />;
  if (verdict === 'counted' && !showCounted) return <Original {...props} />;
  const shown: Verdict = verdict === 'pending' && now >= ts * 1000 + graceMs ? 'fake' : verdict;
  return (
    <div className={`udv-row udv-${shown}`}>
      <Original {...props} />
      <div className="udv-flag" role="note" title={FLAG_LABEL[shown]}>
        <span className="udv-dot" />
        {FLAG_LABEL[shown]}
      </div>
    </div>
  );
}

export default class UpVsDown extends SlickPlugin<typeof meta.settings> {
  static readonly id = meta.id;
  static readonly pluginName = meta.pluginName;
  static readonly description = meta.description;
  static readonly category = meta.category;
  static readonly defaultEnabled = meta.defaultEnabled;
  static readonly settings = meta.settings;
  static readonly requiredAPIs = ['addSendCheck', 'blocks', 'channels', 'members'] as const;
  static readonly liveSettings = ['showHud', 'fakeColor', 'pendingColor', 'countedColor'];

  private teams: Record<string, Team> = {};
  private teamsLoaded = false;
  private stateCache: GameState | null = null;
  private stateAt = 0;
  private statePending: Promise<GameState | null> | null = null;
  private hud = new Hud((doc) => void this.changeTeam(doc));
  private timers = new Map<Document, number>();
  private documents = new Set<Document>();
  private prompted = new Set<string>();
  private prompting = false;
  private reactionNames = new Map<string, Set<string>>();
  private reactionVersion = new this.api.Store<number>(0);
  private hudBusy = false;
  private dialogQueue: Promise<unknown> = Promise.resolve();

  async start() {
    await this.loadTeams();
    if (this.api.signal.aborted) return;
    this.applyStyle();
    this.api.addSendCheck((blocks, context) => this.check(blocks, context));
    this.patchRows();
    this.patchReactions();
    this.setupHud(document);
    this.api.signal.addEventListener('abort', () => this.teardown(), { once: true });
  }

  stop() {
    this.teardown();
  }

  async onSettingsChange() {
    this.applyStyle();
    for (const doc of this.documents) this.tick(doc);
  }

  private teardown() {
    for (const timer of this.timers.values()) clearInterval(timer);
    this.timers.clear();
    for (const doc of this.documents) {
      this.hud.remove(doc);
      doc.querySelectorAll<HTMLDialogElement>('.udv-dialog').forEach((dialog) => {
        try {
          dialog.close();
        } catch {}
        dialog.remove();
      });
    }
    this.documents.clear();
    this.hud.destroy();
    this.reactionNames.clear();
  }

  // ---- settings and saved team -------------------------------------------------

  private configuredChannels(): string[] {
    return this.config.channels
      .split(/[,\s]+/)
      .map((id) => id.trim())
      .filter(Boolean);
  }

  private isTargetChannel(channelId: string | undefined): boolean {
    return !!channelId && this.configuredChannels().includes(channelId);
  }

  private graceMs(): number {
    return Math.max(1, this.config.graceSeconds || 6) * 1000;
  }

  private async loadTeams() {
    try {
      const saved = await this.api.storage.get<Record<string, Team>>(STORAGE_TEAMS, {});
      this.teams = saved && typeof saved === 'object' ? saved : {};
    } catch (error) {
      this.log('could not load saved teams', error);
      this.teams = {};
    }
    this.teamsLoaded = true;
  }

  private teamFor(channelId: string): Team | null {
    if (this.config.team === 'up' || this.config.team === 'down') return this.config.team;
    return this.teams[channelId] ?? null;
  }

  private async saveTeam(channelId: string, team: Team) {
    this.teams = { ...this.teams, [channelId]: team };
    try {
      await this.api.storage.set(STORAGE_TEAMS, this.teams);
    } catch (error) {
      this.log('could not save the team', error);
    }
  }

  /** One dialog at a time, so the team picker and a send warning cannot stack. */
  private withDialog<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.dialogQueue.catch(() => undefined).then(fn);
    this.dialogQueue = next.catch(() => undefined);
    return next;
  }

  private async changeTeam(doc: Document = document) {
    const channelId = this.isTargetChannel(this.api.channels.getCurrentChannelId())
      ? (this.api.channels.getCurrentChannelId() as string)
      : this.configuredChannels()[0];
    if (!channelId) return;
    const picked = await this.withDialog(() => askTeam(doc, this.teamFor(channelId)));
    if (!picked) return;
    await this.saveTeam(channelId, picked);
    this.tick(doc);
  }

  // ---- score state -------------------------------------------------------------

  private currentTargetChannel(): string | undefined {
    const current = this.api.channels.getCurrentChannelId();
    return this.isTargetChannel(current) ? current : this.configuredChannels()[0];
  }

  private async getState(maxAgeMs = API_TTL_MS): Promise<GameState | null> {
    if (this.stateCache && Date.now() - this.stateAt < maxAgeMs) return this.stateCache;
    if (this.statePending) return this.statePending;
    const task = (async () => {
      let found: GameState | null = null;
      try {
        found = await this.fromApi();
      } catch {
        found = null;
      }
      if (!found) {
        try {
          found = await this.fromHistory();
        } catch {
          found = null;
        }
      }
      if (found) {
        this.stateCache = found;
        this.stateAt = Date.now();
      }
      return found ?? this.stateCache;
    })().finally(() => {
      this.statePending = null;
    });
    this.statePending = task;
    return task;
  }

  private async fromApi(): Promise<GameState | null> {
    if (this.api.loader !== 'electron' || !this.config.apiUrl) return null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const response = await Promise.race([
        this.api.fetch(this.config.apiUrl),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), API_TIMEOUT_MS);
        }),
      ]);
      if (!response || response.status < 200 || response.status >= 300) return null;
      return parseGames(JSON.parse(response.body));
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private async fromHistory(): Promise<GameState | null> {
    const channel = this.currentTargetChannel();
    if (!channel) return null;
    const response = await this.api.userAPI<{ messages?: unknown[] }>(
      'conversations.history',
      { channel, limit: '80' },
      { signal: this.api.signal, rateLimitRetries: 1 },
    );
    return stateFromHistory(response.messages);
  }

  // ---- before sending -----------------------------------------------------------

  private async check(blocks: Block[], context: SendCheckContext): Promise<boolean> {
    if (!this.isTargetChannel(context.channelId)) return true;
    if (!this.teamsLoaded) await this.loadTeams();
    if (this.api.signal.aborted || this.api.isActive() === false) return true;

    let text = '';
    try {
      text = await this.api.blocks.toPlainText(blocks);
    } catch {
      return true;
    }
    const parsed = parseCount(text);
    if (parsed.value === null && !parsed.looksLikeNumber) return true;

    const doc = context.targetWindow?.document ?? document;
    const state = await this.getState(1500);
    if (this.api.signal.aborted || this.api.isActive() === false) return true;

    let team = this.teamFor(context.channelId);
    if (!team) {
      const picked = await this.withDialog(() => askTeam(doc));
      if (!picked) return false;
      if (this.api.signal.aborted || this.api.isActive() === false) return false;
      team = picked;
      await this.saveTeam(context.channelId, picked);
    }

    const plan = planCheck({
      text,
      team,
      state,
      selfUserId: this.api.members.getCurrentMemberId(),
      warnDouble: this.config.warnDouble,
      warnWrong: this.config.warnWrong,
      warnFake: this.config.warnFake,
    });

    if (plan.kind === 'fake') {
      const expected = state ? nextFor(team, state.number) : undefined;
      return this.withDialog(() => confirmFakeNumber(doc, { expected, team }));
    }
    if (plan.kind === 'wrong' && typeof plan.expected === 'number' && typeof plan.typed === 'number') {
      return this.withDialog(() =>
        confirmWrongNumber(doc, {
          current: plan.current ?? state?.number ?? 0,
          expected: plan.expected as number,
          typed: plan.typed as number,
          team,
        }),
      );
    }
    if (plan.kind === 'double' && typeof plan.expected === 'number') {
      return this.withDialog(() =>
        confirmDoubleCount(doc, {
          current: plan.current ?? state?.number ?? 0,
          expected: plan.expected as number,
          team,
        }),
      );
    }
    return true;
  }

  // ---- marking messages ---------------------------------------------------------

  private patchRows() {
    for (const name of ['MessageWrapper', 'ThreadRootGeneric', 'ThreadReplyGeneric'] as const) {
      this.api.patchComponent<RowProps>(name, (Original) => {
        return (props) => {
          const version = this.reactionVersion.use();
          void version;
          const msg = props.msg ?? props.message;
          if (!this.config.highlightFakes || !msg) return <Original {...props} />;
          const channelId = (typeof msg.channel === 'string' && msg.channel) || props.channelId;
          if (!this.isTargetChannel(channelId)) return <Original {...props} />;
          return (
            <FlaggedRow
              Original={Original}
              props={props}
              msg={msg}
              channelId={channelId as string}
              graceMs={this.graceMs()}
              showCounted={this.config.showCounted}
              names={this.reactionNames.get(`${msg.ts}:${channelId}`)}
            />
          );
        };
      });
    }
  }

  /** Reaction bars know what a message is wearing; Slack's message objects do not. */
  private patchReactions() {
    this.api.patchComponent<ReactionBarProps>('ReactionBar', (Original) => {
      return (props) => {
        const names = (props.reactions ?? [])
          .map((reaction) => reaction?.name)
          .filter((name): name is string => !!name);
        const key = reactionKeyFor(props.channelId, props.reactionKey);
        const signature = names.slice().sort().join(',');
        React.useEffect(() => {
          if (!key) return;
          const previous = this.reactionNames.get(key);
          if (previous && previous.size === names.length && names.every((name) => previous.has(name))) return;
          this.reactionNames.set(key, new Set(names));
          if (this.reactionNames.size > 600) {
            const oldest = this.reactionNames.keys().next().value;
            if (oldest) this.reactionNames.delete(oldest);
          }
          this.reactionVersion.update((value) => value + 1);
        }, [key, signature]);
        return <Original {...props} />;
      };
    });
  }

  // ---- score bar ----------------------------------------------------------------

  private setupHud(doc: Document) {
    if (this.documents.has(doc)) return;
    this.documents.add(doc);
    const timer = window.setInterval(() => this.tick(doc), 1000);
    this.timers.set(doc, timer);
    this.tick(doc);
  }

  private tick(doc: Document) {
    const channelId = this.api.channels.getCurrentChannelId();
    if (!channelId || !this.isTargetChannel(channelId) || !this.config.showHud) {
      this.hud.remove(doc);
      return;
    }

    const team = this.teamFor(channelId);
    this.hud.render(doc, { team, state: this.stateCache });

    if (!team && !this.prompting && !this.prompted.has(channelId) && this.config.team === 'ask') {
      this.prompting = true;
      void this.withDialog(() => askTeam(doc))
        .then(async (picked) => {
          if (picked) await this.saveTeam(channelId, picked);
        })
        .finally(() => {
          this.prompting = false;
          this.prompted.add(channelId);
        });
    }

    const ttl = this.stateCache?.source === 'api' ? API_TTL_MS : HISTORY_TTL_MS;
    if (!this.hudBusy && Date.now() - this.stateAt > ttl) {
      this.hudBusy = true;
      void this.getState(0)
        .catch(() => null)
        .finally(() => {
          this.hudBusy = false;
          this.hud.render(doc, { team: this.teamFor(channelId), state: this.stateCache });
        });
    }
  }

  // ---- styles -------------------------------------------------------------------

  private applyStyle() {
    const fake = this.config.fakeColor || '#ec3750';
    const pending = this.config.pendingColor || '#e3a008';
    const counted = this.config.countedColor || '#2eb67d';
    this.api.setStyle(
      `
      :root {
        --udv-fake: ${fake};
        --udv-pending: ${pending};
        --udv-count: ${counted};
      }
      .udv-hud {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 6px 12px 5px;
        font-size: 12px;
        line-height: 1.35;
        color: var(--dt_color-content-sec, #616061);
        background: var(--dt_color-base-sec, rgba(0, 0, 0, 0.04));
        border-top: 1px solid var(--dt_color-otl-sec, rgba(0, 0, 0, 0.1));
        overflow: hidden;
      }
      .udv-hud-team {
        font-size: 10.5px;
        font-weight: 800;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        padding: 1px 7px;
        border-radius: 5px;
        color: #fff;
        background: #8b8b8b;
        white-space: nowrap;
      }
      .udv-hud-team[data-udv-team='up'] { background: #2eb67d; }
      .udv-hud-team[data-udv-team='down'] { background: #ec3750; }
      .udv-hud-count {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 16px;
        font-weight: 800;
        color: var(--dt_color-content-pry, #1d1c1d);
      }
      .udv-hud-next { white-space: nowrap; }
      .udv-hud-wins { opacity: 0.75; white-space: nowrap; }
      .udv-hud-change {
        margin-left: auto;
        font: inherit;
        font-size: 11px;
        font-weight: 700;
        padding: 2px 9px;
        border-radius: 6px;
        border: 1px solid var(--dt_color-otl-pry, rgba(0, 0, 0, 0.3));
        background: transparent;
        color: inherit;
        cursor: pointer;
      }
      .udv-hud-change:hover { background: var(--dt_color-base-pry, rgba(0, 0, 0, 0.06)); }

      .udv-row {
        position: relative;
        border-left: 3px solid transparent;
      }
      .udv-row.udv-fake,
      .udv-row.udv-screwed {
        border-left-color: var(--udv-fake);
        background: color-mix(in srgb, var(--udv-fake) 9%, transparent);
      }
      .udv-row.udv-pending {
        border-left-color: var(--udv-pending);
        background: color-mix(in srgb, var(--udv-pending) 8%, transparent);
      }
      .udv-row.udv-counted {
        border-left-color: var(--udv-count);
      }
      .udv-flag {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        margin: 2px 0 7px 10px;
        padding: 1px 8px;
        border-radius: 999px;
        border: 1px solid currentColor;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.02em;
        opacity: 0.9;
      }
      .udv-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: currentColor;
      }
      .udv-fake .udv-flag,
      .udv-screwed .udv-flag { color: var(--udv-fake); }
      .udv-pending .udv-flag { color: var(--udv-pending); }
      .udv-counted .udv-flag { color: var(--udv-count); }
    `,
      'up-vs-down',
    );
  }
}
