import unittest

import pandas as pd

from build import match_pay, on_rookie_deal


def signed(kind, year):
    return {'contract_type': kind, 'year_signed': year}


class RookieDeals(unittest.TestCase):
    def test_first_deal_lasts_until_the_next_one(self):
        history = [signed('Drafted', 2017), signed('Extension', 2020)]
        self.assertTrue(on_rookie_deal(history, 2019))
        self.assertFalse(on_rookie_deal(history, 2020))
        self.assertFalse(on_rookie_deal(history, 2016))

    def test_practice_squad_deals_are_ignored(self):
        self.assertTrue(on_rookie_deal([signed('UDFA', 2020), signed('Practice', 2021)], 2021))
        self.assertFalse(on_rookie_deal([signed('Practice', 2021)], 2021))


class MatchPay(unittest.TestCase):
    def test_production_rank_is_set_against_the_same_pay_rank(self):
        t = match_pay(pd.DataFrame({'apy': [30.0, 10.0, 1.0], 'prod': [5, 90, 100]}))
        self.assertEqual(t.worth.tolist(), [1.0, 10.0, 30.0])
        self.assertEqual(t.gap.tolist(), [-29.0, 0.0, 29.0])


if __name__ == '__main__':
    unittest.main()
