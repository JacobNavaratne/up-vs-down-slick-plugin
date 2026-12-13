import type { PluginCategory, SettingsSchema } from '$slick';

export const id = 'UpVsDown';
export const pluginName = 'Up vs Down';
export const description =
  'Scores Hack Club’s up vs down game for you: picks your team, shows the next number, warns before a wrong or fake count, and marks numbers the bot never counted.';
export const category: PluginCategory = 'channels';
export const defaultEnabled = true;

export const settings = {
  channels: {
    type: 'text',
    label: 'Channel IDs',
    description: 'Comma or space separated Slack channel IDs. Only these channels are watched. Default is #up-vs-down.',
    default: 'C09G5EA0EJY',
    maxLength: 400,
  },
  team: {
    type: 'select',
    label: 'Your team',
    description:
      '“Ask me” shows the team picker the first time you visit a channel and remembers your answer. Team Up counts up to +100, Team Down counts down to -100.',
    default: 'ask',
    options: [
      { value: 'ask', label: 'Ask me the first time' },
      { value: 'up', label: 'Team Up' },
      { value: 'down', label: 'Team Down' },
    ],
  },
  showHud: {
    type: 'boolean',
    label: 'Show the score bar above the message box',
    description: 'Shows the current number, your next number, and the win totals.',
    default: true,
  },
  warnWrong: {
    type: 'boolean',
    label: 'Warn before sending a wrong number',
    description: 'Asks you to confirm when your number is not the next one for your team. You can still send it.',
    default: true,
  },
  warnDouble: {
    type: 'boolean',
    label: 'Warn before counting twice in a row',
    description: 'The counting bot rejects two counts in a row from the same person and moves the game 5 points the other way.',
    default: true,
  },
  warnFake: {
    type: 'boolean',
    label: 'Warn before sending a number the bot will not count',
    description:
      'Some messages only look like a number, for example ones with an invisible character or markdown around them. The bot ignores those.',
    default: true,
  },
  highlightFakes: {
    type: 'boolean',
    label: 'Mark numbers in the channel',
    description: 'Tints fake numbers red and unconfirmed ones yellow, with a small label, so nobody is fooled.',
    default: true,
  },
  showCounted: {
    type: 'boolean',
    label: 'Mark numbers the bot counted',
    description: 'Adds a small green label to numbers the bot accepted.',
    default: false,
  },
  fakeColor: {
    type: 'color',
    label: 'Fake number colour',
    default: '#ec3750',
  },
  pendingColor: {
    type: 'color',
    label: 'Unconfirmed number colour',
    default: '#e3a008',
  },
  countedColor: {
    type: 'color',
    label: 'Counted number colour',
    default: '#2eb67d',
  },
  graceSeconds: {
    type: 'number',
    label: 'Seconds before a number counts as unconfirmed',
    description: 'How long to wait for the bot’s checkmark before marking a number as fake.',
    default: 6,
    min: 1,
    max: 60,
  },
  botUserId: {
    type: 'text',
    label: 'Counting bot user ID',
    description: 'Only change this if the up vs down bot is replaced.',
    default: 'U06S3FC26F6',
    maxLength: 40,
  },
  apiUrl: {
    type: 'text',
    label: 'Score API URL',
    description: 'Optional. Used to read the exact number and win totals. Channel history is used when this cannot be reached.',
    default: 'https://ups-and-downs.userexe.me/rtm/api/games',
    maxLength: 300,
  },
} as const satisfies SettingsSchema;
