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
        ), patch.object(build, 'official', return_value=True), \
                patch.object(build, 'FILMS', {'one': {'game': '1'}, 'two': {'game': '2'}}), \
                patch.object(build, 'load_game', return_value={}) as load, patch(
            'urllib.request.urlopen', side_effect=urllib.error.HTTPError(
                'url', 429, 'quota', {}, io.BytesIO(b'{"error":{"status":"RESOURCE_EXHAUSTED"}}'))
        ) as send:
            a, b = 'one', 'two'
            old = json.dumps({'films': [{'video': a}]})
            build.DATA.write_text(old)
            build.main()
            load.assert_called_once_with(build.FILMS[b]['game'])
            send.assert_called_once()
            self.assertEqual(build.DATA.read_text(), old)
            build.DATA.write_text(json.dumps({'films': [{'video': a}, {'video': b}]}))
            build.main()
            send.assert_called_once()

    def test_quota_keeps_a_film_with_enough_checked_plays(self):
        ok = dict.fromkeys(('teams', 'score', 'down', 'distance', 'players', 'result'), 'match')
        plays = {i: {'attack': 'KC'} for i in range(8)}
        scan = {'plays': [{'play': i, 'second': 80 * i + 10} for i in plays]}
        for checked in (3, 4):
            clips = [dict(ok, snap=80 * i + 10, offense='', defense='', why='', confidence='high')
                     for i in range(checked)]
            with tempfile.TemporaryDirectory() as folder, patch.object(build, 'WORK', Path(folder)), \
                 patch.object(build, 'load_game', return_value=plays), \
                 patch.object(build, 'ask', side_effect=[scan, build.NoAnswer('TimeoutError'), *clips, build.QuotaReached]):
                film = build.review(next(iter(build.FILMS)))
            self.assertEqual(len(film['plays']) if film else None, 4 if checked == 4 else None)

    def test_one_unanswered_clip_does_not_lose_the_film(self):
        ok = dict.fromkeys(('teams', 'score', 'down', 'distance', 'players', 'result'), 'match')
        plays = {i: {'attack': 'KC'} for i in range(5)}
        scan = {'plays': [{'play': i, 'second': 80 * i + 10} for i in plays]}
        clips = [dict(ok, snap=80 * i + 10, offense='', defense='', why='', confidence='high') for i in plays]
        clips[1] = build.NoAnswer('TimeoutError')
        with tempfile.TemporaryDirectory() as folder, patch.object(build, 'WORK', Path(folder)), \
             patch.object(build, 'load_game', return_value=plays), \
             patch.object(build, 'ask', side_effect=[scan, build.NoAnswer('TimeoutError'), *clips]):
            film = build.review(next(iter(build.FILMS)))
        self.assertEqual([p['playId'] for p in film['plays']], [0, 2, 3, 4])

    def test_scan_halves_alternate_and_stay_in_range(self):
        first = {'plays': [{'play': 1, 'second': 20}, {'play': 2, 'second': 900}]}
        second = {'plays': [{'play': 3, 'second': 700}, {'play': 4, 'second': 30}]}
        with patch.object(build, 'ask', side_effect=[first, second]):
            self.assertEqual([(h['play'], h['second']) for h in build.locate('v', {})], [(1, 20), (3, 700), (4, 705)])

    def test_two_films_fit_the_daily_request_limit(self):
        self.assertLessEqual(2 * (len(build.SCANS) + build.MAX_CLIPS), 20)

    def test_unofficial_channels_never_reach_gemini(self):
        body = lambda handle: io.BytesIO(json.dumps(
            {'title': 't', 'author_url': f'https://www.youtube.com/{handle}'}).encode())
        with patch('urllib.request.urlopen', side_effect=[body('@nfl'), body('@FootballGameplays'), OSError()]):
            self.assertEqual([build.official('x') for _ in range(3)], [True, False, False])

    def test_turnovers_and_fourth_down_stops_are_candidates(self):
        base = dict(game_id='g', play_type='run', penalty='0', interception='0', fumble='0', fumble_lost='0',
                    down='1', yards_gained='5', touchdown='0', td_team='', sack='0', complete_pass='0',
                    fourth_down_failed='0', passer_player_name='', receiver_player_name='', rusher_player_name='A.Back',
                    qtr='4', time='01:49', posteam='BAL', defteam='CLE', posteam_score='20', defteam_score='13', ydstogo='10')
        rows = [dict(base, play_id=i, **extra) for i, extra in enumerate((
            {}, dict(fumble='1', fumble_lost='1', touchdown='1', td_team='CLE'), dict(fumble='1'),
            dict(down='4', yards_gained='0', fourth_down_failed='1'), dict(touchdown='1', td_team='BAL')))]
        self.assertEqual({k: v['result'] for k, v in build.candidates('g', rows).items()},
                         {1: 'Fumble lost · defensive TD', 3: 'Stopped on 4th down', 4: 'Run · 5 yd · TD'})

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
