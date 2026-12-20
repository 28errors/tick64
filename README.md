# tick64

tick64 is a CS2 cheat forensics scanner. drop in a match file and it reads every player's aim, shots, movement, and what their team could know, 64 times a second. built a behavior model to pick up the human behavior humans exhibit in a fight, then flags the moments where it stops looking human. a person decides what to do with that. it never bans anyone.

it looks for four things: **aim** that snaps or corrects like a machine, **hidden enemies** the player shouldn't know are there, **movement** that doesn't flow like a person's, and **accuracy and timing** that are too fast and too clean.

**built from 795 real matches and 1,309 known cheaters.** 735 million moments is what that comes to, or 3,190 hours of player time.

the 3D guns, first-person hands, CT and T player models and maps are real CS2 files, simplified and packed small. each map is under 1 MB and each gun under 600 KB. CS2 assets belong to Valve.

## help me check it

i checked 4,629 players from 463 cs2 matches and 36 looked off. i need help telling if they really cheat, so i made a page where you watch their clips in 3D and say what you think. (it's pretty fun i won't lie)

it's at **[28errors.github.io/tick64](https://28errors.github.io/tick64/)**. you get 9 players at a time and can stop whenever.

![voting on a player](docs/img/vote.gif)

nothing runs on anyone's pc, it only uses what the server already knows. it looks at two things: does the aim move like a human's, and does the player know where enemies are when they shouldn't.

## how good is it

i tested it on 795 real matchmaking matches with 1,309 known cheaters in them. every match was scored by models that never trained on it.

| | |
|---|---|
| cheaters caught | **969 of 1,309 (74%)** |
| clean players wrongly flagged | **14 of 1,861 (0.8%)** |

317 of the matches were checked by hand for cheaters. nobody checked the other 478, so i use those to see what normal players look like, and the line is set so 5% of them get flagged. some of those are probably cheaters too.

## against xguardian

[XGuardian](https://arxiv.org/abs/2601.18068) is an anticheat paper from USENIX Security 2026. it looks at yaw and pitch around each kill. they published their model's answer for every player, so I ran my model on their test set: 9,842 CS:GO players, 555 of them cheaters.

| | cheaters caught | normal players flagged |
|---|---|---|
| XGuardian | 448 of 555 (81%) | 1,458 (15.7%) |
| **mine, flagging the same number** | **509 of 555 (92%)** | 1,458 (15.7%) |
| **mine, catching the same number** | 448 of 555 (81%) | **562 (6.1%)** |

so 61 more cheaters at the same false flags, or 61% fewer false flags for the same cheaters. this is only my aim model on yaw and pitch, with no vischeck and no enemy positions, because their data doesn't have them.

## where it falls short

- it shouldn't ban anyone. it's for picking which players a person should look at.
- if i make it stricter, so only 1% of those normal players get flagged, it catches 24% of cheaters instead of 72%.
- the full detector is only tested on this one set of matches. the aim part alone got clearly worse on CS:GO, and it failed the test i set for a game it had never seen.
- some labels in the data are probably wrong, in both directions.

more numbers, and what didn't work, are in [results.md](results.md).

## what a scan looks like

every player gets a suspicion score from 0 to 100, with the kills behind it to watch. 50 and up gets flagged.

![a scanned match](docs/img/scan.gif)

you can click through this one at [28errors.github.io/tick64/report](https://28errors.github.io/tick64/report/). every clip has a **Save GIF** button. it saves the whole report around that clip, with the title, scores on the left, moments on the right, and a headline saying what the check found.

## how it works

64 times a second it has every player's yaw and pitch, shots, position and movement, plus where all 10 players are. from that it works out:

- **aim error**: how many degrees of yaw and pitch the crosshair is off the enemy's head.
- **vischeck**: a ray from the player's eye to the enemy's head and chest against the map's real collision mesh. that gives the exact tick an enemy becomes visible, and whether they were visible at all when they died.
- **what the team could know**: the last place anyone on the team saw or heard each enemy, and how old that info is.

then four models score the player:

1. **aim**: a small conv net over 96 ticks (1.5 seconds) of yaw and pitch change, aim error, shots and vischeck, for every fight. it's averaged with boosted trees on reaction time: ticks from visible to first shot, and from visible to kill.
2. **wallhack**: only looks at moments where the enemy is hidden and the team's info is old. is the crosshair on where the enemy really is, or on where they were last seen?
3. **behaviour**: a temporal conv net with attention over the whole match. movement, stops, crouching, turning, shooting, reloads, and where the hidden enemies were.
4. **stats**: accuracy, kills and timing over the match.

each score gets turned into how rare it is among normal players, and the final score is the plain average of the four. no tuned weights.

the typical cheater in my data gets a kill 0.20 seconds after the enemy becomes visible. a clean player takes 0.53.

the wallhack part was the hardest to trust. good players aim where enemies usually are, so being on someone behind a wall proves nothing by itself. so i run it twice, once with where the enemy really was, and once with where that same enemy was at that time in a different round. if both worked equally well, it would only be measuring map knowledge. the real positions do a lot better (0.78 against 0.62, where 0.5 is guessing).

## the code

the detector and the trained models are private, but you can check my numbers. in [code](code):

- **scores.csv**: the score it gave all 7,949 test players, and whether they were labeled as cheating.
- **check_results.py**: works out the 72% and the 0.8% from that file.
- **vischeck.py**: can this player see that enemy, or is there a wall in the way.

```
pip install numpy
python code/check_results.py
```

open an issue or message me on LinkedIn if you have any questions!

match data by Loo and Lužkov, CC BY 4.0. players are anonymous. not affiliated with Valve.

© 2026 28errors. all rights reserved, except the match data.
