# Frozen core-feedback reference

`core-feedback-v177-game.js.gz` contains the exact pre-v178 `game.js` from the frozen v177 friend build. It is a deterministic gzip archive (`mtime=0`), used only by the native-material comparison, Story parity checks and private review builders. It is never shipped or loaded by the game.

Uncompressed size: 513,409 bytes. SHA256: `171a676cc0f85e284b44bcbe4dcd062bef7bd6e5b150fcb22e9d73793a75f2a5`.

The consumers verify this hash before using the reference. Keeping it here makes verification reproducible after a fresh checkout without ignored artifacts, release packages, network access or a historical Git checkout. `artifacts/` contains disposable generated reports and review pages.
