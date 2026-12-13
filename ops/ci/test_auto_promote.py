import unittest

import auto_promote as a

ROUTINE = {}
MAJOR = {'Owner-Review': ['required']}
MAJOR_OK = {'Owner-Review': ['required'], 'Owner-Approved': ['"yes ship the strip" (Jess, 2026-12-10)']}


class AutoPromoteTests(unittest.TestCase):
    def test_owner_review_above_the_last_paragraph_still_holds(self):
        body = 'feat: x\n\nwhy\n\nOwner-Review: required\n\nCo-Authored-By: a <b@c>\n'
        trailers = a.with_body_review({'Co-Authored-By': ['a <b@c>']}, body)
        self.assertEqual(trailers['Owner-Review'], ['required'])
        self.assertEqual(a.choose_target([('a1', {}), ('b2', trailers)], set()), ('a1', ['b2']))
        routine = a.with_body_review({}, 'fix: y\n\nno review here\n')
        self.assertNotIn('Owner-Review', routine)

    def test_routine_commits_all_ship(self):
        self.assertEqual(a.choose_target([('a1', ROUTINE), ('b2', ROUTINE)], set()), ('b2', []))

    def test_nothing_new_ships_nothing(self):
        self.assertEqual(a.choose_target([], set()), (None, []))

    def test_unapproved_major_change_holds_itself_and_everything_after(self):
        commits = [('a1', ROUTINE), ('b2', MAJOR), ('c3', ROUTINE)]
        self.assertEqual(a.choose_target(commits, set()), ('a1', ['b2']))

    def test_major_change_first_ships_nothing(self):
        self.assertEqual(a.choose_target([('b2', MAJOR), ('c3', ROUTINE)], set()), (None, ['b2']))

    def test_approval_by_trailer_or_file(self):
        self.assertEqual(a.choose_target([('a1', MAJOR_OK), ('b2', ROUTINE)], set()), ('b2', []))
        self.assertEqual(a.choose_target([('b2abcdef99', MAJOR), ('c3', ROUTINE)], {'b2abcdef'}), ('c3', []))

    def test_approvals_file_needs_the_owners_words(self):
        text = '\n'.join([
            '# Owner approvals',
            '- 99f86eb | 2026-12-10 | "yes, add the PR Newswire copies"',
            '- 834cab8 | 2026-12-10 |',
            '- not-a-sha | 2026-12-10 | "yes"',
            '  99f86ec | 2026-12-10 | "not a list line"',
        ])
        self.assertEqual(a.approved_shas(text), {'99f86eb'})

    def test_empty_owner_approved_trailer_does_not_count(self):
        self.assertFalse(a.is_approved('b2', {'Owner-Review': ['required'], 'Owner-Approved': ['']}, set()))

    def test_release_chain_holds_promotion(self):
        from datetime import datetime, timezone
        now = datetime(2026, 12, 10, 6, 0, tzinfo=timezone.utc)
        run = lambda status, updated: {'status': status, 'updated_at': updated, 'html_url': 'u'}
        self.assertEqual(a.release_busy([run('in_progress', '2026-12-10T05:20:00Z')], now)[0][0], 'in_progress')
        self.assertEqual(len(a.release_busy([run('completed', '2026-12-10T05:50:00Z')], now)), 1)
        self.assertEqual(a.release_busy([run('completed', '2026-12-10T05:30:00Z')], now), [])
        done = dict(run('completed', '2026-12-10T05:55:00Z'), conclusion='success')
        self.assertEqual(a.release_busy([done], now, chain_end=True), [])
        self.assertEqual(len(a.release_busy([dict(done, conclusion='failure')], now, chain_end=True)), 1)


if __name__ == '__main__':
    unittest.main()
