import json
import unittest

from build import OUTPUT, rank


class Profiles(unittest.TestCase):
    def test_ties(self):
        scores = rank({"A": [1, 3], "B": [2], "C": [3]}, lower=True)
        self.assertEqual([score["rank"] for score in scores.values()], [1, 1, 3])

    def test_snapshot(self):
        data = json.loads(OUTPUT.read_text())
        self.assertEqual(data["season"], 2026)
        for key in ("chartedThrough", "pressureThrough"):
            self.assertLessEqual(data[key], data["updatedThrough"])
        teams = data["teams"]
        self.assertEqual(len(teams), 32)
        for metric in ("passRate", "pace", "passEPA", "runEPA", "explosive",
                       "playAction", "pressure", "blitz", "passEPAAllowed",
                       "runEPAAllowed", "explosiveAllowed"):
            lower = metric.endswith("Allowed") or metric == "pace"
            values = [team[metric]["value"] for team in teams.values()]
            for team in teams.values():
                stat = team[metric]
                if "EPA" not in metric and metric != "pace":
                    self.assertTrue(0 <= stat["value"] <= 1)
                better = sum(v < stat["value"] if lower else v > stat["value"] for v in values)
                self.assertEqual(stat["rank"], 1 + better)


if __name__ == "__main__":
    unittest.main()
