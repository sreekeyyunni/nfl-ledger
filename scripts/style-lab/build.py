"""Run python3 scripts/style-lab/build.py to refresh the static 2026 snapshot."""
import csv
import gzip
import io
import json
import math
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from statistics import fmean
from urllib.request import urlopen

BASE = "https://github.com/nflverse/nflverse-data/releases/download/"
PBP = "pbp/play_by_play_2026.csv.gz"
FTN = "ftn_charting/ftn_charting_2026.csv"
PFR = "pfr_advstats/advstats_week_pass_2026.csv"
OUTPUT = Path(__file__).resolve().parents[2] / "public/data/style-lab.json"


def rows(asset):
    with urlopen(BASE + asset, timeout=90) as response:
        stream = gzip.GzipFile(fileobj=response) if asset.endswith(".gz") else response
        yield from csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig"))


def rank(samples, lower):
    values = {team: fmean(data) for team, data in samples.items()}
    ordered = sorted(values.values(), reverse=not lower)
    return {team: {"value": round(value, 6), "rank": ordered.index(value) + 1}
            for team, value in values.items()}


def neutral_for_pace(play):
    wp = play.get("wp")
    return (wp not in (None, "", "NA") and 0.20 <= float(wp) <= 0.80
            and float(play["half_seconds_remaining"]) > 120)


def build(plays, charting, passing):
    charts = {(p["nflverse_game_id"], p["nflverse_play_id"]): p for p in charting}
    pressures = Counter()
    for p in passing:
        if p["game_type"] == "REG" and p["season"] == "2026":
            pressures[p["game_id"], p["opponent"]] += int(p["times_pressured"])

    metrics = defaultdict(lambda: defaultdict(list))
    dates = {}
    previous = None
    dropbacks = Counter()
    for p in plays:
        if p["season_type"] != "REG" or p["season"] != "2026":
            continue
        game, date = p["game_id"], p["game_date"]
        off, defense = p["posteam"], p["defteam"]
        prior = previous
        previous = None
        if (p["play_type"] not in ("pass", "run") or p["qb_kneel"] == "1"
                or p["qb_spike"] == "1" or p["two_point_attempt"] == "1"):
            continue
        dates[game] = date
        # Both snaps must qualify. An excluded snap breaks the sequence.
        if neutral_for_pace(p):
            series = (game, off, p["drive"], p["qtr"])
            clock = int(p["quarter_seconds_remaining"])
            if prior and prior[0] == series and prior[1] > clock:
                metrics["pace"][off].append(prior[1] - clock)
            previous = series, clock

        drop = p["qb_dropback"] == "1" or p["play_type"] == "pass"
        metrics["passRate"][off].append(drop)
        kind = "passEPA" if drop else "runEPA"
        if p["epa"]:
            epa = float(p["epa"])
            metrics[kind][off].append(epa)
            metrics[kind + "Allowed"][defense].append(epa)
        if p["yards_gained"]:
            explosive = float(p["yards_gained"]) >= (20 if drop else 10)
            metrics["explosive"][off].append(explosive)
            metrics["explosiveAllowed"][defense].append(explosive)
        if drop:
            dropbacks[game, defense] += 1
            chart = charts.get((game, p["play_id"]))
            if chart:
                if chart["is_play_action"] in ("TRUE", "FALSE"):
                    metrics["playAction"][off].append(chart["is_play_action"] == "TRUE")
                if chart["n_blitzers"].isdigit() and int(chart["n_blitzers"]) <= 11:
                    metrics["blitz"][defense].append(int(chart["n_blitzers"]) > 0)

    # Pool the numerator and denominator across matched games.
    for key, count in dropbacks.items():
        if key in pressures:
            hits = pressures[key]
            if not 0 <= hits <= count:
                raise ValueError(f"Invalid pressure count for {key}")
            metrics["pressure"][key[1]].extend([1] * hits + [0] * (count - hits))

    teams = {team: {} for team in sorted(metrics["passRate"])}
    if len(teams) != 32 or len(metrics) != 11:
        raise ValueError(f"Incomplete season or feeds: {len(teams)} teams, {list(metrics)}")
    for name, samples in metrics.items():
        if samples.keys() != teams.keys():
            raise ValueError(f"Incomplete league data for {name}")
        for team, result in rank(samples, name.endswith("Allowed") or name == "pace").items():
            if not math.isfinite(result["value"]):
                raise ValueError(f"Invalid {name} for {team}")
            teams[team][name] = result
    return dict(season=2026, updatedAt=datetime.now(timezone.utc).isoformat(timespec="seconds"),
                updatedThrough=max(dates.values()),
                chartedThrough=max(dates[g] for g, _ in charts if g in dates),
                pressureThrough=max(dates[g] for g, _ in pressures if g in dates),
                teams=teams)


if __name__ == "__main__":
    snapshot = build(rows(PBP), rows(FTN), rows(PFR))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(snapshot, indent=2, allow_nan=False) + "\n")
