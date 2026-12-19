# Frozen core-feedback reference

`core-feedback-v177-game.js.gz` contains the exact pre-v178 `game.js` from the frozen v177 friend build. It is a deterministic gzip archive (`mtime=0`), used only by the native-material comparison, Story parity checks and private review builders. It is never shipped or loaded by the game.

Uncompressed size: 513,409 bytes. SHA256: `171a676cc0f85e284b44bcbe4dcd062bef7bd6e5b150fcb22e9d73793a75f2a5`.

The consumers verify this hash before using the reference. Keeping it here makes verification reproducible after a fresh checkout without ignored artifacts, release packages, network access or a historical Git checkout. `artifacts/` contains disposable generated reports and review pages.

## Stage rhythm references

The stage rhythm tests use the original v148 simulation for the historical field comparison. The compressed source in `field-rhythm-v148.js.gz` has SHA256 `d8c6ed8fa1d649f530bd4d396603ead498f2a131fc92a109ffe0c4b63d34147a` after decompression.

The v211 Mission 1 reference in `field-rhythm-v211.json` records the per-second enemy, projectile and hazard counts and contact totals for both field sections. It was measured before the v212 design pass with a stationary pilot, seed 1103 and 120 simulation steps per second. The JSON includes the source hash. These files are only for offline tests.

## Boss polish reference (v227)

`boss-polish-v227-game.js.gz` is the committed v227 `game.js` exactly as it was before the v228 boss presentation pass (deterministic gzip, `mtime=0`). `tools/verify-boss-polish-v228.cjs` replays all 22 encounters in it and in the current game and requires identical gameplay at every step. Uncompressed size 651,066 bytes, SHA256 `47c7fb585b6050c539d798e28c4809ad93dbfbaffda6c5e69082504a6d44d2f2`. Test-only; never shipped or loaded by the game.
