// ==UserScript==
// @name Slick: Up vs Down
// @namespace slick-plugin/UpVsDown
// @description Scores Hack Club’s up vs down game for you: picks your team, shows the next number, warns before a wrong or fake count, and marks numbers the bot never counted.
// @match https://app.slack.com/client
// @match https://app.slack.com/client/*
// @run-at document-start
// @inject-into page
// @grant none
// @noframes
// ==/UserScript==
(globalThis.__slickPlugins ??= []).push((require) => {
var module = { exports: {} }, exports = module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// plugins/UpVsDown/index.tsx
var index_exports = {};
__export(index_exports, {
  default: () => UpVsDown
});
module.exports = __toCommonJS(index_exports);
var import_slick = require("$slick");

// plugins/UpVsDown/meta.ts
var id = "UpVsDown";
var pluginName = "Up vs Down";
var description = "Scores Hack Club\u2019s up vs down game for you: picks your team, shows the next number, warns before a wrong or fake count, and marks numbers the bot never counted.";
var category = "channels";
var defaultEnabled = true;
var settings = {
  channels: {
    type: "text",
    label: "Channel IDs",
    description: "Comma or space separated Slack channel IDs. Only these channels are watched. Default is #up-vs-down.",
    default: "C09G5EA0EJY",
    maxLength: 400
  },
  team: {
    type: "select",
    label: "Your team",
    description: "\u201CAsk me\u201D shows the team picker the first time you visit a channel and remembers your answer. Team Up counts up to +100, Team Down counts down to -100.",
    default: "ask",
    options: [
      { value: "ask", label: "Ask me the first time" },
      { value: "up", label: "Team Up" },
      { value: "down", label: "Team Down" }
    ]
  },
  showHud: {
    type: "boolean",
    label: "Show the score bar above the message box",
    description: "Shows the current number, your next number, and the win totals.",
    default: true
  },
  warnWrong: {
    type: "boolean",
    label: "Warn before sending a wrong number",
    description: "Asks you to confirm when your number is not the next one for your team. You can still send it.",
    default: true
  },
  warnDouble: {
    type: "boolean",
    label: "Warn before counting twice in a row",
    description: "The counting bot rejects two counts in a row from the same person and moves the game 5 points the other way.",
    default: true
  },
  warnFake: {
    type: "boolean",
    label: "Warn before sending a number the bot will not count",
    description: "Some messages only look like a number, for example ones with an invisible character or markdown around them. The bot ignores those.",
    default: true
  },
  highlightFakes: {
    type: "boolean",
    label: "Mark numbers in the channel",
    description: "Tints fake numbers red and unconfirmed ones yellow, with a small label, so nobody is fooled.",
    default: true
  },
  showCounted: {
    type: "boolean",
    label: "Mark numbers the bot counted",
    description: "Adds a small green label to numbers the bot accepted.",
    default: false
  },
  fakeColor: {
    type: "color",
    label: "Fake number colour",
    default: "#ec3750"
  },
  pendingColor: {
    type: "color",
    label: "Unconfirmed number colour",
    default: "#e3a008"
  },
  countedColor: {
    type: "color",
    label: "Counted number colour",
    default: "#2eb67d"
  },
  graceSeconds: {
    type: "number",
    label: "Seconds before a number counts as unconfirmed",
    description: "How long to wait for the bot\u2019s checkmark before marking a number as fake.",
    default: 6,
    min: 1,
    max: 60
  },
  botUserId: {
    type: "text",
    label: "Counting bot user ID",
    description: "Only change this if the up vs down bot is replaced.",
    default: "U06S3FC26F6",
    maxLength: 40
  },
  apiUrl: {
    type: "text",
    label: "Score API URL",
    description: "Optional. Used to read the exact number and win totals. Channel history is used when this cannot be reached.",
    default: "https://ups-and-downs.userexe.me/rtm/api/games",
    maxLength: 300
  }
};

// plugins/UpVsDown/dialog.ts
var STYLE_ID = "udv-dialog-style";
function ensureDialogStyle(doc) {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .udv-dialog { width: 460px; max-width: calc(100vw - 32px); box-sizing: border-box;
      padding: 24px; border: 1px solid var(--dt_color-otl-ter, #666); border-radius: 12px;
      background: var(--dt_color-base-pry, #fff); color: var(--dt_color-content-pry, #1d1c1d);
      font: inherit; box-shadow: 0 16px 48px #0006; }
    .udv-dialog::backdrop { background: #0008; }
    .udv-dialog h2 { font-size: 20px; margin: 0 0 12px; }
    .udv-dialog p { margin: 0 0 12px; line-height: 1.45; }
    .udv-dialog .udv-dialog-note { font-size: 13px; color: var(--dt_color-content-sec, #616061); margin-bottom: 18px; }
    .udv-dialog footer { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
    .udv-dialog button { font: inherit; font-weight: 700; padding: 8px 16px;
      border-radius: 4px; border: 1px solid var(--dt_color-otl-pry, #777);
      background: transparent; color: inherit; cursor: pointer; }
    .udv-dialog button.udv-primary { background: #007a5a; border-color: #007a5a; color: white; }
    .udv-dialog button.udv-danger { background: var(--udv-fake, #ec3750); border-color: var(--udv-fake, #ec3750); color: white; }
    .udv-dialog button:focus-visible { outline: 2px solid #1d9bd1; outline-offset: 2px; }
    .udv-dialog .udv-dialog-number { font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 15px; }
  `;
  (doc.head ?? doc.documentElement).append(style);
}
function openDialog(doc, options) {
  ensureDialogStyle(doc);
  return new Promise((resolve) => {
    const dialog = doc.createElement("dialog");
    dialog.className = "udv-dialog";
    if (options.tone === "fake" || options.tone === "warn") {
      dialog.style.borderLeft = `4px solid var(--udv-${options.tone === "fake" ? "fake" : "pending"}, ${options.tone === "fake" ? "#ec3750" : "#e3a008"})`;
    }
    const form = doc.createElement("form");
    form.method = "dialog";
    const title = doc.createElement("h2");
    title.textContent = options.title;
    const parts = [title];
    if (options.body) {
      const body = doc.createElement("p");
      body.textContent = options.body;
      parts.push(body);
    }
    if (options.note) {
      const note = doc.createElement("p");
      note.className = "udv-dialog-note";
      note.textContent = options.note;
      parts.push(note);
    }
    const footer = doc.createElement("footer");
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      dialog.close();
      dialog.remove();
      doc.removeEventListener("keydown", onKeydown, true);
      resolve(value);
    };
    for (const button of options.buttons) {
      const element = doc.createElement("button");
      element.type = "button";
      element.textContent = button.label;
      if (button.primary) element.className = "udv-primary";
      if (button.danger) element.className = "udv-danger";
      if (button.autofocus) element.autofocus = true;
      element.addEventListener("click", () => finish(button.id));
      footer.append(element);
    }
    const onKeydown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finish(null);
      }
    };
    form.append(...parts, footer);
    dialog.append(form);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      finish(null);
    });
    dialog.addEventListener("close", () => finish(null));
    dialog.addEventListener("keydown", (event) => event.stopPropagation());
    dialog.addEventListener("keyup", (event) => event.stopPropagation());
    doc.body.append(dialog);
    doc.addEventListener("keydown", onKeydown, true);
    try {
      dialog.showModal();
    } catch {
      dialog.remove();
      doc.removeEventListener("keydown", onKeydown, true);
      resolve(null);
    }
  });
}
async function askTeam(doc, current) {
  const answer = await openDialog(doc, {
    title: current ? "Change your team" : "Which team are you on?",
    body: "Team Up counts up towards +100. Team Down counts down towards -100. The plugin remembers your answer for this channel.",
    note: "You can change this later in Slick Preferences, or with the Change team button above the message box.",
    buttons: [
      { id: "up", label: "Team Up", primary: current === "up" },
      { id: "down", label: "Team Down", primary: current === "down" },
      { id: "cancel", label: "Not now", autofocus: true }
    ]
  });
  return answer === "up" || answer === "down" ? answer : null;
}
async function confirmWrongNumber(doc, options) {
  const team = options.team === "up" ? "Team Up" : "Team Down";
  const answer = await openDialog(doc, {
    title: "That number looks wrong",
    body: `The count is ${signed(options.current)}. You are on ${team}, so your next number is ${signed(
      options.expected
    )}. You typed ${signed(options.typed)}.`,
    note: "Sending it anyway will make the bot move the game 5 points the other way.",
    tone: "warn",
    buttons: [
      { id: "edit", label: "Keep editing", primary: true, autofocus: true },
      { id: "send", label: "Send anyway" }
    ]
  });
  return answer === "send";
}
async function confirmDoubleCount(doc, options) {
  const team = options.team === "up" ? "Team Up" : "Team Down";
  const answer = await openDialog(doc, {
    title: "You counted last",
    body: `The last count was yours (${signed(options.current)}). The bot does not allow two counts in a row. As ${team}, your next number would be ${signed(
      options.expected
    )}, but it will not count right now.`,
    note: "Let somebody else count first, or send it anyway and lose 5 points.",
    tone: "warn",
    buttons: [
      { id: "edit", label: "Keep editing", primary: true, autofocus: true },
      { id: "send", label: "Send anyway" }
    ]
  });
  return answer === "send";
}
async function confirmFakeNumber(doc, options) {
  const next = options.team && typeof options.expected === "number" ? ` Your next real number is ${signed(options.expected)}.` : "";
  const answer = await openDialog(doc, {
    title: "The bot will not count this",
    body: `This looks like a number but the bot ignores it. It may contain an invisible character, or markdown around the digits.${next}`,
    note: "Send it anyway if you are deliberately faking a number.",
    tone: "fake",
    buttons: [
      { id: "edit", label: "Keep editing", primary: true, autofocus: true },
      { id: "send", label: "Send anyway" }
    ]
  });
  return answer === "send";
}
function signed(value) {
  return String(value).replace("-", "\u2212");
}

// plugins/UpVsDown/game.ts
var INVISIBLE = /[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFE00-\uFE0F\uFEFF]/g;
var CHECKMARK = "white_check_mark";
var BANG = "bangbang";
function reactionNames(message) {
  const names = /* @__PURE__ */ new Set();
  if (!message || !Array.isArray(message.reactions)) return names;
  for (const reaction of message.reactions) {
    if (reaction && typeof reaction.name === "string" && (reaction.count ?? 1) > 0) names.add(reaction.name);
  }
  return names;
}
function hasReaction(message, name) {
  return reactionNames(message).has(name);
}
function parseCount(text) {
  const raw = typeof text === "string" ? text : "";
  const parsed = Number.parseInt(raw, 10);
  const value = Number.isNaN(parsed) ? null : parsed;
  return { value, looksLikeNumber: value === null && looksLikeCount(raw), text: raw };
}
function looksLikeCount(text) {
  const cleaned = text.replace(INVISIBLE, "").replace(/[*_~`]/g, "").replace(/[\u2212\u2013\u2014\uFE63\uFF0D]/g, "-").replace(/\s+/g, "");
  return /^[+-]?\p{Nd}{1,7}$/u.test(cleaned);
}
function nextFor(team, current) {
  return team === "up" ? current + 1 : current - 1;
}
function formatNumber(value) {
  return String(value).replace("-", "\u2212");
}
function parseGames(payload) {
  const list = Array.isArray(payload) ? payload : payload && typeof payload === "object" && Array.isArray(payload.games) ? payload.games : null;
  if (!list) return null;
  const game = list.find(
    (item) => !!item && typeof item === "object" && Number.isInteger(item.number)
  );
  if (!game) return null;
  const number = game.number;
  return {
    number: Math.abs(number) >= 100 ? 0 : number,
    lastCounter: typeof game.lastCounter === "string" ? game.lastCounter : null,
    upWins: typeof game.upTeamWins === "number" ? game.upTeamWins : void 0,
    downWins: typeof game.downTeamWins === "number" ? game.downTeamWins : void 0,
    source: "api"
  };
}
function stateFromHistory(messages) {
  if (!Array.isArray(messages)) return null;
  for (const message of messages) {
    if (!message || typeof message !== "object") continue;
    if (message.subtype || message.thread_ts) continue;
    const { value } = parseCount(message.text);
    if (value === null) continue;
    if (!hasReaction(message, CHECKMARK)) continue;
    if (value >= 100 || value <= -100) {
      return { number: 0, lastCounter: null, source: "history" };
    }
    return {
      number: value,
      lastCounter: typeof message.user === "string" ? message.user : null,
      source: "history"
    };
  }
  return null;
}
function classifyMessage(message, options) {
  if (!message || typeof message !== "object") return null;
  if (message.subtype || message.thread_ts) return null;
  const parsed = parseCount(message.text);
  if (parsed.value === null) return parsed.looksLikeNumber ? "fake" : null;
  const names = reactionNames(message);
  for (const extra of options.reactionNames ?? []) names.add(extra);
  if (names.has(BANG)) return "screwed";
  if (names.has(CHECKMARK)) return "counted";
  const ts = typeof message.ts === "string" ? Number(message.ts) : 0;
  const age = ts ? options.now - ts * 1e3 : options.graceMs;
  return age < options.graceMs ? "pending" : "fake";
}
function planCheck(input) {
  const parsed = parseCount(input.text);
  if (parsed.value === null) {
    if (!parsed.looksLikeNumber || !input.warnFake) return { kind: "ok" };
    return { kind: "fake" };
  }
  if (!input.team) return { kind: "no-team", typed: parsed.value };
  if (!input.state) return { kind: "ok", typed: parsed.value, team: input.team };
  const expected = nextFor(input.team, input.state.number);
  if (input.warnDouble && input.state.lastCounter && input.selfUserId === input.state.lastCounter) {
    return {
      kind: "double",
      expected,
      current: input.state.number,
      typed: parsed.value,
      team: input.team
    };
  }
  if (input.warnWrong && parsed.value !== expected) {
    return {
      kind: "wrong",
      expected,
      current: input.state.number,
      typed: parsed.value,
      team: input.team
    };
  }
  return { kind: "ok", expected, current: input.state.number, typed: parsed.value, team: input.team };
}

// plugins/UpVsDown/hud.ts
var HUD_SELECTOR = "[data-udv-hud]";
var Hud = class {
  constructor(onChangeTeam) {
    this.onChangeTeam = onChangeTeam;
  }
  onChangeTeam;
  roots = /* @__PURE__ */ new Map();
  render(doc, model) {
    const container = doc.querySelector(".p-message_pane_input_inner_main");
    if (!container) {
      this.remove(doc);
      return;
    }
    let root = this.roots.get(doc);
    if (!root || !root.isConnected) {
      root = this.create(doc);
      this.roots.set(doc, root);
    }
    if (root.parentElement !== container || container.firstElementChild !== root) {
      container.insertBefore(root, container.firstChild);
    }
    this.fill(root, model);
  }
  remove(doc) {
    const root = this.roots.get(doc);
    root?.remove();
    this.roots.delete(doc);
  }
  destroy() {
    for (const root of this.roots.values()) root.remove();
    this.roots.clear();
  }
  has(doc) {
    return !!doc.querySelector(HUD_SELECTOR);
  }
  create(doc) {
    const root = doc.createElement("div");
    root.className = "udv-hud";
    root.dataset.udvHud = "1";
    root.innerHTML = `
      <span class="udv-hud-team" data-udv="team"></span>
      <span class="udv-hud-count" data-udv="count"></span>
      <span class="udv-hud-next" data-udv="next"></span>
      <span class="udv-hud-wins" data-udv="wins"></span>
      <button type="button" class="udv-hud-change" data-udv="change"></button>
    `;
    root.querySelector('[data-udv="change"]')?.addEventListener("click", () => this.onChangeTeam(doc));
    return root;
  }
  fill(root, model) {
    const team = root.querySelector('[data-udv="team"]');
    const count = root.querySelector('[data-udv="count"]');
    const next = root.querySelector('[data-udv="next"]');
    const wins = root.querySelector('[data-udv="wins"]');
    const change = root.querySelector('[data-udv="change"]');
    if (!team || !count || !next || !wins || !change) return;
    const setText = (element, value) => {
      if (element.textContent !== value) element.textContent = value;
    };
    if (!model.team) {
      setText(team, "Up vs Down");
      setText(count, "");
      setText(next, "Pick your team to see your next number.");
      setText(wins, this.wins(model.state));
      setText(change, "Choose team");
      return;
    }
    setText(team, model.team === "up" ? "Team Up" : "Team Down");
    if (team.dataset.udvTeam !== model.team) team.dataset.udvTeam = model.team;
    if (model.state) {
      setText(count, formatNumber(model.state.number));
      setText(next, `next ${formatNumber(nextFor(model.team, model.state.number))}`);
    } else {
      setText(count, "?");
      setText(next, "score unavailable");
    }
    setText(wins, this.wins(model.state));
    setText(change, "Change team");
  }
  wins(state) {
    if (state && typeof state.upWins === "number" && typeof state.downWins === "number") {
      return `Up ${state.upWins} \xB7 Down ${state.downWins}`;
    }
    return "";
  }
};

// plugins/UpVsDown/index.tsx
var STORAGE_TEAMS = "teams";
var API_TIMEOUT_MS = 3e3;
var API_TTL_MS = 4e3;
var HISTORY_TTL_MS = 2e4;
var FLAG_LABEL = {
  fake: "FAKE, the bot will not count this",
  pending: "waiting for the bot",
  screwed: "wrong number, the bot rejected it",
  counted: "counted"
};
function reactionKeyFor(channelId, reactionKey) {
  const match = reactionKey?.match(/(\d{9,}\.\d+)-([A-Z0-9]+)$/);
  if (match) return `${match[1]}:${match[2]}`;
  if (channelId) {
    const ts = reactionKey?.match(/(\d{9,}\.\d+)/);
    if (ts) return `${ts[1]}:${channelId}`;
  }
  return null;
}
function FlaggedRow({ Original, props, msg, channelId, graceMs, showCounted, names }) {
  const [ready, setReady] = React.useState(false);
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const timer = setTimeout(() => setReady(true), 250);
    return () => clearTimeout(timer);
  }, []);
  const ts = Number(msg.ts) || 0;
  const verdict = ready ? classifyMessage(msg, { now, graceMs, reactionNames: names }) : null;
  React.useEffect(() => {
    if (!ready || verdict !== "pending") return;
    const wait = Math.max(0, ts * 1e3 + graceMs - Date.now()) + 30;
    const timer = setTimeout(() => setNow(Date.now()), wait);
    return () => clearTimeout(timer);
  }, [ready, verdict, ts, graceMs]);
  if (!verdict) return /* @__PURE__ */ React.createElement(Original, { ...props });
  if (verdict === "counted" && !showCounted) return /* @__PURE__ */ React.createElement(Original, { ...props });
  const shown = verdict === "pending" && now >= ts * 1e3 + graceMs ? "fake" : verdict;
  return /* @__PURE__ */ React.createElement("div", { className: `udv-row udv-${shown}` }, /* @__PURE__ */ React.createElement(Original, { ...props }), /* @__PURE__ */ React.createElement("div", { className: "udv-flag", role: "note", title: FLAG_LABEL[shown] }, /* @__PURE__ */ React.createElement("span", { className: "udv-dot" }), FLAG_LABEL[shown]));
}
var UpVsDown = class extends import_slick.SlickPlugin {
  static id = id;
  static pluginName = pluginName;
  static description = description;
  static category = category;
  static defaultEnabled = defaultEnabled;
  static settings = settings;
  static requiredAPIs = ["addSendCheck", "blocks", "channels", "members"];
  static liveSettings = ["showHud", "fakeColor", "pendingColor", "countedColor"];
  teams = {};
  teamsLoaded = false;
  stateCache = null;
  stateAt = 0;
  statePending = null;
  hud = new Hud((doc) => void this.changeTeam(doc));
  timers = /* @__PURE__ */ new Map();
  documents = /* @__PURE__ */ new Set();
  prompted = /* @__PURE__ */ new Set();
  prompting = false;
  reactionNames = /* @__PURE__ */ new Map();
  reactionVersion = new this.api.Store(0);
  hudBusy = false;
  dialogQueue = Promise.resolve();
  async start() {
    await this.loadTeams();
    if (this.api.signal.aborted) return;
    this.applyStyle();
    this.api.addSendCheck((blocks, context) => this.check(blocks, context));
    this.patchRows();
    this.patchReactions();
    this.setupHud(document);
    this.api.signal.addEventListener("abort", () => this.teardown(), { once: true });
  }
  stop() {
    this.teardown();
  }
  async onSettingsChange() {
    this.applyStyle();
    for (const doc of this.documents) this.tick(doc);
  }
  teardown() {
    for (const timer of this.timers.values()) clearInterval(timer);
    this.timers.clear();
    for (const doc of this.documents) {
      this.hud.remove(doc);
      doc.querySelectorAll(".udv-dialog").forEach((dialog) => {
        try {
          dialog.close();
        } catch {
        }
        dialog.remove();
      });
    }
    this.documents.clear();
    this.hud.destroy();
    this.reactionNames.clear();
  }
  // ---- settings and saved team -------------------------------------------------
  configuredChannels() {
    return this.config.channels.split(/[,\s]+/).map((id2) => id2.trim()).filter(Boolean);
  }
  isTargetChannel(channelId) {
    return !!channelId && this.configuredChannels().includes(channelId);
  }
  graceMs() {
    return Math.max(1, this.config.graceSeconds || 6) * 1e3;
  }
  async loadTeams() {
    try {
      const saved = await this.api.storage.get(STORAGE_TEAMS, {});
      this.teams = saved && typeof saved === "object" ? saved : {};
    } catch (error) {
      this.log("could not load saved teams", error);
      this.teams = {};
    }
    this.teamsLoaded = true;
  }
  teamFor(channelId) {
    if (this.config.team === "up" || this.config.team === "down") return this.config.team;
    return this.teams[channelId] ?? null;
  }
  async saveTeam(channelId, team) {
    this.teams = { ...this.teams, [channelId]: team };
    try {
      await this.api.storage.set(STORAGE_TEAMS, this.teams);
    } catch (error) {
      this.log("could not save the team", error);
    }
  }
  /** One dialog at a time, so the team picker and a send warning cannot stack. */
  withDialog(fn) {
    const next = this.dialogQueue.catch(() => void 0).then(fn);
    this.dialogQueue = next.catch(() => void 0);
    return next;
  }
  async changeTeam(doc = document) {
    const channelId = this.isTargetChannel(this.api.channels.getCurrentChannelId()) ? this.api.channels.getCurrentChannelId() : this.configuredChannels()[0];
    if (!channelId) return;
    const picked = await this.withDialog(() => askTeam(doc, this.teamFor(channelId)));
    if (!picked) return;
    await this.saveTeam(channelId, picked);
    this.tick(doc);
  }
  // ---- score state -------------------------------------------------------------
  currentTargetChannel() {
    const current = this.api.channels.getCurrentChannelId();
    return this.isTargetChannel(current) ? current : this.configuredChannels()[0];
  }
  async getState(maxAgeMs = API_TTL_MS) {
    if (this.stateCache && Date.now() - this.stateAt < maxAgeMs) return this.stateCache;
    if (this.statePending) return this.statePending;
    const task = (async () => {
      let found = null;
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
  async fromApi() {
    if (this.api.loader !== "electron" || !this.config.apiUrl) return null;
    let timer;
    try {
      const response = await Promise.race([
        this.api.fetch(this.config.apiUrl),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), API_TIMEOUT_MS);
        })
      ]);
      if (!response || response.status < 200 || response.status >= 300) return null;
      return parseGames(JSON.parse(response.body));
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  async fromHistory() {
    const channel = this.currentTargetChannel();
    if (!channel) return null;
    const response = await this.api.userAPI(
      "conversations.history",
      { channel, limit: "80" },
      { signal: this.api.signal, rateLimitRetries: 1 }
    );
    return stateFromHistory(response.messages);
  }
  // ---- before sending -----------------------------------------------------------
  async check(blocks, context) {
    if (!this.isTargetChannel(context.channelId)) return true;
    if (!this.teamsLoaded) await this.loadTeams();
    if (this.api.signal.aborted || this.api.isActive() === false) return true;
    let text = "";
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
      warnFake: this.config.warnFake
    });
    if (plan.kind === "fake") {
      const expected = state ? nextFor(team, state.number) : void 0;
      return this.withDialog(() => confirmFakeNumber(doc, { expected, team }));
    }
    if (plan.kind === "wrong" && typeof plan.expected === "number" && typeof plan.typed === "number") {
      return this.withDialog(
        () => confirmWrongNumber(doc, {
          current: plan.current ?? state?.number ?? 0,
          expected: plan.expected,
          typed: plan.typed,
          team
        })
      );
    }
    if (plan.kind === "double" && typeof plan.expected === "number") {
      return this.withDialog(
        () => confirmDoubleCount(doc, {
          current: plan.current ?? state?.number ?? 0,
          expected: plan.expected,
          team
        })
      );
    }
    return true;
  }
  // ---- marking messages ---------------------------------------------------------
  patchRows() {
    for (const name of ["MessageWrapper", "ThreadRootGeneric", "ThreadReplyGeneric"]) {
      this.api.patchComponent(name, (Original) => {
        return (props) => {
          const version = this.reactionVersion.use();
          void version;
          const msg = props.msg ?? props.message;
          if (!this.config.highlightFakes || !msg) return /* @__PURE__ */ React.createElement(Original, { ...props });
          const channelId = typeof msg.channel === "string" && msg.channel || props.channelId;
          if (!this.isTargetChannel(channelId)) return /* @__PURE__ */ React.createElement(Original, { ...props });
          return /* @__PURE__ */ React.createElement(
            FlaggedRow,
            {
              Original,
              props,
              msg,
              channelId,
              graceMs: this.graceMs(),
              showCounted: this.config.showCounted,
              names: this.reactionNames.get(`${msg.ts}:${channelId}`)
            }
          );
        };
      });
    }
  }
  /** Reaction bars know what a message is wearing; Slack's message objects do not. */
  patchReactions() {
    this.api.patchComponent("ReactionBar", (Original) => {
      return (props) => {
        const names = (props.reactions ?? []).map((reaction) => reaction?.name).filter((name) => !!name);
        const key = reactionKeyFor(props.channelId, props.reactionKey);
        const signature = names.slice().sort().join(",");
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
        return /* @__PURE__ */ React.createElement(Original, { ...props });
      };
    });
  }
  // ---- score bar ----------------------------------------------------------------
  setupHud(doc) {
    if (this.documents.has(doc)) return;
    this.documents.add(doc);
    const timer = window.setInterval(() => this.tick(doc), 1e3);
    this.timers.set(doc, timer);
    this.tick(doc);
  }
  tick(doc) {
    const channelId = this.api.channels.getCurrentChannelId();
    if (!channelId || !this.isTargetChannel(channelId) || !this.config.showHud) {
      this.hud.remove(doc);
      return;
    }
    const team = this.teamFor(channelId);
    this.hud.render(doc, { team, state: this.stateCache });
    if (!team && !this.prompting && !this.prompted.has(channelId) && this.config.team === "ask") {
      this.prompting = true;
      void this.withDialog(() => askTeam(doc)).then(async (picked) => {
        if (picked) await this.saveTeam(channelId, picked);
      }).finally(() => {
        this.prompting = false;
        this.prompted.add(channelId);
      });
    }
    const ttl = this.stateCache?.source === "api" ? API_TTL_MS : HISTORY_TTL_MS;
    if (!this.hudBusy && Date.now() - this.stateAt > ttl) {
      this.hudBusy = true;
      void this.getState(0).catch(() => null).finally(() => {
        this.hudBusy = false;
        this.hud.render(doc, { team: this.teamFor(channelId), state: this.stateCache });
      });
    }
  }
  // ---- styles -------------------------------------------------------------------
  applyStyle() {
    const fake = this.config.fakeColor || "#ec3750";
    const pending = this.config.pendingColor || "#e3a008";
    const counted = this.config.countedColor || "#2eb67d";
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
      "up-vs-down"
    );
  }
};
return module.exports.default;
});
