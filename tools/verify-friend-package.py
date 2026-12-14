"""Audit a completed friend ZIP without extracting it or changing saves."""
from pathlib import Path
import hashlib
import json
import re
import sys
import zipfile

root = Path(__file__).resolve().parent.parent
version = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--version=')), 'v185')
assert re.fullmatch(r'v[0-9]+', version)
release = root / 'releases' / version
archive = release / f'Starfighter-Playtest-{version}.zip'
prefix = f'Starfighter-Playtest-{version}/'
manifest = json.loads((release / 'build-manifest.json').read_text(encoding='utf-8'))
verification = json.loads((release / 'VERIFICATION.json').read_text(encoding='utf-8'))
checks = []

def digest_file(path):
    with path.open('rb') as stream:
        return digest_stream(stream)

def digest_stream(stream):
    h = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
        h.update(chunk)
    return h.hexdigest()

assert manifest['build'] == version and verification['build'] == version
assert verification['passed'] and verification['workspaceMatchesFrozenPayload']
assert verification['files'] == manifest['files']
assert verification['frozenSourceHashes'] == manifest['sourceHashes']
assert all(isinstance(n, int) and n > 0 for n in verification['frontendChecks'].values())
checks.append('packaged EXE self-test and every required suite passed')

for name, expected in manifest['contentHashes'].items():
    if name not in ['index.html', 'flight-school.html']:
        assert digest_file(root / name) == expected, name
for name, expected in manifest['sourceHashes'].items():
    assert digest_file(root / name) == expected, name
    if name not in ['index.html', 'flight-school.html']:
        assert manifest['contentHashes'][name] == expected, name
assert not any(n.startswith(('artifacts/', 'tools/', 'releases/', '.git/', '.codex/')) for n in manifest['contentHashes'])
checks.append('all frozen runtime sources and assets match; development files excluded')

exe_name = manifest['executable']
exe_hash = digest_file(release / exe_name)
assert exe_hash == manifest['executableSha256']
assert (release / 'SHA256.txt').read_text(encoding='utf-8').split()[0] == exe_hash
checks.append('EXE checksum matches its manifest and checksum file')

change_name = verification['changeNotes']['file']
members = [exe_name, change_name, 'READ ME FIRST.txt', 'FEEDBACK.txt', 'SHA256.txt', 'build-manifest.json', 'VERIFICATION.json', 'ROADMAP.md']
with zipfile.ZipFile(archive) as z:
    assert z.namelist() == [prefix + n for n in members]
    assert z.testzip() is None
    for name in members:
        with z.open(prefix + name) as stream:
            assert digest_stream(stream) == digest_file(release / name), name
checks.append('all eight ZIP members pass CRC and match the delivered files byte for byte')

for target, template in [('READ ME FIRST.txt', 'READ_ME_FIRST.template.txt'), ('FEEDBACK.txt', 'FEEDBACK.template.txt')]:
    actual = (release / target).read_text(encoding='utf-8')
    expected = (root / 'docs' / 'playtest' / template).read_text(encoding='utf-8').replace('@VERSION@', version)
    assert actual == expected and '@VERSION@' not in actual
changes = release / change_name
assert digest_file(changes) == verification['changeNotes']['sha256']
assert changes.read_bytes() == (root / 'docs' / 'playtest' / f'{version}-changes.txt').read_bytes()
checks.append('launch, feedback and change guides contain the reviewed version-specific text')

zip_hash = digest_file(archive)
assert (release / 'ZIP-SHA256.txt').read_text(encoding='utf-8').split()[0] == zip_hash
checks.append('ZIP checksum matches the complete delivered archive')

if version in ['v185', 'v186', 'v187']:
    previous = root / 'releases' / 'v177' / 'Starfighter-Playtest-v177.zip'
    assert digest_file(previous) == '72523fac5c7a09d2108b247bed4eab1a810fc0af0266a28d266c4c7e03951f35'
    checks.append('previous v177 ZIP remains byte-exact')

report = {
    'version': version, 'passed': True, 'checks': checks,
    'zip': str(archive), 'zipBytes': archive.stat().st_size, 'zipSha256': zip_hash,
    'exeSha256': exe_hash, 'embeddedFiles': manifest['files'], 'archiveMembers': members,
    'suiteCount': len(verification['frontendChecks']), 'checksPassed': sum(verification['frontendChecks'].values()),
    'limits': ['EXE host/content self-test and automated logic checks; no natural campaign or physical-controller validation.',
               'No real save profile was opened or changed for packaging.'],
}
output = root / 'artifacts' / f'friend-package-{version}-audit.json'
output.write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
print(json.dumps({k: report[k] for k in ['version', 'passed', 'zipBytes', 'zipSha256', 'embeddedFiles', 'suiteCount', 'checksPassed']}))
