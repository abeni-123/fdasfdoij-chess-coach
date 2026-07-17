# Second Sight — fdasfdoij's Chess Lab

This is a self-contained, animated coaching website generated from the complete downloadable public Chess.com archive for `fdasfdoij`.

## Open it

Open `index.html` in a browser. For the smoothest local experience, run:

```bash
python3 -m http.server 8765 --directory .
```

Then visit `http://127.0.0.1:8765`.

## Dataset and analysis

- 9,038 unique games from February 2025 through July 2026.
- 73,485 broad Stockfish-screened move flags using Stockfish 17.1.
- 240 high-impact recurring/recent positions deeply rechecked.
- 156 review positions from 120 different games, ranked by evaluation loss.
- Main interactive drills use real positions and links from the account's recent games.

The review workspace supports filters for all costly errors, recent games, rapid, mating errors, and opening autopilot. Click a piece and destination to try the move, reveal the engine move, or replay the principal variation on the board.

The site deliberately teaches behavior: pause, scan checks/captures/threats, preview the reply, then commit. Its opening cards preserve reliable choices and replace repeated automatic responses.
