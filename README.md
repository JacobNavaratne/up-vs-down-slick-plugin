# Up vs Down, a Slick plugin

A [Slick](https://slickclient.net) plugin for Hack Club's **#up-vs-down** counting game. It
watches the channel, remembers your team, and stops you embarrassing yourself.

- **Picks your team.** The first time you open the channel it asks whether you are Team Up or
  Team Down, and remembers the answer.
- **Shows the score.** A small bar above the message box shows the current number, the number
  you should send next, and the all-time win totals.
- **Warns before a bad count.** If your number is wrong for your team, if you counted last, or
  if the bot is going to ignore the message, it asks you to confirm. You can still send it.
- **Marks fake numbers.** Numbers with invisible characters, markdown around the digits, or no
  checkmark from the bot get a red tint and a label. Fresh numbers that are still waiting for
  the bot get a yellow one.

It never sends a message, never counts for you, and never reacts. It only reads the channel and
the public score API, and warns you. That keeps it on the right side of the channel rules.

## Install

In Slick, open **Preferences → Plugins → Install from URL** and paste this:

```
https://raw.githubusercontent.com/JacobNavaratne/up-vs-down-slick-plugin/main/dist/plugins/UpVsDown.js
```

The GitHub file page URL works too, Slick converts it:

```
https://github.com/JacobNavaratne/up-vs-down-slick-plugin/blob/main/dist/plugins/UpVsDown.js
```

Slick checks installed plugin links for updates a few hours after startup and updates the plugin
in place when the file changes. **Check for updates** in Preferences does it immediately.

There is no way to install a Slick plugin by only pasting a link into Slack. Slack links cannot
run code, and Slick deliberately has no deep link that installs silently. The link above is the
one to hand to people, they paste it into the Install from URL box.

### Userscript instead

If you run Slick as a userscript, install
[`UpVsDown.user.js`](https://raw.githubusercontent.com/JacobNavaratne/up-vs-down-slick-plugin/main/dist/plugins/UpVsDown.user.js)
in Violentmonkey next to Slick.

## How the game works

From the [counting bot's source](https://git.sr.ht/~domthedome/ups-and-downs-rtm):

- Team Up sends the current number plus one, Team Down sends it minus one.
- Reaching +100 wins for Team Up, reaching -100 wins for Team Down, then the game resets to 0.
- The same person cannot count twice in a row.
- A wrong number or a double count moves the game 5 points in the other team's direction.
- A message counts only if `parseInt(text)` gives a number. Thread replies, messages with a
  subtype, and messages with invisible or markdown characters do not count.

The plugin reads the exact number and win totals from
`https://ups-and-downs.userexe.me/rtm/api/games`. When that is unreachable (for example in the
browser extension, where cross-origin fetches are blocked), it works the number out from the
newest checkmarked message in the channel instead.

## Settings

Everything lives in **Preferences → Up vs Down**.

| Setting | What it does |
| --- | --- |
| Channel IDs | Which channels to watch. Defaults to `C09G5EA0EJY` (#up-vs-down). |
| Your team | Ask the first time, or force Team Up or Team Down. |
| Show the score bar | The line above the message box. |
| Warn before a wrong number | The main confirmation dialog. |
| Warn before counting twice in a row | Catches the 5 point penalty before it happens. |
| Warn before a number the bot will not count | Catches invisible characters and markdown. |
| Mark numbers in the channel | Red for fake, yellow while waiting for the bot. |
| Mark numbers the bot counted | Optional green label. |
| Colours | Fake, unconfirmed and counted. |
| Seconds before unconfirmed | How long to wait for the bot's checkmark. Default 6. |
| Counting bot user ID | Advanced. Default `U06S3FC26F6`. |
| Score API URL | Advanced. Leave it alone unless the API moves. |

You can change your team at any time with the **Change team** button in the score bar.

## Develop

```bash
npm install
npm test        # node:test, logic only, no Slack
npm run typecheck
npm run build   # writes dist/plugins/UpVsDown.js and .user.js
```

The game logic lives in `plugins/UpVsDown/game.ts` and is tested against the bot's real
`parseInt` rules, including the invisible-character tricks people use. The Slick parts are in
`index.tsx`, `dialog.ts` and `hud.ts`.

To try a local build, use **Preferences → Plugins → Install plugin file** and pick
`dist/plugins/UpVsDown.js`.

Built for Slick's plugin API, which is unofficial and can change between Slack releases. Tested
on Slick Build 170.

## Licence

MIT
