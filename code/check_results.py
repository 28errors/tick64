"""Works out the main results from scores.csv, so you don't have to trust me.

    pip install numpy
    python code/check_results.py

scores.csv has one row per player: the score the detector gave them, and their
label. No model that scored a match had trained on it.

    cheater      labeled as cheating
    clean        from a match that was checked by hand, not labeled as cheating
    unchecked    from a match nobody checked, used as "normal players"
"""
import csv
from pathlib import Path

import numpy as np

rows = list(csv.DictReader(open(Path(__file__).with_name("scores.csv"), encoding="utf-8")))
score = np.array([float(r["score"]) for r in rows])
label = np.array([r["label"] for r in rows])
match = np.array([r["match"] for r in rows])
office = np.array([r["map"] == "cs_office" for r in rows])
cheater, clean, unchecked = (label == k for k in ("cheater", "clean", "unchecked"))


def ranks_higher(c, n):
    """How often a cheater scores above a clean player. 0.5 is guessing."""
    d = c[:, None] - n[None]
    return ((d > 0) + .5 * (d == 0)).mean()


print(f"{len(rows):,} players, {len(set(match))} matches, {cheater.sum():,} cheaters\n")
for share in (.05, .01):
    line = np.quantile(score[unchecked], 1 - share)      # the line only uses players nobody checked
    over = score > line
    print(f"line set so {share:.0%} of unchecked players go over it")
    print(f"  cheaters caught        {(over & cheater).sum():>4} of {cheater.sum():,} ({over[cheater].mean():.0%})")
    print(f"  clean players flagged  {(over & clean).sum():>4} of {clean.sum():,} ({over[clean].mean():.1%})")
    print(f"  flagged on office      {over[unchecked & office].mean():.0%} of unchecked players\n")

same = [ranks_higher(score[m & cheater], score[m & clean]) for m in (match == k for k in np.unique(match[cheater]))
        if (m & clean).any()]
print(f"a cheater outranks a clean player from the same match {np.mean(same):.1%} of the time")
