import unittest

import pandas as pd

from build import load_results, young_share


class Blueprint(unittest.TestCase):
    def test_first_four_seasons_count_as_young(self):
        w = pd.DataFrame({'season': 2026, 'team': 'KC', 'rookie_year': [2026, 2023, 2022, 2017]})
        self.assertEqual(young_share(w)['KC'], 50)

    def test_results_and_points_against_average(self):
        g = pd.DataFrame([(2025, 'REG', 'KC', 'OAK', 30, 10), (2025, 'SB', 'KC', 'SF', 20, 17), (2025, 'REG', 'SF', 'NYJ', 20, 20)],
                         columns=['season', 'game_type', 'home_team', 'away_team', 'home_score', 'away_score'])
        t = load_results(g).loc[2025]
        self.assertEqual(t.result.dropna().to_dict(), {'KC': 'champion', 'SF': 'finalist'})
        self.assertEqual(sorted(t.index), ['KC', 'LV', 'NYJ', 'SF'])
        self.assertEqual((t.scoring['KC'], t.defense['KC'], t.margin['KC']), (10, 10, 20))
        self.assertEqual(t.marginRank['KC'], 1)


if __name__ == '__main__':
    unittest.main()
