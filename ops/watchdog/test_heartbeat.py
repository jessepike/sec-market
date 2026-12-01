import json
import unittest
from datetime import datetime, timezone

import heartbeat

NOW = datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)
GOOD = {'home': 200, 'checkedAt': '2026-12-01T07:17:00Z', 'timerStart': '2026-12-01T05:17:38Z', 'timerEndpoint': 204}


class HeartbeatTests(unittest.TestCase):
    def test_a_healthy_day_is_green(self):
        self.assertEqual(heartbeat.problems(GOOD, NOW), [])

    def test_stays_quiet_while_the_alerter_still_has_time_to_speak(self):
        # Data 31 h old is the alerter's own alarm (30 h), not yet this one's.
        self.assertEqual(heartbeat.problems({**GOOD, 'checkedAt': '2026-11-30T05:00:00Z'}, NOW), [])

    def test_each_failure_and_each_unreadable_value_is_red(self):
        for change in ({'home': 503}, {'home': None}, {'checkedAt': '2026-11-30T01:00:00Z'}, {'checkedAt': None},
                       {'checkedAt': 'junk'}, {'timerStart': '2026-11-30T05:17:38Z'}, {'timerStart': None},
                       {'timerEndpoint': 404}, {'timerEndpoint': None}):
            self.assertEqual(len(heartbeat.problems({**GOOD, **change}, NOW)), 1, change)
        self.assertEqual(len(heartbeat.problems({}, NOW)), 4)

    def test_reads_the_timer_start_and_not_other_dispatches(self):
        runs = {'workflow_runs': [{'display_title': 'bounded subscription collector', 'created_at': '2026-12-01T11:00:00Z'},
                                  {'display_title': 'daily timer collection', 'created_at': '2026-12-01T05:17:38Z'}]}

        def get(url, method='GET', headers=None):
            if 'api.github.com' in url:
                return 200, json.dumps(runs).encode()
            if 'daily-coverage' in url:
                return 200, b'{"checkedAt": "2026-12-01T07:17:00Z"}'
            return (204 if method == 'OPTIONS' else 200), b''
        self.assertEqual(heartbeat.observe(get), GOOD)

    def test_an_unreachable_world_is_red_not_a_crash(self):
        self.assertEqual(len(heartbeat.problems(heartbeat.observe(lambda *a, **k: (None, b'')), NOW)), 4)


if __name__ == '__main__':
    unittest.main()
