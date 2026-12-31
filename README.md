# Make Me a Market

A free, open-source card game for practising expected value and market making. No ads, accounts or tracking.

**[Play it here](https://yerlankarassay.github.io/make-me-a-market/)**

![A round in play](docs/screenshot.png)

## The game

Three cards are dealt and some stay face down. Their total is the payout.

- **Trading:** a bot sets a bid and an ask. Buy, sell or pass, and choose your size.
- **Making the market:** you set the bid and the ask, and three bots trade against you.
- **After each round** you get one line on whether the decision was good, separate from whether the cards were kind.
- **From round 2,** events can change the deck or what cards pay.

Profit is worked out for you, so you can focus on pricing and sizing.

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

**Adding an event** takes one line in `EVENTS` in `engine.js`. The tests pick it up automatically.

The bots see only the face-up cards, as you do. Each has its own accuracy, order size and appetite for risk.

## Ideas for later

- Daily challenge with the same cards for everyone (the engine already accepts a seeded random generator)
- Dice
- Working out your own P&L
- Difficulty levels

## Licence

MIT
