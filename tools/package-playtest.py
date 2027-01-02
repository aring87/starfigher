"""Package a built friend playtest: self-test the EXE, run the front-end checks, write VERIFICATION.json,
copy the roadmap and create the ZIP plus its hash. Never overwrites an existing ZIP.

Run tools/build-windows-playtest.py first. Usage:
  python tools/package-playtest.py [--version=v168] [--browser-review=review.json] [--workers=3]
--workers is how many check suites run at once (default 3). Use 1 when the PC is short of free memory.
The optional JSON file is a list of plain-language browser checks performed on the packaged payload.
"""
from pathlib import Path
import hashlib, json, os, re, shutil, subprocess, sys, zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed

r = Path(__file__).resolve().parent.parent
arg = lambda name, default=None: next((a.split('=', 1)[1] for a in sys.argv if a.startswith(name + '=')), default)
version = arg('--version') or 'v' + re.search(r'game.js\?v=(\d+)', (r / 'index.html').read_text(encoding='utf-8'))[1]
if not re.fullmatch(r'v[0-9]+', version):
    raise SystemExit('Use a numeric version such as v168.')
release = r / 'releases' / version
exe = release / f'Starfighter-Playtest-{version}.exe'
zip_path = release / f'Starfighter-Playtest-{version}.zip'
if not exe.exists():
    raise SystemExit('Build the executable first: python tools/build-windows-playtest.py')
if zip_path.exists():
    raise SystemExit('The ZIP already exists; choose a new build rather than overwriting it.')
manifest = json.loads((release / 'build-manifest.json').read_text(encoding='utf-8'))
assert manifest['build'] == version and manifest['executable'] == exe.name
assert hashlib.sha256(exe.read_bytes()).hexdigest() == manifest['executableSha256'], 'EXE changed since it was built'

def assert_frozen_sources(stage):
    # Front-end suites read workspace files. Prove they are the raw sources and
    # assets frozen into this EXE; sourceHashes override the transformed HTML.
    for name, digest in manifest['sourceHashes'].items():
        if name not in ['index.html', 'flight-school.html']:
            assert manifest['contentHashes'][name] == digest, f'{stage}: source changed during the build: {name}'
    expected = {**manifest['contentHashes'], **manifest['sourceHashes']}
    for name, digest in expected.items():
        source = r / name
        assert source.is_file() and hashlib.sha256(source.read_bytes()).hexdigest() == digest, f'{stage}: frozen source differs: {name}'

assert_frozen_sources('Before verification')

# 1) Run the packaged EXE's own self-test against a scratch data folder (never the real save location).
scratch = r / 'artifacts' / f'windows-{version}-selftest'
assert scratch.resolve().is_relative_to((r / 'artifacts').resolve()) and scratch.name == f'windows-{version}-selftest', 'Self-test scratch must stay inside this workspace artifacts folder'
if scratch.exists():
    shutil.rmtree(scratch)
done = subprocess.run([str(exe), '--self-test', '--data-root', str(scratch)], timeout=900)
self_test = json.loads((scratch / 'self-test.json').read_text(encoding='utf-8'))
assert done.returncode == 0 and self_test['passed'] is True, 'EXE self-test failed'
assert self_test['files'] == manifest['files'], (self_test['files'], manifest['files'])
shutil.copy2(scratch / 'self-test.json', r / 'artifacts' / f'windows-{version}-self-test.json')
shutil.rmtree(scratch)  # the unpacked copy is ~400 MB and is not evidence

# 2) Front-end check suites: exit status decides pass/fail; the count comes from the suite's own summary.
SUITES = [('game', 'verify-game.cjs'), ('diagnostics', 'verify-diagnostics.cjs'), ('combatDiagnostics', 'verify-combat-diagnostics-v176.cjs'), ('playtestHooks', 'verify-playtest-hooks-v176.cjs'), ('encyclopedia', 'verify-field-guide.cjs'), ('encyclopediaIntegration', 'verify-field-guide-integration.cjs'), ('rewardPreviews', 'verify-reward-preview-v176.cjs'), ('controlsIntegration', 'verify-controls-integration.cjs'),
          ('trainingController', 'verify-training.cjs'), ('trainingIntegration', 'verify-training-integration.cjs'), ('introBindings', 'verify-intro-bindings-v159.cjs'),
          ('introRecap', 'verify-intro-recap.cjs'), ('garageIntro', 'verify-garage-intro-v159.cjs'), ('retryRefit', 'verify-retry-refit.cjs'), ('lossRetry', 'verify-loss-retry.cjs')]
if int(version[1:]) >= 178:
    SUITES += [('coreExposure', 'verify-core-exposure-v178.cjs'), ('coreExposureIntegration', 'verify-core-exposure-integration-v178.cjs'), ('coreMaterial', 'verify-core-material-v178.cjs')]
if int(version[1:]) >= 179:
    SUITES += [('forceIdentity', 'verify-force-identity-v179.cjs')]
if int(version[1:]) >= 180:
    SUITES += [('enemyRoles', 'verify-enemy-roles-v180.cjs')]
if int(version[1:]) >= 181:
    SUITES += [('beamWeapon', 'verify-beam-weapon-v181.cjs')]
if int(version[1:]) >= 182:
    SUITES += [('jointCapAlpha', 'verify-joint-cap-alpha-v182.cjs'), ('breakOwnership', 'verify-break-ownership-v182.cjs'), ('bloodstarParts', 'verify-bloodstar-parts-v182.cjs')]
if int(version[1:]) >= 184:
    SUITES += [('postBossGarage', 'verify-post-boss-garage-v184.cjs')]
if 184 <= int(version[1:]) < 292:
    SUITES += [('garageBuild', 'verify-garage-build-v184.cjs')]
if int(version[1:]) >= 292:
    SUITES += [('garageParts', 'verify-garage-parts.cjs'), ('gunParts', 'verify-gun-parts.cjs'), ('podParts', 'verify-pod-parts.cjs'), ('hullParts', 'verify-hull-parts.cjs')]
if int(version[1:]) >= 294:
    SUITES += [('missionReplays', 'verify-mission-replays.cjs'), ('touchControls', 'verify-touch-controls.cjs'), ('exodusLane', 'verify-exodus-lane.cjs'), ('longVigil', 'verify-long-vigil.cjs'), ('silentEmbassy', 'verify-silent-embassy.cjs'),
               ('kiteStation', 'verify-kite-station.cjs'), ('tetherLine', 'verify-tether-line.cjs'), ('lastFlight', 'verify-last-flight.cjs')]
if int(version[1:]) >= 300:
    SUITES += [('lastSignal', 'verify-last-signal.cjs'), ('openWide', 'verify-open-wide.cjs'), ('combatBlood', 'verify-combat-blood.cjs'), ('exodusSwarm', 'verify-exodus-swarm.cjs'), ('redlash', 'verify-redlash.cjs')]
# The relay -> different-core rule existed only in the local v185-v187 builds. The game committed from v208 on uses the
# forward weak-spot rule from v178, so these two suites apply to v185-v187 only. Retirements are written into VERIFICATION.json.
RETIRED_SUITES = {}
if 185 <= int(version[1:]) <= 187:
    SUITES += [('storyExposure', 'verify-story-exposure-v185.cjs')]
elif int(version[1:]) > 187:
    RETIRED_SUITES['storyExposure'] = 'tests the v185-v187 relay circuit, which is not in the committed game from v208 on'
if 186 <= int(version[1:]) <= 187:
    SUITES += [('coreApproach', 'verify-core-approach-v186.cjs')]
elif int(version[1:]) > 187:
    RETIRED_SUITES['coreApproach'] = 'tests the v185-v187 relay circuit, which is not in the committed game from v208 on'
if int(version[1:]) >= 216:
    SUITES += [('flightRecorder', 'verify-flight-recorder.cjs'), ('uiPolish', 'verify-ui-polish.cjs')]
if int(version[1:]) >= 228:
    SUITES += [('bossPolish', 'verify-boss-polish-v228.cjs')]
if int(version[1:]) >= 230:
    SUITES += [('sfxSamples', 'verify-sfx-samples.cjs'), ('sampledSfx', 'verify-sampled-sfx-integration.cjs'), ('audioClarity', 'verify-audio-clarity.cjs'), ('storySounds', 'verify-story-sounds.cjs'), ('storyVoices', 'verify-story-voices.cjs')]
frontend, failures, retired_checks = {}, [], []
def run_suite(item):
    key, script = item
    env = {key: value for key, value in os.environ.items() if key != 'STARFIGHTER_TEST_FILTER'}
    run = subprocess.run(['node', str(r / 'tools' / script)], cwd=r, env=env, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1800)
    out = run.stdout + run.stderr
    summary = re.search(r'(\d+)\s[^\n]*?passed', out)
    count = int(summary[1]) if summary else len(re.findall(r'^PASS\b', out, re.M))
    return key, run.returncode, count, out

def collect(result):
    key, code, count, out = result
    frontend[key] = count
    retired_checks.extend({'suite': key, 'check': line[len('RETIRED '):].strip()} for line in out.splitlines() if line.startswith('RETIRED '))
    print(f'{key:22s} exit={code} count={count}', flush=True)
    if code != 0:
        failures.append(key)
        (r / 'artifacts' / f'package-{version}-{key}-failure.txt').write_text(out, encoding='utf-8')

# The diagnostics microbenchmark measures wall time; run it without competing
# suites. Other verifiers have independent VM pilots and artifact filenames.
for item in SUITES:
    if item[0] == 'diagnostics':
        collect(run_suite(item))
with ThreadPoolExecutor(max_workers=max(1, int(arg('--workers') or 3))) as pool:
    pending = [pool.submit(run_suite, item) for item in SUITES if item[0] != 'diagnostics']
    for future in as_completed(pending):
        collect(future.result())
frontend = {key: frontend[key] for key, _ in SUITES}
if failures:
    raise SystemExit('Front-end suites failed: ' + ', '.join(failures))
assert_frozen_sources('After verification')

# 3) Verification report (limits are stated, not implied)
review_path = arg('--browser-review')
review = json.loads(Path(review_path).read_text(encoding='utf-8')) if review_path else []
report = {
    'build': version, 'passed': True, 'files': self_test['files'], 'payloadSha256': self_test['payloadSha256'], 'tests': self_test['tests'],
    'frontendChecks': frontend, 'browserReview': review,
    'limits': [
        'Memory-only temporary pilots and simulated input; no real pilot storage changed.',
        'Controller device is explicitly simulated, not physical gamepad validation.',
        'The EXE loopback self-test is separate from the browser review; the native Windows app window was not inspected.',
        'The diagnostics SAVE FILE download was tested with an injected download hook and in-page storage, not clicked in the packaged window.',
    ],
    'frozenSourceHashes': manifest['sourceHashes'],
    'workspaceMatchesFrozenPayload': True,
    'retiredSuites': RETIRED_SUITES,
    'retiredChecks': retired_checks,
}
(release / 'VERIFICATION.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
# The shipped roadmap omits the owner-internal Housekeeping section (repository and Git notes).
roadmap = (r / 'ROADMAP.md').read_text(encoding='utf-8')
start = roadmap.find('### Housekeeping, any time')
if start >= 0:
    end = roadmap.find(chr(10) + '## ', start)
    roadmap = roadmap[:start].rstrip(chr(10)) + chr(10) + chr(10) + (roadmap[end + 1:] if end >= 0 else '')
(release / 'ROADMAP.md').write_text(roadmap, encoding='utf-8', newline='')

# 4) ZIP (same layout as v159: one folder containing the files) and its hash
members = [exe.name, 'READ ME FIRST.txt', 'FEEDBACK.txt', 'SHA256.txt', 'build-manifest.json', 'VERIFICATION.json', 'ROADMAP.md']
changes = Path(arg('--changes') or r / 'docs' / 'playtest' / f'{version}-changes.txt')
if changes.exists():
    change_name = 'WHAT CHANGED SINCE v177.txt' if version in ['v185','v186','v187'] else 'WHAT CHANGED.txt'
    shutil.copy2(changes, release / change_name)
    members.insert(1, change_name)
    report['changeNotes'] = {'file': change_name, 'sha256': hashlib.sha256((release / change_name).read_bytes()).hexdigest()}
    (release / 'VERIFICATION.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for name in members:
        z.write(release / name, f'Starfighter-Playtest-{version}/{name}')
digest = hashlib.sha256(zip_path.read_bytes()).hexdigest()
(release / 'ZIP-SHA256.txt').write_text(f'{digest}  {zip_path.name}\n', encoding='utf-8')
print(json.dumps({'zip': str(zip_path), 'MiB': round(zip_path.stat().st_size / 1024 ** 2, 1), 'sha256': digest, 'frontendChecks': frontend}))
