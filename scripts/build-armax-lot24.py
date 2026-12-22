"""Export the Nacre lot 24 delta. Use --check to verify the checked-in files."""
import argparse
import hashlib
import json
import subprocess
from copy import copy
from pathlib import Path

from openpyxl import load_workbook
from openpyxl.styles import Alignment
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parents[1]
PARENT = ROOT / 'docs/armax/lot23/production-catalog-delta.json'
OUT = ROOT / 'docs/armax/lot24'
WORLD = ROOT / 'DLC/LesDettesDeNacre/nacre-world.json'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true', help='Compare without writing files')
args = parser.parse_args()


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def by_id(items):
    index = {item['id']: item for item in items}
    assert len(index) == len(items), 'Identifiants dupliqués'
    return index


# Resolve the two previous records by ID, including the candidate for Halek.
parent = json.loads(PARENT.read_text())
base = ROOT / parent['parentCatalog']
assert digest(base) == parent['parentCatalogSha256']
entries = by_id(json.loads(base.read_text())['entries'])
for key, patch in parent['changes'].items():
    entries[key].update(patch)
originals = {key for key in entries if key.startswith('nacre_')}
wired_before = {key for key in originals if entries[key]['prototypeImplementedInCode']}
assert len(wired_before) == parent['currentCounts']['originalEntriesWiredInPrototypeCode'] == 79
world = json.loads(WORLD.read_text())
specs = by_id(world['props'] + world['projectilesVfx'])
manifest = by_id(json.loads((base.parent / 'asset-manifest.json').read_text())['assets'])

runtime = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
import { ARMAX_FIGHTERS, ARMAX_STAGES } from './src/armax-data.js';
import { ARMAX_BOSSES, ARMAX_ENEMIES, ARMAX_EFFECTS } from './src/armax-expansion-data.js';
import { armaxStageProp } from './src/armax-stage.js';
import { armaxEffectDefinitions, proofArt } from './src/armax-fx.js';
import { armaxRepertoire } from './src/armax-moves.js';
import { armaxDecisions } from './src/armax-decisions.js';
const profiles = [...ARMAX_FIGHTERS, ...ARMAX_BOSSES, ...ARMAX_ENEMIES];
const assets = [...profiles, ...ARMAX_STAGES, ...ARMAX_EFFECTS].filter(x => x.assetAvailable);
const combatFX = {};
for (const profile of profiles) {
    const selected = [false, true].flatMap(kit => armaxEffectDefinitions([profile], kit));
    for (const id of new Set(selected.map(fx => fx.id)))
        if (id.startsWith('nacre_fx_')) (combatFX[id] ??= []).push(profile.id);
}
const props = ARMAX_STAGES.map(stage => ({ ...armaxStageProp(stage.id), stageId: stage.id }));
const moves = [], choices = [];
for (const f of ARMAX_FIGHTERS) {
    const kit = armaxRepertoire(f.id);
    for (const m of [...kit.normalMoves, kit.command, kit.throw, ...kit.specials, kit.super])
        moves.push([f.name, m.input, m.name, m.damage, m.startupFrames, m.activeFrames,
                    m.recoveryFrames, m.meterCost ?? 0, m.guard]);
    for (const c of armaxDecisions(f.id)) choices.push([f.name, c.id, c.label, c.outcome]);
}
console.log(JSON.stringify({ assets: [...assets, ...props], combatFX, proof: proofArt.id, moves, choices }));
"""], cwd=ROOT))

assets = by_id(runtime['assets'])
assert assets.keys() == originals and len(assets) == 110
for key, asset in assets.items():
    path = 'public/' + (asset.get('sprite') or asset['image'])
    assert entries[key]['assetFiles'] == [path], key
    # Every PNG is inherited. Check the selected master, including revised art.
    assert digest(ROOT / path) == manifest.get(key, entries[key])['sha256'], key
assert runtime['proof'] == 'nacre_fx_20'
assert set(runtime['combatFX']) == {fx['id'] for fx in world['projectilesVfx']} - {'nacre_fx_20'}

changes = {}
bindings = []
for key, spec in specs.items():
    if key in wired_before:
        continue
    asset = assets[key]
    if 'stageId' in spec:
        stage = spec['stageId']
        assert asset['stageId'] == stage and asset['name'] == spec['name'], key
        source, context = 'src/armax-stage.js', entries[stage]['name']
        hook = {'stageId': stage, 'decorative': True}
        pending = spec['parts']
    else:
        hook = {'effectKind': asset['kind']}
        if key == runtime['proof']:
            source, context = 'src/armax-ui.js', 'Conclusion de route'
        else:
            source = 'src/armax-fx.js'
            profiles = runtime['combatFX'][key]
            hook['selectedForProfiles'] = profiles
            context = ' · '.join(entries[pid]['name'] for pid in profiles[:3])
            if len(profiles) > 3:
                context += f' et {len(profiles)-3} autres'
        pending = spec['phases']
    assert (ROOT / source).is_file(), source
    changes[key] = dict(prototypeImplementedInCode=True, status='Prototype', source=source,
                        animationComplete=False, **hook)
    art = manifest[key]
    bindings.append([key, spec['name'], context, source, art['selectedRevision'],
                     f"{art['width']} × {art['height']}", ' · '.join(p['name'] for p in pending)])
assert changes.keys() == originals - wired_before and len(bindings) == 31

bosses = [
    ('nacre_boss_03', 'src/armax-triage.js', 'Balise alimentée destructible, sonde neutralisable et éjection.'),
    ('nacre_boss_17', 'src/armax-thermal.js', 'Sol refroidi, soupapes alternées, jet court et éjection.'),
]
for key, source, note in bosses:
    assert key in wired_before and (ROOT / source).is_file()
    changes[key] = dict(status='Prototype', source=source, prototypeImplementedInCode=True,
                        fullKitImplemented=False, animationComplete=False, encounterNote=note)

# Reuse the lot 23 formatting. Read content from the catalogues and the game.
book = load_workbook(PARENT.parent / 'Armax_Nacre_Lot23.xlsx')
overview, catalogue, moves, choices = book.worksheets
for sheet, data in [(moves, runtime['moves']), (choices, runtime['choices'])]:
    assert [list(row) for row in sheet.values][1:] == data, sheet.title
assert len(runtime['moves']) == 160 and len(runtime['choices']) == 20
assert catalogue.max_row == len(entries) + 1 == 327
present = 0
for i, (key, row) in enumerate(entries.items(), 2):
    assert catalogue.cell(i, 1).value == key
    files = row['assetFiles']
    assert all((ROOT / path).is_file() for path in files), key
    present += bool(files)
    assert not row.get('fidelity1to1Validated')
    values = [key, row['name'], row['category'], 'Candidate' if files else 'Manquante',
              'Prototype' if key in assets else 'Hors lot', 'Non', ' · '.join(files) or None]
    for col, value in enumerate(values, 1):
        catalogue.cell(i, col).value = value
assert present == parent['currentCounts']['withImage'] == 281
counts = dict(total=len(entries), withImage=present, withoutImage=len(entries)-present,
              originalWithImage=len(originals), originalEntriesWiredInPrototypeCode=len(assets),
              newlyWiredInPrototypeCode=len(bindings), newIllustrations=0, certified1to1=0,
              repertoireMoves=len(runtime['moves']), localOutcomes=len(runtime['choices']))
delta = {
    'schemaVersion': 1, 'revisionLot': 'lot24', 'updatedOn': '2026-12-14',
    'baseCommit': '51871a85576abdc8ed43b64c6d27a7268c1bf375',
    'parentCatalog': str(PARENT.relative_to(ROOT)), 'parentCatalogSha256': digest(PARENT),
    'scope': 'Complément du lot 23 par identifiant. Les raccordements concernent le prototype. '
             'Les contrôles des lots précédents conservent leur portée historique.',
    'currentCounts': counts, 'globalFidelityCertified': False, 'changes': changes,
    'features': {'localVersus': 'src/armax-local.js', 'combatAudio': 'src/armax-audio.js'},
}
assert all((ROOT / source).is_file() for source in delta['features'].values())


def fill(sheet, rows, widths, height, centered):
    for i, row in enumerate(rows, 1):
        for col, value in enumerate(row, 1):
            cell = sheet.cell(i, col)
            cell.value = value
            ref = moves.cell(1 if i == 1 else 2 + i % 2, col)
            cell.font, cell.fill, cell.alignment = copy(ref.font), copy(ref.fill), copy(ref.alignment)
            if col in centered:
                cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        sheet.row_dimensions[i].height = 36 if i == 1 else height
    for i, width in enumerate(widths, 1):
        sheet.column_dimensions[get_column_letter(i)].width = width
    sheet.auto_filter.ref = sheet.dimensions
    sheet.freeze_panes = 'B2'
    sheet.sheet_view.showGridLines = False
    sheet.sheet_properties.pageSetUpPr.fitToPage = True
    sheet.page_setup.orientation = 'landscape'
    sheet.page_setup.fitToWidth, sheet.page_setup.fitToHeight = 1, 0
    sheet.print_title_rows = '1:1'


overview.title = 'Lot 24'
fill(overview, [
    ['Nacre · 14 décembre 2026', 'Total', 'Périmètre du contrôle'],
    ['Fiches Armax', len(entries), 'Catalogue du lot 22 et compléments des lots 23 et 24.'],
    ['Fiches illustrées', present, 'Les images candidates proviennent des lots précédents.'],
    ['Visuels manquants', counts['withoutImage'], 'Les visuels historiques restent à produire.'],
    ['Raccordements Nacre', len(assets), '10 combattants, 20 arènes, 20 ennemis, 20 boss, 20 accessoires et 20 effets.'],
    ['Nouveaux raccordements', len(bindings), '20 accessoires décoratifs et 11 effets. Le détail figure dans Raccordements.'],
    ['Boss enrichis', len(bosses), 'Halek Orr et Iven Marr restent des prototypes. Les signaux sonores accompagnent les annonces visuelles.'],
    ['Joueurs en duel local', 2, 'Clavier partagé ou manettes. Les guides des deux combattants restent accessibles en pause.'],
    ['Coups du répertoire', counts['repertoireMoves'], 'Durées en pas de 1/60 s. Dégâts de base avant protection et enchaînement.'],
    ['Suites de route', counts['localOutcomes'], 'Une seule décision par route terminée. Les conséquences sont narratives.'],
    ['Fidélité 1:1 certifiée', 0, 'Les contrôles de fichiers et de code ne valident ni les animations ni la fidélité artistique.'],
], [39, 13, 92], 42, {2})
detail = book.create_sheet('Raccordements', 1)
fill(detail, [
    ['ID', 'Sujet', 'Arène ou contexte', 'Source', 'Révision', 'Pixels natifs', 'Pièces ou phases à produire séparément'],
    *bindings,
], [23, 31, 36, 27, 13, 18, 54], 56, {5, 6})

catalogue_path = OUT / 'production-catalog-delta.json'
path = OUT / 'Armax_Nacre_Lot24.xlsx'
if not args.check:
    OUT.mkdir(exist_ok=True)
    catalogue_path.write_text(json.dumps(delta, ensure_ascii=False, indent=2) + '\n')
    book.save(path)
assert json.loads(catalogue_path.read_text()) == delta, catalogue_path
check = load_workbook(path, read_only=True)
assert check.sheetnames == book.sheetnames
for sheet in book:
    assert list(check[sheet.title].values) == list(sheet.values), sheet.title
    print(sheet.title, sheet.max_row - 1)
check.close()
