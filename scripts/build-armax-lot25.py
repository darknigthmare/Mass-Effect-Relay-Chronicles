"""Build or verify the lot 25 Armax gameplay catalogue using the actual game modules."""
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
PARENT = ROOT / 'docs/armax/lot24/production-catalog-delta.json'
OUT = ROOT / 'docs/armax/lot25'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true', help='Compare without writing files')
args = parser.parse_args()
parent = json.loads(PARENT.read_text(encoding='utf-8'))
book = load_workbook(PARENT.parent / 'Armax_Nacre_Lot24.xlsx')
runtime = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
import { ARMAX_FIGHTERS, ARMAX_STAGES } from './src/armax-data.js';
import { armaxArchive } from './src/armax-archive.js';
import { TEAM_RULES, teamProfile } from './src/armax-team.js';
import { ARMAX_TOURNAMENT_SIZES } from './src/armax-tournament.js';
import { createArmaxMatch } from './src/armax-engine.js';
import { practiceLessons, practiceDummies } from './src/armax-practice-lab.js';
import { createArmaxRush, armaxRushBoss } from './src/armax-rush.js';
const archive = armaxArchive().flatMap(group => group.items.map(x=>[x.id, 'public/'+x.image]));
const profiles = [], sessions = {}, routes = {};
for (const p of ARMAX_FIGHTERS) {
  const {assist,taunt} = teamProfile(p.id);
  profiles.push({id:p.id,name:p.name,assist,taunt: {name:taunt.name,line:taunt.line}});
  for (const q of ARMAX_FIGHTERS) for (const repertoire of [false,true]) {
    const state = createArmaxMatch({fighters:[p,q],repertoire,mode:'training'});
    for (const {id,label,hint} of practiceLessons(state)) {
      const entry = sessions[id] ??= {label,hint,classic:0,repertoire:0};
      entry[repertoire ? 'repertoire' : 'classic']++;
    }
  }
}
for (const size of [5,20]) {
  const series=createArmaxRush(ARMAX_FIGHTERS[0].id,{size});
  routes[size]=Array.from({length:size}, (_,n)=>{
    const {id,name,stageId}=armaxRushBoss(series,n);
    return {id,name,stage:ARMAX_STAGES.find(s=>s.id===stageId).name};
  });
}
console.log(JSON.stringify({archive,profiles,sessions,routes,team:TEAM_RULES,
  tournament:ARMAX_TOURNAMENT_SIZES,dummies:Object.keys(practiceDummies)}));
"""], cwd=ROOT))

catalogue = {row[0]: row[6] for row in list(book['Catalogue'].values)[1:] if row[0].startswith('nacre_')}
assert dict(runtime['archive']) == catalogue and len(runtime['archive']) == 110
assert len(set(catalogue.values())) == len(catalogue)
assert all((ROOT / image).is_file() for image in catalogue.values())
# Keep this historical export reproducible when later lots add lessons
# and coordination rules. Missing or changed lot 25 data still fails --check.
lesson_ids = ('distance', 'high', 'low', 'throw', 'punish', 'confirm', 'shield', 'super',
              'approach', 'reload', 'interrupt', 'biotic')
rule_names = ('tagCost', 'assistCost', 'tagCooldown', 'assistCooldown', 'tagTransfer',
              'tagDuration', 'assistDuration', 'tauntDuration')
runtime['sessions'] = {key: runtime['sessions'][key] for key in lesson_ids}
runtime['team'] = {key: runtime['team'][key] for key in rule_names}
assert len(runtime['profiles']) == 10 and len(runtime['sessions']) == 12
assert runtime['tournament'] == [4, 8, 16]
profiles = {}
for entry in runtime['profiles']:
    assert entry['assist']['meterCost'] == runtime['team']['assistCost']
    profiles[entry['id']] = {
        'status': 'Prototype', 'source': 'src/armax-team.js', 'playableInRelay': True,
        'assist': entry['assist'], 'taunt': entry['taunt'], 'animationComplete': False,
    }
routes = {key: [b['id'] for b in route] for key, route in runtime['routes'].items()}
assert len(set(routes['20'])) == 20 and set(routes['5']) <= set(routes['20'])
counts = {**parent['currentCounts'], 'newlyWiredInPrototypeCode': 0, 'newIllustrations': 0,
          'assists': len(profiles), 'taunts': len(profiles), 'practiceLessons': len(runtime['sessions']),
          'practiceDummies': len(runtime['dummies']), 'archiveItems': len(catalogue)}
delta = {
    'schemaVersion': 1, 'revisionLot': 'lot25', 'updatedOn': '2026-12-14',
    'baseCommit': 'f910359dbd1490613c3bc3c5c42d3cce2a165a04',
    'parentCatalog': str(PARENT.relative_to(ROOT)), 'parentCatalogSha256': hashlib.sha256(PARENT.read_bytes()).hexdigest(),
    'scope': 'Modes de jeu et exercices de Nacre. Les identifiants, les images et leur statut artistique sont conservés.',
    'currentCounts': counts, 'globalFidelityCertified': False, 'changes': profiles,
    'teamRules': runtime['team'], 'bossSeries': routes, 'tournamentSizes': runtime['tournament'],
    'practice': runtime['sessions'], 'features': {name: 'src/armax-' + name + '.js' for name in
        ('team', 'team-assist', 'team-view', 'difficulty', 'practice-lab', 'tournament', 'rush', 'rush-defense', 'archive')},
}
assert all((ROOT / path).is_file() for path in delta['features'].values())


def add_sheet(index, title, rows, widths, height, centered=()):
    sheet = book.create_sheet(title, index)
    for i, row in enumerate(rows, 1):
        for col, value in enumerate(row, 1):
            cell = sheet.cell(i, col, value)
            ref = book['Répertoire'].cell(1 if i == 1 else 2 + i % 2, col)
            cell.font, cell.fill = copy(ref.font), copy(ref.fill)
            cell.alignment = Alignment(horizontal='center' if col in centered else 'left', vertical='center',
                                       wrap_text=True, indent=0 if col in centered else 1)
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


add_sheet(0, 'Lot 25', [
    ['Nacre · 14 décembre 2026', 'Total', 'Contrôle du prototype'],
    ['Fiches Armax', counts['total'], 'Catalogue et images du lot 24 conservés. Les cinq derniers onglets reprennent cet état.'],
    ['Visuels à produire', counts['withoutImage'], 'Périmètre historique. Les 281 images candidates restent à comparer aux références.'],
    ['Visuels dans les Archives', counts['archiveItems'], 'Six collections de Nacre. Consultation sans condition et sans écriture de sauvegarde.'],
    ['Profils de relais', len(profiles), 'Deux combattants distincts par camp. Chaque partenaire conserve ses PV et ses ressources.'],
    ['Assistances', counts['assists'], '25 points de coordination. Soutien vulnérable. Les intentions de la fiche sont des objectifs de conception.'],
    ['Provocations', counts['taunts'], 'Répliques et repères à l’écran. Les poses et les gestes exclusifs restent à produire.'],
    ['Niveaux d’IA', 3, 'Duel libre contre l’IA. Découverte, Standard et Vétéran.'],
    ['Exercices', counts['practiceLessons'], 'Huit exercices communs et quatre dépendants des combattants ou des règles.'],
    ['Formats du tournoi', len(runtime['tournament']), '4, 8 ou 16 places. Six miroirs dans le grand tableau. Enregistrement manuel entre les tours.'],
    ['Séries de boss', len(routes), '5 ou 20 boss, trois tentatives. Reprise séparée avec soins partiels entre les victoires.'],
    ['Fidélité 1:1 certifiée', 0, 'Les contrôles portent sur le prototype et ses données. Aucun changement de validation artistique.'],
], [36, 12, 99], 40, {2})
add_sheet(1, 'Partenaires', [
    ['Combattant', 'Assistance', 'Coût', 'Intention de la fiche', 'Provocation', 'Réplique'],
    *[[p['name'], p['assist']['name'], p['assist']['meterCost'], p['assist']['intent'].replace(' ; ', ', '),
       p['taunt']['name'], p['taunt']['line']] for p in runtime['profiles']],
], [24, 26, 9, 55, 25, 38], 75, {3})
add_sheet(2, 'Exercices', [
    ['Exercice', 'Classique sur 100 duels', 'Répertoire sur 100 duels', 'Objectif et commandes de J1 au clavier'],
    *[[row['label'], row['classic'], row['repertoire'], row['hint']] for row in runtime['sessions'].values()],
], [28, 19, 19, 85], 53, {2, 3})
add_sheet(3, 'Séries', [
    ['Intégrale', 'Sélection', 'Identifiant', 'Boss', 'Arène'],
    *[[i, routes['5'].index(b['id']) + 1 if b['id'] in routes['5'] else None, b['id'], b['name'], b['stage']]
      for i, b in enumerate(runtime['routes']['20'], 1)],
], [14, 14, 24, 43, 55], 32, {1, 2})
book.active = 0
for i, sheet in enumerate(book):
    sheet.sheet_view.tabSelected = i == 0
    sheet.sheet_view.topLeftCell = 'A1'
output = OUT / 'production-catalog-delta.json'
path = OUT / 'Armax_Nacre_Lot25.xlsx'
if not args.check:
    OUT.mkdir(exist_ok=True)
    output.write_text(json.dumps(delta, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    book.save(path)
assert json.loads(output.read_text(encoding='utf-8')) == delta, output
check = load_workbook(path, read_only=True)
assert book.sheetnames == check.sheetnames
for sheet in book:
    assert list(check[sheet.title].values) == list(sheet.values), sheet.title
    print(sheet.title, sheet.max_row - 1)
check.close()
