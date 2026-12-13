// Types for the parts of Slick's plugin API this plugin uses.
// Written from Slick's src/shared/Plugin.ts, src/shared/settings.ts,
// src/app/pluginManager.ts and src/app/slack/*.
// Anything missing here is reachable through `api.raw` without a type error.

declare module '$slick' {
  export type Setting =
    | { type: 'boolean'; label: string; description?: string; default: boolean; restartRequired?: boolean }
    | {
        type: 'number';
        label: string;
        description?: string;
        default: number;
        min?: number;
        max?: number;
        restartRequired?: boolean;
      }
    | {
        type: 'text' | 'color' | 'file';
        label: string;
        description?: string;
        default: string;
        maxLength?: number;
        accept?: string;
        restartRequired?: boolean;
      }
    | {
        type: 'select';
        label: string;
        description?: string;
        default: string;
        options: { value: string; label: string }[];
        restartRequired?: boolean;
      };

  export type PluginCategory =
    | 'messages'
    | 'composer'
    | 'people'
    | 'channels'
    | 'sounds'
    | 'privacy'
    | 'appearance'
    | 'app'
    | 'hackclub';

  export type SettingsSchema = Record<string, Setting>;

  export type ConfigOf<S extends SettingsSchema> = {
    [K in keyof S]: S[K] extends { type: 'boolean' }
      ? boolean
      : S[K] extends { type: 'number' }
        ? number
        : string;
  } & { enabled: boolean };

  export type Block = Record<string, unknown>;
  export type SendCheckContext = { channelId: string; threadTs?: string; targetWindow?: Window };
  export type SendCheck = (blocks: Block[], context: SendCheckContext) => boolean | Promise<boolean>;
  export type ComponentType<P = any> = (props: P) => any;

  export type SlackMessage = {
    channel?: string;
    ts?: string;
    user?: string;
    bot_id?: string;
    subtype?: string;
    thread_ts?: string;
    text?: string;
    reactions?: { name?: string; count?: number; users?: string[] }[];
    [key: string]: unknown;
  };

  export interface BlocksAPI {
    toPlainText(blocks: Block[]): Promise<string>;
    toMarkdown(blocks: Block[]): Promise<string>;
    fromDelta(content: unknown, options?: unknown): Promise<Block[]>;
    makeDelta(ops: unknown[]): Promise<unknown>;
  }

  export interface ChannelsAPI {
    getCachedChannel(channelId: string): { id?: string; name?: string; [key: string]: unknown } | undefined;
    getCurrentChannelId(): string | undefined;
    makeChannelObject(id: string): unknown;
  }

  export interface MembersAPI {
    getCurrentMemberId(): string | undefined;
    getCachedMember(userId: string): { id?: string; name?: string; [key: string]: unknown } | undefined;
  }

  export interface ReduxAPI {
    getRawState(): any;
    getStore(): any;
    useReduxState<T>(selector: (state: any) => T): T;
    usePatchVersion(): number;
    refresh(): void;
    patchState(fn: (state: any) => any): () => void;
    patchSlice<T = any>(sliceName: string, mapEntry: (id: string, entry: T) => T, addedKeys?: () => Iterable<string>): () => void;
    mapEntries<T>(entries: Record<string, T>, fn: (id: string, entry: T) => T): Record<string, T>;
  }

  export interface RtmAPI {
    on(type: string, listener: (event: any) => void): () => void;
  }

  export interface UserAPIResponse {
    ok?: boolean;
    [key: string]: any;
  }

  export interface SlickAPI {
    signal: AbortSignal;
    isActive(): boolean;
    loader: 'electron' | 'extension' | 'userscript';
    id: string;
    patchComponent<P = any>(
      name: string | { filter: (component: any) => boolean },
      replace: (Original: ComponentType<P>) => ComponentType<P>,
    ): () => void;
    setStyle(css: string, key?: string | null): void;
    onDocument(callback: (doc: Document) => void): () => void;
    fetch(url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }): Promise<{ status: number; body: string }>;
    userAPI<T = any>(
      method: string,
      params?: Record<string, string>,
      options?: { signal?: AbortSignal; rateLimitRetries?: number },
    ): Promise<{ ok: true } & T>;
    Store: new <T>(initial: T) => {
      get(): T;
      set(value: T): void;
      update(fn: (value: T) => T): void;
      use(): T;
    };
    Cache<T>(name: string, ttlMs?: number | ((value: T) => number), maxEntries?: number): {
      get(key: string, fetcher: (key: string) => Promise<T>): Promise<T>;
      peek(key: string): T | undefined;
      forget(key: string): void;
    };
    storage: {
      get<T>(key: string, fallback: T): Promise<T>;
      set(key: string, value: unknown): Promise<boolean>;
      delete(key: string): Promise<boolean>;
    };
    settings: { set(key: string, value: unknown): Promise<void> };
    blocks: BlocksAPI;
    channels: ChannelsAPI;
    members: MembersAPI;
    redux: ReduxAPI;
    rtm: RtmAPI;
    messages: { getRawMessage(channel: string, ts: string): SlackMessage | undefined };
    addSendCheck(check: SendCheck): () => void;
    [key: string]: any;
  }

  export abstract class SlickPlugin<Schema extends SettingsSchema = SettingsSchema> {
    static readonly id: string;
    static readonly pluginName: string;
    static readonly description: string;
    static readonly category?: PluginCategory;
    static readonly authors: string;
    static readonly defaultEnabled: boolean;
    static readonly settings: SettingsSchema;
    static readonly requiredAPIs: readonly string[];
    static readonly liveSettings: readonly string[];
    static readonly relaunchSettings: readonly string[];

    constructor(api: SlickAPI, config: ConfigOf<Schema>);
    protected api: SlickAPI;
    protected config: ConfigOf<Schema>;

    abstract start(): void | Promise<void>;
    stop(): void | Promise<void>;
    onSettingsChange(changed: string[]): void | Promise<void>;
    protected log: (...args: unknown[]) => void;
  }
}
