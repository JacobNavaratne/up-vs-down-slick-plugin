// Confirmation boxes in Slack's own modal style: a 520px card on base-pry,
// 8px radius, 22px title, 15px body and Slack's medium buttons. Colours come
// from Slack's theme variables so it looks native in every theme.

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
  score?: { from?: string; to: string; caption?: string };
  buttons: DialogButton[];
  dismiss?: { id: string; label: string };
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

export function openDialog(doc: Document, options: DialogOptions): Promise<string | null> {
  ensureDialogStyle(doc);
  return new Promise((resolve) => {
    const dialog = doc.createElement('dialog');
    dialog.className = 'udv-dialog';

    const form = doc.createElement('form');
    form.method = 'dialog';
    form.className = 'udv-dialog-form';

    const title = doc.createElement('h2');
    title.textContent = options.title;

    const parts: HTMLElement[] = [title];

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
      body.className = 'udv-dialog-text';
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

    if (options.dismiss) {
      const dismiss = doc.createElement('button');
      dismiss.type = 'button';
      dismiss.className = 'udv-ghost';
      dismiss.textContent = options.dismiss.label;
      dismiss.addEventListener('click', () => finish(options.dismiss!.id));
      footer.append(dismiss);
    }

    for (const button of options.buttons) {
      const element = doc.createElement('button');
      element.type = 'button';
      element.textContent = button.label;
      if (button.primary) element.classList.add('udv-primary');
      if (button.danger) element.classList.add('udv-danger');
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
    body: 'Team Up counts up towards +100. Team Down counts down towards -100. You can change this any time.',
    buttons: [
      { id: 'up', label: 'Team Up', primary: current === 'up' },
      { id: 'down', label: 'Team Down', primary: current === 'down' },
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
    title: 'That count is off',
    score: {
      from: signed(options.typed),
      to: signed(options.expected),
      caption: 'you typed / next',
    },
    body: `The count is ${signed(options.current)} and you are on ${team}, so your next number is ${signed(
      options.expected,
    )}.`,
    note: 'Sending it anyway moves the game 5 points the other way.',
    buttons: [
      { id: 'edit', label: 'Keep editing', autofocus: true },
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
    title: 'You counted last',
    score: { from: signed(options.current), to: signed(options.expected), caption: 'last count / next' },
    body: `The bot does not allow two counts in a row. As ${team}, your next number would be ${signed(
      options.expected,
    )}, but it will not count right now.`,
    note: 'Let somebody else count first, or send it anyway and lose 5 points.',
    buttons: [
      { id: 'edit', label: 'Keep editing', autofocus: true },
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
    title: 'The bot will not count this',
    body: `This looks like a number, but the bot ignores it. It may contain an invisible character, or markdown around the digits.${next}`,
    note: 'Send it anyway if you are deliberately faking a number.',
    buttons: [
      { id: 'edit', label: 'Keep editing', autofocus: true },
      { id: 'send', label: 'Send anyway', danger: true },
    ],
  });
  return answer === 'send';
}

function signed(value: number): string {
  return String(value).replace('-', '\u2212');
}
