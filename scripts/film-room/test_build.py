import io
import json
import os
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch

import build
from smoke import http_failure


class FilmTest(unittest.TestCase):
    def test_http_diagnostics_are_redacted(self):
        with patch.dict(os.environ, GEMINI_API_KEY='secret-value'):
            body = io.BytesIO(b'{"error":{"status":"INVALID_ARGUMENT","message":"bad secret-value","extra":"hidden"}}')
            error = urllib.error.HTTPError('url', 400, 'reason', {'hidden': 'hidden'}, body)
            self.assertEqual(http_failure(error), 'Gemini HTTP 400 "INVALID_ARGUMENT" "bad [redacted]"')

    def test_fact_checks(self):
        note = dict(teams='match', score='match', down='match', distance='match',
                    players='match', result='match', confidence='medium', snap=31,
                    offense='unclear', defense='unclear', why='unclear')
        facts = {'attack': 'BUF', 'score': '0–0'}
        self.assertEqual(build.verified(note, 30, facts)['score'], facts['score'])
        for key in ('teams', 'score', 'down', 'distance', 'players', 'result'):
            for value in ('conflict', 'unclear'):
                self.assertIsNone(build.verified({**note, key: value}, 30, facts))
        self.assertIsNone(build.verified(note, 80, facts))

    def test_completed_films_are_skipped_and_quota_preserves_snapshot(self):
        with tempfile.TemporaryDirectory() as folder, patch.dict(
            os.environ, GITHUB_ACTIONS='true', GEMINI_API_KEY='dummy'
        ), patch.object(build, 'WORK', Path(folder)), patch.object(
            build, 'DATA', Path(folder) / 'snapshot.json'
        ), patch.object(build, 'load_game', return_value={}) as load, patch(
            'urllib.request.urlopen', side_effect=urllib.error.HTTPError(
                'url', 429, 'quota', {}, io.BytesIO(b'{"error":{"status":"RESOURCE_EXHAUSTED"}}'))
        ) as send:
            a, b = build.FILMS
            old = json.dumps({'films': [{'video': a}]})
            build.DATA.write_text(old)
            build.main()
            load.assert_called_once_with(build.FILMS[b][0])
            send.assert_called_once()
            self.assertEqual(build.DATA.read_text(), old)
            build.DATA.write_text(json.dumps({'films': [{'video': a}, {'video': b}]}))
            build.main()
            send.assert_called_once()

    def test_quota_keeps_a_film_with_enough_checked_plays(self):
        ok = dict.fromkeys(('teams', 'score', 'down', 'distance', 'players', 'result'), 'match')
        plays = {i: {'attack': 'KC'} for i in range(8)}
        scan = {'plays': [{'play': i, 'second': 100 * i + 10} for i in plays]}
        for checked in (3, 4):
            clips = [dict(ok, snap=100 * i + 10, offense='', defense='', why='', confidence='high')
                     for i in range(checked)]
            with tempfile.TemporaryDirectory() as folder, patch.object(build, 'WORK', Path(folder)), \
                 patch.object(build, 'load_game', return_value=plays), \
                 patch.object(build, 'ask', side_effect=[scan, *clips, build.QuotaReached]):
                film = build.review(next(iter(build.FILMS)))
            self.assertEqual(len(film['plays']) if film else None, 4 if checked == 4 else None)

    def test_two_films_fit_the_daily_request_limit(self):
        self.assertLessEqual(2 * (1 + build.MAX_CLIPS), 20)

    def test_pacing_waits_for_oldest_response_to_expire(self):
        with patch.object(build, 'recent', build.deque([(1, 150000), (9, 30000)])), \
             patch.object(build.time, 'monotonic', side_effect=[11, 66, 66]), \
             patch.object(build.time, 'sleep') as sleep:
            build.pace(30000)
            sleep.assert_called_once_with(55)
            self.assertEqual(list(build.recent), [(9, 30000)])

    def test_budget_preflight(self):
        with patch.object(build, 'spent', 2_449_999), patch('urllib.request.urlopen') as send:
            with self.assertRaises(SystemExit):
                build.ask('video', 0, 18, 4, '', {})
            send.assert_not_called()


if __name__ == '__main__':
    unittest.main()
