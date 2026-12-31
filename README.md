# Make Me a Market

A free, open-source card game for practising expected value and market making. No ads, accounts or tracking.

**[Play it here](https://yerlankarassay.github.io/make-me-a-market/)**

![A round in play](docs/screenshot.png)

## The game

Three cards are dealt and some stay face down. Their total is the payout.

- **Trading:** a bot sets a bid and an ask. Buy, sell or pass, and choose your size.
- **Making the market:** you set the bid and the ask, and three bots trade against you.
- **After each round** you get one line on whether the decision was good, separate from whether the cards were kind.
- **From round 2,** events can change the deck or what cards pay. Every average stays at a whole or half number, so you never need a calculator.

**Cards or dice.** A hidden card averages 8 and a hidden die averages 3.5.

**Three levels.** Easy has 30 seconds and no events. Intermediate has 20 seconds and simple events. Hard has 15 seconds, sharper bots, sometimes two events at once, and no fair values until the end.

**Daily challenge.** Everyone gets the same cards, prices and events each day, with one try and a result you can share.

**Your own P&L.** Profit is worked out for you by default. Switch on "Work out my P&L" to do it yourself.

## Run it

Open `index.html` in a browser. There's nothing to install and no build step.

Run the tests with Node 18 or newer:

```
node --test test/*.js
```

## Put it online with GitHub Pages

1. Push these files to a public repository.
2. Go to Settings, then Pages.
3. Under "Build and deployment", choose "Deploy from a branch", then `main` and `/ (root)`.

## Code

| File | What it does |
|---|---|
| `engine.js` | Dealing, events, fair value, bots and settlement. No page code. |
| `game.js` | Rounds, controls, timer, sound and feedback |
| `style.css` | Table, cards and animations |
| `test/` | Checks fair value for every event, order limits and settlement |

**Adding an event** takes one line in `EVENTS` in `engine.js`. The tests check its fair value and that its average can be done in your head. Adding or reordering events also changes that day's daily challenge.

The bots see only the face-up cards, as you do. Each has its own accuracy, order size and appetite for risk.

## Ideas for later

- A shared leaderboard for the daily challenge (needs a small database)
- Dice with different numbers of sides
- Trading the same total over several rounds as cards are revealed

## Licence

MIT
