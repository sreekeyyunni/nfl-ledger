"""Run with: python3 scripts/cover/test_build.py"""
from build import choose

RANKS = {'qb': 62, 'end': 48, 'guard': 90}
TEAM = ['qb', 'end', 'guard', 'other']

assert choose('qb', TEAM, RANKS, set()) == 'end', 'a higher-voted teammate wins'
assert choose('qb', TEAM, RANKS, {'end'}) == 'qb', 'an injured star gives way to the quarterback'
assert choose('rookie', ['rookie', 'other'], RANKS, set()) == 'rookie', 'an unranked starter still shows'
assert choose('rookie', ['rookie', 'guard'], RANKS, set()) == 'guard', 'anyone on the list beats an unranked starter'
assert choose('qb', ['qb', 'other'], RANKS, {'qb'}) is None, 'nobody available means no player'
print('cover rule: ok')
