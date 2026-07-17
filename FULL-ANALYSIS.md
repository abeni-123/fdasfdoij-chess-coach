# Full-account findings

The complete downloadable archive contains 9,038 unique games. The broad Stockfish pass screened every user move; 240 of the most repeated or highest-impact positions were then rechecked at a deeper setting.

## Record by time control

| Format | Games | Record | Score |
|---|---:|---:|---:|
| Rapid | 1,310 | 686–549–75 | 55.2% |
| Blitz | 5,228 | 2,603–2,461–164 | 51.4% |
| Bullet | 2,500 | 1,257–1,189–54 | 51.4% |
| Total | 9,038 | 4,546–4,199–293 | 51.9% |

The main coaching target is rapid. Its median loss ended with about 8:04 still unused from a ten-minute clock. That means many rapid losses are decision-quality losses, not time losses.

## Repeated opening habits

- The Englund Gambit (`1.d4 e5`) appeared 529 times in the same first-move pattern. Deep checking found roughly a one-pawn evaluation cost. Use `...d5` or `...Nf6` instead.
- Against the Scandinavian, declining the center pawn with `2.Nc3` appeared 122 times and `2.Nf3` 120 times. Capture with `2.exd5`, then develop.
- In the Vienna, `Nf3` after `...Nc6` appeared 26 times where `fxe5` was stronger, costing about 1.6 pawns in the repeated position.
- As Black against the Vienna Gambit, `...Bb4` appeared 20 times and cost about 2.7 pawns in the repeated position. Strike the center with `...d5`.
- In the King’s Gambit, playing `...Nf6` instead of accepting the pawn appeared 16 times and repeatedly surrendered about 0.9 pawns.

## Tactical loop

In the deep verification sample of positions losing at least 1.5 pawns, 35 directly hung the moved piece, 12 missed a forced mate, and 10 allowed a forced mate. The repeated mechanism is the same: a routine move is played before checking the opponent’s forcing reply.

The site turns that into a five-second ritual:

1. Freeze after the opponent moves.
2. Scan checks, captures, and threats for both sides.
3. Preview the opponent’s strongest reply.
4. Commit only after the moved piece is safe.
