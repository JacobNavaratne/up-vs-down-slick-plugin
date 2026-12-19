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
  let style = doc.getElementById(STYLE_ID);
  if (!style) {
    style = doc.createElement("style");
    style.id = STYLE_ID;
    (doc.head ?? doc.documentElement).append(style);
  }
  style.textContent = `
    .udv-dialog {
      width: 520px;
      max-width: calc(100vw - 32px);
      box-sizing: border-box;
      padding: 0;
      border: 0;
      border-radius: var(--sk6-modal-radius, var(--sk6-radius-large, 8px));
      background: var(--dt_color-base-pry, #fff);
      color: var(--dt_color-content-pry, #1d1c1d);
      font-family: var(--font-family-default, inherit);
      box-shadow:
        0 0 0 1px rgba(var(--sk_foreground_low, 29, 28, 29), 0.13),
        0 18px 48px 0 rgba(0, 0, 0, 0.1);
      overflow: hidden;
    }
    .udv-dialog::backdrop { background: rgba(0, 0, 0, 0.5); }
    .udv-dialog-form { margin: 0; padding: 20px 28px 0; }
    .udv-dialog h2 {
      font-size: 22px;
      line-height: 1.36;
      font-weight: 700;
      letter-spacing: normal;
      color: var(--dt_color-content-pry, #1d1c1d);
      margin: 0 0 8px;
    }
    .udv-dialog-text {
      font-size: 15px;
      line-height: 1.4667;
      color: var(--dt_color-content-pry, #1d1c1d);
      margin: 0 0 8px;
    }
    .udv-dialog-note {
      font-size: 13px;
      line-height: 1.3847;
      color: var(--dt_color-content-sec, #616061);
      margin: 8px 0 0;
    }
    .udv-dialog-score {
      display: flex;
      align-items: baseline;
      gap: 8px;
      background: var(--dt_color-surf-pry, var(--dt_color-base-sec, #f8f8f8));
      border-radius: 8px;
      padding: 10px 12px;
      margin: 12px 0;
      font-variant-numeric: tabular-nums;
    }
    .udv-dialog-score .udv-from {
      font-size: 15px;
      font-weight: 600;
      color: var(--dt_color-content-sec, #616061);
    }
    .udv-dialog-score .udv-arrow {
      font-size: 15px;
      color: var(--dt_color-content-sec, #616061);
    }
    .udv-dialog-score .udv-to {
      font-size: 22px;
      font-weight: 700;
      color: var(--dt_color-content-pry, #1d1c1d);
    }
    .udv-dialog-score .udv-caption {
      margin-left: auto;
      font-size: 13px;
      color: var(--dt_color-content-sec, #616061);
    }
    .udv-dialog footer {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: 8px;
      margin: 20px -28px 0;
      padding: 0 28px 24px;
    }
    .udv-dialog button {
      font: inherit;
      font-size: 15px;
      font-weight: 700;
      min-width: 80px;
      height: 36px;
      padding: 0 12px 1px;
      border-radius: var(--sk6-button-radius-medium, var(--sk6-radius-large, 8px));
      border: 1px solid var(--dt_color-otl-sec, rgba(0, 0, 0, 0.2));
      background-color: var(--dt_color-base-pry, #fff);
      background-clip: padding-box;
      color: var(--dt_color-content-pry, #1d1c1d);
      cursor: pointer;
      white-space: nowrap;
    }
    .udv-dialog button:hover {
      background-color: var(--dt_color-base-sec, #f8f8f8);
      box-shadow: rgba(0, 0, 0, 0.098) 0 1px 3px, rgba(0, 0, 0, 0.098) 0 1px 2px -1px;
    }
    .udv-dialog button.udv-primary {
      background-color: var(--dt_color-base-inv-hgl-2, #007a5a);
      border-color: transparent;
      color: var(--dt_color-constants-white, #fff);
    }
    .udv-dialog button.udv-primary:hover {
      background-blend-mode: var(--dt_blend-mode-interaction, normal);
      background-image: linear-gradient(
        var(--dt_color-base-inv-hgl-2-hover, rgba(255, 255, 255, 0.12)),
        var(--dt_color-base-inv-hgl-2-hover, rgba(255, 255, 255, 0.12))
      );
      box-shadow: rgba(0, 0, 0, 0.098) 0 1px 3px, rgba(0, 0, 0, 0.098) 0 1px 2px -1px;
    }
    .udv-dialog button.udv-danger {
      background-color: var(--dt_color-base-inv-imp, #e01e5a);
      border-color: transparent;
      color: var(--dt_color-constants-white, #fff);
    }
    .udv-dialog button.udv-danger:hover {
      background-blend-mode: var(--dt_blend-mode-interaction, normal);
      background-image: linear-gradient(
        var(--dt_color-base-inv-imp-hover, rgba(255, 255, 255, 0.12)),
        var(--dt_color-base-inv-imp-hover, rgba(255, 255, 255, 0.12))
      );
      box-shadow: rgba(0, 0, 0, 0.098) 0 1px 3px, rgba(0, 0, 0, 0.098) 0 1px 2px -1px;
    }
    .udv-dialog button.udv-ghost {
      min-width: 0;
      margin-right: auto;
      border-color: transparent;
      background-color: transparent;
      color: var(--dt_color-content-pry, #1d1c1d);
    }
    .udv-dialog button.udv-ghost:hover {
      background-color: var(--dt_color-base-sec, #f8f8f8);
      box-shadow: none;
    }
    .udv-dialog button:focus-visible {
      outline: none;
      box-shadow:
        0 0 0 1px var(--dt_color-otl-hgl-1, #1d9bd1),
        0 0 0 5px color-mix(in srgb, var(--dt_color-otl-hgl-1, #1d9bd1) 30%, transparent);
    }
  `;
}
function openDialog(doc, options) {
  ensureDialogStyle(doc);
  return new Promise((resolve) => {
    const dialog = doc.createElement("dialog");
    dialog.className = "udv-dialog";
    const form = doc.createElement("form");
    form.method = "dialog";
    form.className = "udv-dialog-form";
    const title = doc.createElement("h2");
    title.textContent = options.title;
    const parts = [title];
    if (options.score) {
      const score = doc.createElement("div");
      score.className = "udv-dialog-score";
      if (options.score.from) {
        const from = doc.createElement("span");
        from.className = "udv-from";
        from.textContent = options.score.from;
        score.append(from);
        const arrow = doc.createElement("span");
        arrow.className = "udv-arrow";
        arrow.textContent = "\u2192";
        score.append(arrow);
      }
      const to = doc.createElement("span");
      to.className = "udv-to";
      to.textContent = options.score.to;
      score.append(to);
      if (options.score.caption) {
        const caption = doc.createElement("span");
        caption.className = "udv-caption";
        caption.textContent = options.score.caption;
        score.append(caption);
      }
      parts.push(score);
    }
    if (options.body) {
      const body = doc.createElement("p");
      body.className = "udv-dialog-text";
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
    if (options.dismiss) {
      const dismiss = doc.createElement("button");
      dismiss.type = "button";
      dismiss.className = "udv-ghost";
      dismiss.textContent = options.dismiss.label;
      dismiss.addEventListener("click", () => finish(options.dismiss.id));
      footer.append(dismiss);
    }
    for (const button of options.buttons) {
      const element = doc.createElement("button");
      element.type = "button";
      element.textContent = button.label;
      if (button.primary) element.classList.add("udv-primary");
      if (button.danger) element.classList.add("udv-danger");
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
    body: "Team Up counts up towards +100. Team Down counts down towards -100. You can change this any time.",
    buttons: [
      { id: "up", label: "Team Up", primary: current === "up" },
      { id: "down", label: "Team Down", primary: current === "down" }
    ],
    dismiss: { id: "cancel", label: "Not now" }
  });
  return answer === "up" || answer === "down" ? answer : null;
}
async function confirmWrongNumber(doc, options) {
  const team = options.team === "up" ? "Team Up" : "Team Down";
  const answer = await openDialog(doc, {
    title: "That count is off",
    score: {
      from: signed(options.typed),
      to: signed(options.expected),
      caption: "you typed / next"
    },
    body: `The count is ${signed(options.current)} and you are on ${team}, so your next number is ${signed(
      options.expected
    )}.`,
    note: "Sending it anyway moves the game 5 points the other way.",
    buttons: [
      { id: "edit", label: "Keep editing", autofocus: true },
      { id: "send", label: "Send anyway", danger: true }
    ]
  });
  return answer === "send";
}
async function confirmDoubleCount(doc, options) {
  const team = options.team === "up" ? "Team Up" : "Team Down";
  const answer = await openDialog(doc, {
    title: "You counted last",
    score: { from: signed(options.current), to: signed(options.expected), caption: "last count / next" },
    body: `The bot does not allow two counts in a row. As ${team}, your next number would be ${signed(
      options.expected
    )}, but it will not count right now.`,
    note: "Let somebody else count first, or send it anyway and lose 5 points.",
    buttons: [
      { id: "edit", label: "Keep editing", autofocus: true },
      { id: "send", label: "Send anyway", danger: true }
    ]
  });
  return answer === "send";
}
async function confirmFakeNumber(doc, options) {
  const next = options.team && typeof options.expected === "number" ? ` Your next real number is ${signed(options.expected)}.` : "";
  const answer = await openDialog(doc, {
    title: "The bot will not count this",
    body: `This looks like a number, but the bot ignores it. It may contain an invisible character, or markdown around the digits.${next}`,
    note: "Send it anyway if you are deliberately faking a number.",
    buttons: [
      { id: "edit", label: "Keep editing", autofocus: true },
      { id: "send", label: "Send anyway", danger: true }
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
      <span class="udv-team" data-udv="team"></span>
      <span class="udv-read">
        <span class="udv-count" data-udv="count"></span>
        <span class="udv-next" data-udv="next"></span>
      </span>
      <span class="udv-track" data-udv="track">
        <span class="udv-zero"></span>
        <span class="udv-fill" data-udv="fill"></span>
        <span class="udv-pin" data-udv="pin"></span>
      </span>
      <span class="udv-wins" data-udv="wins"></span>
      <button type="button" class="udv-change" data-udv="change" title="Change your team"></button>
    `;
    root.querySelector('[data-udv="change"]')?.addEventListener("click", () => this.onChangeTeam(doc));
    return root;
  }
  fill(root, model) {
    const team = root.querySelector('[data-udv="team"]');
    const count = root.querySelector('[data-udv="count"]');
    const next = root.querySelector('[data-udv="next"]');
    const track = root.querySelector('[data-udv="track"]');
    const fill = root.querySelector('[data-udv="fill"]');
    const pin = root.querySelector('[data-udv="pin"]');
    const wins = root.querySelector('[data-udv="wins"]');
    const change = root.querySelector('[data-udv="change"]');
    if (!team || !count || !next || !track || !fill || !pin || !wins || !change) return;
    const setText = (element, value) => {
      if (element.textContent !== value) element.textContent = value;
    };
    if (!model.team) {
      setText(team, "Set team");
      delete team.dataset.udvTeam;
      setText(count, "?");
      setText(next, "Pick a team");
      track.dataset.hidden = "true";
      setText(wins, this.wins(model.state));
      setText(change, "Choose team");
      return;
    }
    setText(team, model.team === "up" ? "Team Up" : "Team Down");
    if (team.dataset.udvTeam !== model.team) team.dataset.udvTeam = model.team;
    team.title = model.team === "up" ? "You are on Team Up" : "You are on Team Down";
    setText(change, "Change team");
    if (!model.state) {
      delete track.dataset.hidden;
      delete track.dataset.side;
      setText(count, "?");
      setText(next, "Score unavailable");
      fill.style.width = "0%";
      fill.style.left = "50%";
      pin.style.left = "50%";
      setText(wins, this.wins(model.state));
      return;
    }
    const number = model.state.number;
    setText(count, formatNumber(number));
    setText(next, `Next ${formatNumber(nextFor(model.team, number))}`);
    setText(wins, this.wins(model.state));
    const ratio = Math.max(-100, Math.min(100, number)) / 100;
    delete track.dataset.hidden;
    track.dataset.side = ratio < 0 ? "down" : "up";
    pin.style.left = `${50 + ratio * 50}%`;
    if (ratio >= 0) {
      fill.style.left = "50%";
      fill.style.width = `${ratio * 50}%`;
    } else {
      fill.style.left = `${50 + ratio * 50}%`;
      fill.style.width = `${-ratio * 50}%`;
    }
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
  fake: "Fake number",
  pending: "Waiting for the bot",
  screwed: "Wrong number",
  counted: "Counted"
};
var FLAG_TITLE = {
  fake: "The bot will not count this number",
  pending: "Waiting for the counting bot",
  screwed: "The bot rejected this number",
  counted: "Counted by the bot"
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
  return /* @__PURE__ */ React.createElement("div", { className: `udv-row udv-${shown}` }, /* @__PURE__ */ React.createElement(Original, { ...props }), /* @__PURE__ */ React.createElement("div", { className: "udv-flag", role: "note", title: FLAG_TITLE[shown] }, /* @__PURE__ */ React.createElement("span", { className: "udv-dot" }), FLAG_LABEL[shown]));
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
        --udv-up: #2eb67d;
        --udv-down: #ec3750;
      }
      .udv-hud {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 6px 12px 4px;
        font-family: var(--font-family-default, inherit);
        font-size: 12px;
        line-height: 1.33;
        color: var(--dt_color-content-sec, #616061);
        background: transparent;
        user-select: none;
        overflow: hidden;
      }
      .udv-hud * { box-sizing: border-box; }

      .udv-team {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 24px;
        padding: 0 8px;
        border: 0;
        border-radius: 9999px;
        background: var(--dt_color-base-pry-hover, rgba(0, 0, 0, 0.06));
        color: var(--dt_color-content-pry, #1d1c1d);
        font-size: 12px;
        font-weight: 700;
        white-space: nowrap;
      }
      .udv-team::before {
        content: '';
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--dt_color-content-ter, #999);
      }
      .udv-team[data-udv-team='up']::before { background: var(--udv-up); }
      .udv-team[data-udv-team='down']::before { background: var(--udv-down); }

      .udv-read {
        display: inline-flex;
        align-items: baseline;
        gap: 8px;
        flex: none;
      }
      .udv-count {
        font-size: 15px;
        line-height: 1.4;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        color: var(--dt_color-content-pry, #1d1c1d);
      }
      .udv-next {
        font-size: 12px;
        color: var(--dt_color-content-sec, #616061);
        white-space: nowrap;
      }

      .udv-track {
        position: relative;
        flex: 0 1 150px;
        min-width: 64px;
        height: 4px;
        border-radius: 9999px;
        background: var(--dt_color-otl-ter, rgba(0, 0, 0, 0.13));
      }
      .udv-track[data-hidden='true'] { visibility: hidden; }
      .udv-zero {
        position: absolute;
        left: 50%;
        top: -2px;
        bottom: -2px;
        width: 1px;
        background: var(--dt_color-otl-sec, rgba(0, 0, 0, 0.2));
      }
      .udv-fill {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 0;
        border-radius: 9999px;
      }
      .udv-track[data-side='up'] .udv-fill { background: var(--udv-up); }
      .udv-track[data-side='down'] .udv-fill { background: var(--udv-down); }
      .udv-pin {
        position: absolute;
        top: 50%;
        width: 8px;
        height: 8px;
        margin: -4px 0 0 -4px;
        border-radius: 50%;
        background: var(--dt_color-content-pry, #1d1c1d);
        box-shadow: 0 0 0 2px var(--dt_color-base-pry, #fff);
      }

      .udv-wins {
        font-size: 12px;
        color: var(--dt_color-content-sec, #616061);
        white-space: nowrap;
      }
      .udv-change {
        margin-left: auto;
        border: 0;
        background: transparent;
        padding: 2px 4px;
        border-radius: 4px;
        font: inherit;
        font-size: 12px;
        font-weight: 600;
        color: var(--dt_color-content-hgl-1, var(--dt_color-content-sec, #616061));
        cursor: pointer;
        white-space: nowrap;
      }
      .udv-change:hover {
        text-decoration: underline;
        background: var(--dt_color-base-pry-hover, rgba(0, 0, 0, 0.06));
      }

      @media (max-width: 760px) {
        .udv-wins { display: none; }
        .udv-track { flex-basis: 90px; }
      }

      .udv-row { position: relative; }
      .udv-row.udv-fake,
      .udv-row.udv-screwed {
        border-radius: 6px;
        box-shadow: inset 3px 0 0 var(--udv-fake);
        background: color-mix(in srgb, var(--udv-fake) 7%, transparent);
      }
      .udv-row.udv-pending {
        border-radius: 6px;
        box-shadow: inset 3px 0 0 var(--udv-pending);
        background: color-mix(in srgb, var(--udv-pending) 7%, transparent);
      }
      .udv-row.udv-counted {
        border-radius: 6px;
        box-shadow: inset 3px 0 0 var(--udv-count);
      }
      .udv-flag {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 24px;
        margin: 4px 0 8px 12px;
        padding: 0 8px;
        border: 0;
        border-radius: 9999px;
        font-size: 12px;
        font-weight: 600;
        line-height: 1;
      }
      .udv-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: currentColor;
      }
      .udv-fake .udv-flag,
      .udv-screwed .udv-flag {
        color: var(--udv-fake);
        background: color-mix(in srgb, var(--udv-fake) 14%, transparent);
      }
      .udv-pending .udv-flag {
        color: var(--udv-pending);
        background: color-mix(in srgb, var(--udv-pending) 16%, transparent);
      }
      .udv-counted .udv-flag {
        color: var(--udv-count);
        background: color-mix(in srgb, var(--udv-count) 14%, transparent);
      }
`,
      "up-vs-down"
    );
  }
};
return module.exports.default;
});
