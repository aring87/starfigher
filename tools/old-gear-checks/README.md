# Checks for the packed-away gear

These checks test Garage screens that no longer exist: the four columns of weapons, armor, engines and pods, COMPARE,
gear sets and equipment pairs. Guns, pods and hulls replaced them on 2026-12-25, and the old gear was put away.
They cannot run against the current game. They are kept here in case the old gear ever comes back.

- `verify-garage-build-v184.cjs`, `verify-gear-choice-clarity.cjs`, `verify-gear-sets.cjs`, `verify-owned-pairs-v161.cjs`
- `garage-columns-from-verify-game.txt`: four tests that were part of `verify-game.cjs`

The new Garage is tested by `verify-garage-parts.cjs`. The old gear's numbers are still tested by `verify-game.cjs`,
which turns on the game's `oldGear` switch for those tests.
