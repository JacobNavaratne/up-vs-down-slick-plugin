// The score bar above Slack's message box. It lives in the page DOM rather
// than inside a React patch so it survives Slack's composer reshuffles and
// works in pop-out windows too.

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
      <span class="udv-hud-team" data-udv="team"></span>
      <span class="udv-hud-count" data-udv="count"></span>
      <span class="udv-hud-next" data-udv="next"></span>
      <span class="udv-hud-wins" data-udv="wins"></span>
      <button type="button" class="udv-hud-change" data-udv="change"></button>
    `;
    root.querySelector('[data-udv="change"]')?.addEventListener('click', () => this.onChangeTeam(doc));
    return root;
  }

  private fill(root: HTMLElement, model: HudModel) {
    const team = root.querySelector<HTMLElement>('[data-udv="team"]');
    const count = root.querySelector<HTMLElement>('[data-udv="count"]');
    const next = root.querySelector<HTMLElement>('[data-udv="next"]');
    const wins = root.querySelector<HTMLElement>('[data-udv="wins"]');
    const change = root.querySelector<HTMLButtonElement>('[data-udv="change"]');
    if (!team || !count || !next || !wins || !change) return;

    const setText = (element: HTMLElement, value: string) => {
      if (element.textContent !== value) element.textContent = value;
    };

    if (!model.team) {
      setText(team, 'Up vs Down');
      setText(count, '');
      setText(next, 'Pick your team to see your next number.');
      setText(wins, this.wins(model.state));
      setText(change, 'Choose team');
      return;
    }

    setText(team, model.team === 'up' ? 'Team Up' : 'Team Down');
    if (team.dataset.udvTeam !== model.team) team.dataset.udvTeam = model.team;
    if (model.state) {
      setText(count, formatNumber(model.state.number));
      setText(next, `next ${formatNumber(nextFor(model.team, model.state.number))}`);
    } else {
      setText(count, '?');
      setText(next, 'score unavailable');
    }
    setText(wins, this.wins(model.state));
    setText(change, 'Change team');
  }

  private wins(state: GameState | null): string {
    if (state && typeof state.upWins === 'number' && typeof state.downWins === 'number') {
      return `Up ${state.upWins} · Down ${state.downWins}`;
    }
    return '';
  }
}
