// Native <dialog> boxes in a scorecard style: sharp corners, lettered labels,
// tabular numbers and Slack's own theme variables. Native dialogs keep Slack's
// focus trap out of the way and close on Escape.

import type { Team } from './game.ts';

export type DialogButton = {
  id: string;
  label: string;
  primary?: boolean;
  danger?: boolean;
  autofocus?: boolean;
  accent?: 'up' | 'down';
  wide?: boolean;
};

export type DialogOptions = {
  kicker?: string;
  title: string;
  body?: string;
  note?: string;
  score?: { from?: string; to: string; caption?: string };
  buttons: DialogButton[];
  dismiss?: { id: string; label: string };
  tone?: 'info' | 'warn' | 'fake' | 'team';
};

const STYLE_ID = 'udv-dialog-style';

export function ensureDialogStyle(doc: Document) {
  let style = doc.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = doc.createElement('style');
    style.id = STYLE_ID;
    (doc.head ?? doc.documentElement).append(style);
  }
  // Always rewrite it: a plugin update can leave the previous version's sheet behind.
  style.textContent = `
    .udv-dialog {
      width: 470px;
      max-width: calc(100vw - 32px);
      box-sizing: border-box;
      position: relative;
      padding: 22px 24px 20px;
      border: 1px solid var(--dt_color-otl-ter, #666);
      border-radius: 3px;
      background: var(--dt_color-base-pry, #fff);
      color: var(--dt_color-content-pry, #1d1c1d);
      font: inherit;
      font-family: var(--font-family-default, inherit);
      box-shadow: 0 28px 80px #00000059;
      overflow: hidden;
    }
    .udv-dialog::before {
      content: '';
      position: absolute;
      inset: 0 0 auto;
      height: 3px;
      background: var(--dt_color-content-pry, #1d1c1d);
      opacity: 0.85;
    }
    .udv-dialog[data-tone='warn']::before { background: var(--udv-pending, #e3a008); opacity: 1; }
    .udv-dialog[data-tone='fake']::before { background: var(--udv-fake, #ec3750); opacity: 1; }
    .udv-dialog[data-tone='team']::before {
      background: linear-gradient(90deg, var(--udv-up, #2eb67d) 0 50%, var(--udv-down, #ec3750) 50% 100%);
      opacity: 1;
    }
    .udv-dialog::backdrop { background: #000000a6; }
    .udv-dialog-kicker {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--dt_color-content-sec, #616061);
      margin-bottom: 4px;
    }
    .udv-dialog-kicker b { font-weight: 800; color: var(--dt_color-content-pry, #1d1c1d); }
    .udv-dialog[data-tone='fake'] .udv-dialog-kicker b { color: var(--udv-fake, #ec3750); }
    .udv-dialog[data-tone='warn'] .udv-dialog-kicker b { color: #b07a00; }
    .udv-dialog h2 {
      font-size: 20px;
      line-height: 1.25;
      letter-spacing: -0.015em;
      margin: 0 0 14px;
    }
    .udv-dialog p {
      margin: 0 0 12px;
      font-size: 13.5px;
      line-height: 1.55;
    }
    .udv-dialog .udv-dialog-note {
      font-size: 12px;
      line-height: 1.5;
      color: var(--dt_color-content-sec, #616061);
      margin-bottom: 0;
    }
    .udv-dialog-score {
      display: flex;
      align-items: baseline;
      gap: 12px;
      padding: 10px 0 12px;
      margin: 0 0 12px;
      border-top: 1px solid var(--dt_color-otl-sec, #e2e2e2);
      border-bottom: 1px solid var(--dt_color-otl-sec, #e2e2e2);
      font-family: inherit;
      font-variant-numeric: tabular-nums;
    }
    .udv-dialog-score .udv-from {
      font-size: 26px;
      color: var(--dt_color-content-sec, #616061);
    }
    .udv-dialog-score .udv-arrow {
      font-size: 16px;
      color: var(--dt_color-content-sec, #616061);
    }
    .udv-dialog-score .udv-to {
      font-size: 26px;
      font-weight: 800;
    }
    .udv-dialog-score .udv-caption {
      margin-left: auto;
      font-family: inherit;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--dt_color-content-sec, #616061);
    }
    .udv-dialog[data-tone='warn'] .udv-to { color: var(--udv-pending, #b07a00); }
    .udv-dialog[data-tone='fake'] .udv-to { color: var(--udv-fake, #ec3750); }
    .udv-dialog footer {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 20px;
    }
    .udv-dialog button {
      font: inherit;
      font-size: 12.5px;
      font-weight: 700;
      padding: 8px 14px;
      border-radius: 2px;
      border: 1px solid var(--dt_color-otl-pry, #999);
      background: transparent;
      color: inherit;
      cursor: pointer;
    }
    .udv-dialog button:hover { background: var(--dt_color-base-sec, #f4f4f4); }
    .udv-dialog button.udv-primary {
      background: var(--dt_color-content-pry, #1d1c1d);
      border-color: var(--dt_color-content-pry, #1d1c1d);
      color: var(--dt_color-base-pry, #fff);
    }
    .udv-dialog button.udv-primary:hover { filter: brightness(1.15); }
    .udv-dialog button.udv-danger {
      color: var(--udv-fake, #ec3750);
      border-color: var(--udv-fake, #ec3750);
      background: transparent;
    }
    .udv-dialog button.udv-danger:hover {
      background: color-mix(in srgb, var(--udv-fake, #ec3750) 12%, transparent);
    }
    .udv-dialog button.udv-wide { flex: 1 1 0; }
    .udv-dialog button.udv-accent-up {
      border-left: 3px solid var(--udv-up, #2eb67d);
      text-align: left;
    }
    .udv-dialog button.udv-accent-down {
      border-left: 3px solid var(--udv-down, #ec3750);
      text-align: left;
    }
    .udv-dialog .udv-dismiss {
      display: block;
      margin: 12px auto 0;
      padding: 2px 4px;
      border: 0;
      background: transparent;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--dt_color-content-sec, #616061);
      text-decoration: underline;
      text-underline-offset: 2px;
    }
    .udv-dialog button:focus-visible { outline: 2px solid #1d9bd1; outline-offset: 2px; }
  `;
}

export function openDialog(doc: Document, options: DialogOptions): Promise<string | null> {
  ensureDialogStyle(doc);
  return new Promise((resolve) => {
    const dialog = doc.createElement('dialog');
    dialog.className = 'udv-dialog';
    if (options.tone) dialog.dataset.tone = options.tone;

    const form = doc.createElement('form');
    form.method = 'dialog';

    const kicker = doc.createElement('div');
    kicker.className = 'udv-dialog-kicker';
    kicker.innerHTML = `<span>Up vs Down</span><b></b>`;
    const kickerLabel = kicker.querySelector('b') as HTMLElement;
    kickerLabel.textContent = options.kicker ?? 'Count check';

    const title = doc.createElement('h2');
    title.textContent = options.title;

    const parts: HTMLElement[] = [kicker, title];

    if (options.score) {
      const score = doc.createElement('div');
      score.className = 'udv-dialog-score';
      if (options.score.from) {
        const from = doc.createElement('span');
        from.className = 'udv-from';
        from.textContent = options.score.from;
        score.append(from);
        const arrow = doc.createElement('span');
        arrow.className = 'udv-arrow';
        arrow.textContent = '\u2192';
        score.append(arrow);
      }
      const to = doc.createElement('span');
      to.className = 'udv-to';
      to.textContent = options.score.to;
      score.append(to);
      if (options.score.caption) {
        const caption = doc.createElement('span');
        caption.className = 'udv-caption';
        caption.textContent = options.score.caption;
        score.append(caption);
      }
      parts.push(score);
    }

    if (options.body) {
      const body = doc.createElement('p');
      body.textContent = options.body;
      parts.push(body);
    }
    if (options.note) {
      const note = doc.createElement('p');
      note.className = 'udv-dialog-note';
      note.textContent = options.note;
      parts.push(note);
    }

    const footer = doc.createElement('footer');
    let settled = false;
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      dialog.close();
      dialog.remove();
      doc.removeEventListener('keydown', onKeydown, true);
      resolve(value);
    };

    for (const button of options.buttons) {
      const element = doc.createElement('button');
      element.type = 'button';
      element.textContent = button.label;
      if (button.primary) element.className = 'udv-primary';
      if (button.danger) element.className = 'udv-danger';
      if (button.wide) element.classList.add('udv-wide');
      if (button.accent) element.classList.add(`udv-accent-${button.accent}`);
      if (button.autofocus) element.autofocus = true;
      element.addEventListener('click', () => finish(button.id));
      footer.append(element);
    }

    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        finish(null);
      }
    };

    form.append(...parts, footer);
    if (options.dismiss) {
      const dismiss = doc.createElement('button');
      dismiss.type = 'button';
      dismiss.className = 'udv-dismiss';
      dismiss.textContent = options.dismiss.label;
      dismiss.addEventListener('click', () => finish(options.dismiss!.id));
      form.append(dismiss);
    }
    dialog.append(form);
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finish(null);
    });
    dialog.addEventListener('close', () => finish(null));
    dialog.addEventListener('keydown', (event) => event.stopPropagation());
    dialog.addEventListener('keyup', (event) => event.stopPropagation());
    doc.body.append(dialog);
    doc.addEventListener('keydown', onKeydown, true);
    try {
      dialog.showModal();
    } catch {
      dialog.remove();
      doc.removeEventListener('keydown', onKeydown, true);
      resolve(null);
    }
  });
}

export async function askTeam(doc: Document, current?: Team | null): Promise<Team | null> {
  const answer = await openDialog(doc, {
    kicker: current ? 'Change team' : 'Team check',
    title: current ? 'Change your team' : 'Which side are you on?',
    body: 'Team Up counts towards +100. Team Down counts towards -100. Your answer is remembered for this channel and you can change it any time.',
    tone: 'team',
    buttons: [
      { id: 'up', label: 'Team Up', accent: 'up', wide: true, primary: current === 'up' },
      { id: 'down', label: 'Team Down', accent: 'down', wide: true, primary: current === 'down' },
    ],
    dismiss: { id: 'cancel', label: 'Not now' },
  });
  return answer === 'up' || answer === 'down' ? answer : null;
}

export async function confirmWrongNumber(
  doc: Document,
  options: { current: number; expected: number; typed: number; team: Team },
): Promise<boolean> {
  const team = options.team === 'up' ? 'Team Up' : 'Team Down';
  const answer = await openDialog(doc, {
    kicker: 'Wrong number',
    title: 'That count is off',
    score: {
      from: signed(options.typed),
      to: signed(options.expected),
      caption: 'typed / needed',
    },
    body: `The count is ${signed(options.current)} and you are on ${team}, so your next number is ${signed(
      options.expected,
    )}.`,
    note: 'Sending it anyway moves the game 5 points the other way.',
    tone: 'warn',
    buttons: [
      { id: 'edit', label: 'Keep editing', primary: true, autofocus: true },
      { id: 'send', label: 'Send anyway', danger: true },
    ],
  });
  return answer === 'send';
}

export async function confirmDoubleCount(
  doc: Document,
  options: { current: number; expected: number; team: Team },
): Promise<boolean> {
  const team = options.team === 'up' ? 'Team Up' : 'Team Down';
  const answer = await openDialog(doc, {
    kicker: 'Double count',
    title: 'You counted last',
    score: { from: signed(options.current), to: signed(options.expected), caption: 'last / next' },
    body: `The bot does not allow two counts in a row. As ${team}, your next number would be ${signed(
      options.expected,
    )}, but it will not count right now.`,
    note: 'Let somebody else count first, or send it anyway and lose 5 points.',
    tone: 'warn',
    buttons: [
      { id: 'edit', label: 'Keep editing', primary: true, autofocus: true },
      { id: 'send', label: 'Send anyway', danger: true },
    ],
  });
  return answer === 'send';
}

export async function confirmFakeNumber(
  doc: Document,
  options: { expected?: number; team?: Team | null },
): Promise<boolean> {
  const next =
    options.team && typeof options.expected === 'number'
      ? ` Your next real number is ${signed(options.expected)}.`
      : '';
  const answer = await openDialog(doc, {
    kicker: 'Fake number',
    title: 'The bot will not count this',
    body: `This looks like a number but the bot ignores it. It may contain an invisible character, or markdown around the digits.${next}`,
    note: 'Send it anyway if you are deliberately faking a number.',
    tone: 'fake',
    buttons: [
      { id: 'edit', label: 'Keep editing', primary: true, autofocus: true },
      { id: 'send', label: 'Send anyway', danger: true },
    ],
  });
  return answer === 'send';
}

function signed(value: number): string {
  return String(value).replace('-', '\u2212');
}
