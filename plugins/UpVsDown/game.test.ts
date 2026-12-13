import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyMessage,
  formatNumber,
  looksLikeCount,
  nextFor,
  parseCount,
  parseGames,
  planCheck,
  stateFromHistory,
  type GameState,
} from './game.ts';

const ZWSP = '\u200B';
const LRM = '\u200E';

test('parseCount matches the bot for plain numbers', () => {
  assert.equal(parseCount('-9').value, -9);
  assert.equal(parseCount('  -9 ').value, -9);
  assert.equal(parseCount('+7').value, 7);
  assert.equal(parseCount('-9 lol').value, -9);
  assert.equal(parseCount('9abc').value, 9);
});

test('parseCount treats invisible characters as fake', () => {
  const hidden = parseCount(`-${ZWSP}7`);
  assert.equal(hidden.value, null);
  assert.equal(hidden.looksLikeNumber, true);

  const ltr = parseCount(`${LRM}-10`);
  assert.equal(ltr.value, null);
  assert.equal(ltr.looksLikeNumber, true);
});

test('parseCount treats markdown and unicode minus as fake', () => {
  assert.deepEqual([parseCount('*-245*').value, parseCount('*-245*').looksLikeNumber], [null, true]);
  assert.deepEqual([parseCount('_-756_').value, parseCount('_-756_').looksLikeNumber], [null, true]);
  assert.deepEqual([parseCount('~-57~').value, parseCount('~-57~').looksLikeNumber], [null, true]);
  assert.deepEqual([parseCount('\u22129').value, parseCount('\u22129').looksLikeNumber], [null, true]);
});

test('parseCount ignores chat', () => {
  assert.equal(parseCount('hello').looksLikeNumber, false);
  assert.equal(parseCount(':67:').looksLikeNumber, false);
  assert.equal(parseCount('nice one').looksLikeNumber, false);
  assert.equal(parseCount('').looksLikeNumber, false);
  assert.equal(looksLikeCount('hi 5'), false);
});

test('nextFor counts in each team direction', () => {
  assert.equal(nextFor('up', -9), -8);
  assert.equal(nextFor('down', -9), -10);
  assert.equal(nextFor('up', 99), 100);
  assert.equal(nextFor('down', -99), -100);
});

test('parseGames reads the score API', () => {
  const state = parseGames([{ id: 1, number: -9, lastCounter: 'U1', upTeamWins: 359, downTeamWins: 281 }]);
  assert.deepEqual(state, {
    number: -9,
    lastCounter: 'U1',
    upWins: 359,
    downWins: 281,
    source: 'api',
  });
  assert.equal(parseGames([]), null);
  assert.equal(parseGames('nope'), null);
  assert.equal(parseGames([{ number: 'x' }]), null);
});

test('parseGames treats a finished game as reset', () => {
  assert.equal(parseGames([{ number: 100, lastCounter: 'U1' }])?.number, 0);
});

test('stateFromHistory finds the newest counted message', () => {
  const messages = [
    { text: '-7', user: 'U2' },
    { text: '-8', user: 'U2', reactions: [{ name: 'white_check_mark', count: 1 }] },
    { text: '-9', user: 'U3', reactions: [{ name: 'white_check_mark', count: 1 }] },
    { text: 'chat', user: 'U2' },
  ];
  assert.deepEqual(stateFromHistory(messages), { number: -8, lastCounter: 'U2', source: 'history' });
});

test('stateFromHistory skips threads and subtitle messages', () => {
  const messages = [
    { text: '-12', user: 'U9', thread_ts: '1', reactions: [{ name: 'white_check_mark' }] },
    { text: '-11', user: 'U9', subtype: 'bot_message', reactions: [{ name: 'white_check_mark' }] },
  ];
  assert.equal(stateFromHistory(messages), null);
});

test('stateFromHistory resets after a win', () => {
  const messages = [{ text: '-100', user: 'U9', reactions: [{ name: 'white_check_mark' }, { name: 'tada' }] }];
  assert.deepEqual(stateFromHistory(messages), { number: 0, lastCounter: null, source: 'history' });
});

test('classifyMessage marks counted, screwed, pending and fake', () => {
  const now = 1_000_000;
  const options = { now, graceMs: 6000 };
  assert.equal(
    classifyMessage({ text: '-9', ts: String((now - 60_000) / 1000), reactions: [{ name: 'white_check_mark' }] }, options),
    'counted',
  );
  assert.equal(
    classifyMessage({ text: '-9', ts: String((now - 60_000) / 1000), reactions: [{ name: 'bangbang' }] }, options),
    'screwed',
  );
  assert.equal(classifyMessage({ text: '-9', ts: String((now - 1000) / 1000) }, options), 'pending');
  assert.equal(classifyMessage({ text: '-9', ts: String((now - 60_000) / 1000) }, options), 'fake');
  assert.equal(classifyMessage({ text: `-${ZWSP}9`, ts: String((now - 60_000) / 1000) }, options), 'fake');
  assert.equal(classifyMessage({ text: 'hello', ts: String((now - 60_000) / 1000) }, options), null);
});

test('classifyMessage accepts reactions from Slack’s reaction bar', () => {
  const now = 1_000_000;
  const options = { now, graceMs: 6000 };
  const message = { text: '-9', ts: String((now - 60_000) / 1000) };
  assert.equal(classifyMessage(message, options), 'fake');
  assert.equal(classifyMessage(message, { ...options, reactionNames: new Set(['white_check_mark']) }), 'counted');
  assert.equal(classifyMessage(message, { ...options, reactionNames: new Set(['bangbang']) }), 'screwed');
});

test('classifyMessage leaves threads and bot messages alone', () => {
  const now = 1_000_000;
  assert.equal(classifyMessage({ text: '-9', thread_ts: '1' }, { now, graceMs: 1 }), null);
  assert.equal(classifyMessage({ text: '-9', subtype: 'bot_message' }, { now, graceMs: 1 }), null);
});

const state: GameState = { number: -9, lastCounter: 'ULAST', source: 'api' };

test('planCheck accepts the right number', () => {
  assert.deepEqual(
    planCheck({ text: '-10', team: 'down', state, selfUserId: 'UME', warnDouble: true, warnWrong: true, warnFake: true }),
    { kind: 'ok', expected: -10, current: -9, typed: -10, team: 'down' },
  );
  assert.equal(
    planCheck({ text: '-8', team: 'up', state, selfUserId: 'UME', warnDouble: true, warnWrong: true, warnFake: true }).kind,
    'ok',
  );
});

test('planCheck catches the wrong number, even for the other team', () => {
  const wrong = planCheck({
    text: '-10',
    team: 'up',
    state,
    selfUserId: 'UME',
    warnDouble: true,
    warnWrong: true,
    warnFake: true,
  });
  assert.equal(wrong.kind, 'wrong');
  assert.equal(wrong.expected, -8);
});

test('planCheck catches a double count', () => {
  const double = planCheck({
    text: '-10',
    team: 'down',
    state,
    selfUserId: 'ULAST',
    warnDouble: true,
    warnWrong: true,
    warnFake: true,
  });
  assert.equal(double.kind, 'double');
});

test('planCheck can be turned off in settings', () => {
  assert.equal(
    planCheck({ text: '-3', team: 'down', state, selfUserId: 'UME', warnDouble: false, warnWrong: false, warnFake: false })
      .kind,
    'ok',
  );
});

test('planCheck flags a fake number before a wrong one', () => {
  assert.equal(
    planCheck({ text: `-${ZWSP}10`, team: 'down', state, selfUserId: 'UME', warnDouble: true, warnWrong: true, warnFake: true })
      .kind,
    'fake',
  );
  assert.equal(
    planCheck({ text: `-${ZWSP}10`, team: 'down', state, selfUserId: 'UME', warnDouble: true, warnWrong: true, warnFake: false })
      .kind,
    'ok',
  );
});

test('planCheck asks for a team when it does not know one', () => {
  assert.equal(
    planCheck({ text: '-10', team: null, state, selfUserId: 'UME', warnDouble: true, warnWrong: true, warnFake: true }).kind,
    'no-team',
  );
});

test('planCheck stays quiet when the score is unknown', () => {
  assert.equal(
    planCheck({ text: '-3', team: 'down', state: null, selfUserId: 'UME', warnDouble: true, warnWrong: true, warnFake: true })
      .kind,
    'ok',
  );
});

test('formatNumber uses a typographic minus', () => {
  assert.equal(formatNumber(-9), '\u22129');
  assert.equal(formatNumber(12), '12');
});
