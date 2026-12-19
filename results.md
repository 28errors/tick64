# results

the short version. the [readme](README.md) has the main numbers, and [check_results.py](code/check_results.py) works them out from every player's score.

## the main test

795 real matchmaking matches, 7,949 players, 1,309 known cheaters. every match was scored by models that never trained on it.

| | cheaters caught | clean players flagged |
|---|---|---|
| normal setting (5% of unchecked players flagged) | **969 of 1,309 (74%)** | **14 of 1,861 (0.8%)** |
| strict setting (1%) | 336 (26%) | 2 (0.1%) |

## is it just flagging good players?

cheaters usually top the scoreboard, so a detector can look great by flagging whoever has the most kills. so i also compare each cheater with normal players who get just as many kills. 0.5 is guessing, 1 is perfect.

| | score |
|---|---|
| kills per round, nothing else | 0.51 |
| **tick64** | **0.93** |

it isn't perfect. at the strict setting it still flags 5.2% of the normal players with the most kills.

## is it really seeing wallhacks?

i run the wallhack part twice: once with where the hidden enemy really was, once with a fake position. if both did equally well, it would only be measuring map knowledge.

| | score |
|---|---|
| real positions | **0.78** |
| fake positions | 0.62 |

## against other detectors

- **[XGuardian](https://arxiv.org/abs/2601.18068)**: on their own CS:GO test, my aim model caught 509 of 555 cheaters and theirs caught 448, with the same number of normal players flagged. that test only covers aim, not the full detector.
- **[HAWK](https://arxiv.org/abs/2409.14830)**: this is my own rebuild from the paper, not their code. on cheaters caught it's basically a tie (969 against 933). mine is better at ranking cheaters above clean players in the same match (0.96 against 0.93). one of my four scores uses HAWK's match stats.

## what didn't work

- **strict settings.** it misses about 3 in 4 cheaters there.
- **other games.** on farlight 84, a shooter it had never seen, it failed the test i set. it's no use there yet.
- **CS:GO without training on it.** an aim model trained only on CS2 also missed the mark i set (0.75, i wanted 0.80).
- **office.** it flags 24% of normal players on that map, way too many.
- **simulated cheats.** models trained on fake aimbots did much worse on real cheaters.

## keep in mind

- the full detector has only been tested on this one set of matches, and i built it while looking at results on them.
- nobody checked the normal matches for cheaters, so some of those players probably do cheat.
- players are anonymous, so the same person could be in two matches without me knowing.
- the labels aren't perfect, in both directions.
- it's for picking who a person should look at, not for banning anyone.
