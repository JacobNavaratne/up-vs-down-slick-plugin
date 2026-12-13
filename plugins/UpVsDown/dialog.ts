// Small native <dialog> boxes, styled with Slack's own theme variables.
// Native dialogs keep Slack's focus trap out of the way and close on Escape.

import type { Team } from './game.ts';

export type DialogButton = {
  id: string;
  label: string;
  primary?: boolean;
  danger?: boolean;
  autofocus?: boolean;
};

export type DialogOptions = {
  title: string;
  body?: string;
  note?: string;
  buttons: DialogButton[];
  tone?: 'info' | 'warn' | 'fake';
};

const STYLE_ID = 'udv-dialog-style';

export function ensureDialogStyle(doc: Document) {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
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

export function openDialog(doc: Document, options: DialogOptions): Promise<string | null> {
  ensureDialogStyle(doc);
  return new Promise((resolve) => {
    const dialog = doc.createElement('dialog');
    dialog.className = 'udv-dialog';
    if (options.tone === 'fake' || options.tone === 'warn') {
      dialog.style.borderLeft = `4px solid var(--udv-${
        options.tone === 'fake' ? 'fake' : 'pending'
      }, ${options.tone === 'fake' ? '#ec3750' : '#e3a008'})`;
    }

    const form = doc.createElement('form');
    form.method = 'dialog';

    const title = doc.createElement('h2');
    title.textContent = options.title;

    const parts: HTMLElement[] = [title];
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
    title: current ? 'Change your team' : 'Which team are you on?',
    body: 'Team Up counts up towards +100. Team Down counts down towards -100. The plugin remembers your answer for this channel.',
    note: 'You can change this later in Slick Preferences, or with the Change team button above the message box.',
    buttons: [
      { id: 'up', label: 'Team Up', primary: current === 'up' },
      { id: 'down', label: 'Team Down', primary: current === 'down' },
      { id: 'cancel', label: 'Not now', autofocus: true },
    ],
  });
  return answer === 'up' || answer === 'down' ? answer : null;
}

export async function confirmWrongNumber(
  doc: Document,
  options: { current: number; expected: number; typed: number; team: Team },
): Promise<boolean> {
  const team = options.team === 'up' ? 'Team Up' : 'Team Down';
  const answer = await openDialog(doc, {
    title: 'That number looks wrong',
    body: `The count is ${signed(options.current)}. You are on ${team}, so your next number is ${signed(
      options.expected,
    )}. You typed ${signed(options.typed)}.`,
    note: 'Sending it anyway will make the bot move the game 5 points the other way.',
    tone: 'warn',
    buttons: [
      { id: 'edit', label: 'Keep editing', primary: true, autofocus: true },
      { id: 'send', label: 'Send anyway' },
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
    title: 'You counted last',
    body: `The last count was yours (${signed(options.current)}). The bot does not allow two counts in a row. As ${team}, your next number would be ${signed(
      options.expected,
    )}, but it will not count right now.`,
    note: 'Let somebody else count first, or send it anyway and lose 5 points.',
    tone: 'warn',
    buttons: [
      { id: 'edit', label: 'Keep editing', primary: true, autofocus: true },
      { id: 'send', label: 'Send anyway' },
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
    title: 'The bot will not count this',
    body: `This looks like a number but the bot ignores it. It may contain an invisible character, or markdown around the digits.${next}`,
    note: 'Send it anyway if you are deliberately faking a number.',
    tone: 'fake',
    buttons: [
      { id: 'edit', label: 'Keep editing', primary: true, autofocus: true },
      { id: 'send', label: 'Send anyway' },
    ],
  });
  return answer === 'send';
}

function signed(value: number): string {
  return String(value).replace('-', '\u2212');
}
