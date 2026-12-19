// The scoreboard strip above Slack's message box. It lives in the page DOM
// rather than inside a React patch so it survives Slack's composer reshuffles.

import { formatNumber, nextFor, type GameState, type Team } from './game.ts';

export type HudModel = {
  team: Team | null;
  state: GameState | null;
};

const HUD_SELECTOR = '[data-udv-hud]';

export class Hud {
  private roots = new Map<Document, HTMLElement>();

  constructor(private readonly onChangeTeam: (doc: Document) => void) {}

  render(doc: Document, model: HudModel) {
    const container = doc.querySelector<HTMLElement>('.p-message_pane_input_inner_main');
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

  remove(doc: Document) {
    const root = this.roots.get(doc);
    root?.remove();
    this.roots.delete(doc);
  }

  destroy() {
    for (const root of this.roots.values()) root.remove();
    this.roots.clear();
  }

  has(doc: Document): boolean {
    return !!doc.querySelector(HUD_SELECTOR);
  }

  private create(doc: Document): HTMLElement {
    const root = doc.createElement('div');
    root.className = 'udv-hud';
    root.dataset.udvHud = '1';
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
    root.querySelector('[data-udv="change"]')?.addEventListener('click', () => this.onChangeTeam(doc));
    return root;
  }

  private fill(root: HTMLElement, model: HudModel) {
    const team = root.querySelector<HTMLElement>('[data-udv="team"]');
    const count = root.querySelector<HTMLElement>('[data-udv="count"]');
    const next = root.querySelector<HTMLElement>('[data-udv="next"]');
    const track = root.querySelector<HTMLElement>('[data-udv="track"]');
    const fill = root.querySelector<HTMLElement>('[data-udv="fill"]');
    const pin = root.querySelector<HTMLElement>('[data-udv="pin"]');
    const wins = root.querySelector<HTMLElement>('[data-udv="wins"]');
    const change = root.querySelector<HTMLButtonElement>('[data-udv="change"]');
    if (!team || !count || !next || !track || !fill || !pin || !wins || !change) return;

    const setText = (element: HTMLElement, value: string) => {
      if (element.textContent !== value) element.textContent = value;
    };

    if (!model.team) {
      setText(team, 'Set team');
      delete team.dataset.udvTeam;
      setText(count, '?');
      setText(next, 'Pick a team');
      track.dataset.hidden = 'true';
      setText(wins, this.wins(model.state));
      setText(change, 'Choose team');
      return;
    }

    setText(team, model.team === 'up' ? 'Team Up' : 'Team Down');
    if (team.dataset.udvTeam !== model.team) team.dataset.udvTeam = model.team;
    team.title = model.team === 'up' ? 'You are on Team Up' : 'You are on Team Down';
    setText(change, 'Change team');

    if (!model.state) {
      delete track.dataset.hidden;
      delete track.dataset.side;
      setText(count, '?');
      setText(next, 'Score unavailable');
      fill.style.width = '0%';
      fill.style.left = '50%';
      pin.style.left = '50%';
      setText(wins, this.wins(model.state));
      return;
    }

    const number = model.state.number;
    setText(count, formatNumber(number));
    setText(next, `Next ${formatNumber(nextFor(model.team, number))}`);
    setText(wins, this.wins(model.state));

    const ratio = Math.max(-100, Math.min(100, number)) / 100;
    delete track.dataset.hidden;
    track.dataset.side = ratio < 0 ? 'down' : 'up';
    pin.style.left = `${50 + ratio * 50}%`;
    if (ratio >= 0) {
      fill.style.left = '50%';
      fill.style.width = `${ratio * 50}%`;
    } else {
      fill.style.left = `${50 + ratio * 50}%`;
      fill.style.width = `${-ratio * 50}%`;
    }
  }

  private wins(state: GameState | null): string {
    if (state && typeof state.upWins === 'number' && typeof state.downWins === 'number') {
      return `Up ${state.upWins} \u00b7 Down ${state.downWins}`;
    }
    return '';
  }
}
