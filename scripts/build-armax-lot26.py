"""Build or verify the lot 26 Armax gameplay catalogue using the actual game modules."""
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
PARENT = ROOT / 'docs/armax/lot25/production-catalog-delta.json'
OUT = ROOT / 'docs/armax/lot26'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true', help='Compare without writing files')
args = parser.parse_args()
parent = json.loads(PARENT.read_text(encoding='utf-8'))
book = load_workbook(PARENT.parent / 'Armax_Nacre_Lot25.xlsx')
runtime = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
import { ARMAX_FIGHTERS as fighters } from './src/armax-data.js';
import { armaxArchive } from './src/armax-archive.js';
import { ARMAX_RULES,createArmaxMatch } from './src/armax-engine.js';
import { challenges } from './src/armax-challenges.js';
import { TEAM_RULES as team } from './src/armax-team.js';
import { practiceLessons } from './src/armax-practice-lab.js';
import { ARMAX_REPLAY_LIMIT } from './src/armax-replay.js';
const archive = armaxArchive().flatMap(group => group.items.map(x=>[x.id,'public/'+x.image]));
const solo={}, formats={tag:[],assist:[],hybrid:[]};
for (const player of fighters) for (const opponent of fighters) for (const repertoire of [false,true]){
  const state=createArmaxMatch({fighters:[player,opponent],mode:'training',repertoire});
  for(const {id,label,hint} of practiceLessons(state)){
    const row=solo[id]??={label,hint,classic:0,repertoire:0};
    row[repertoire?'repertoire':'classic']++;
  }
}
for (const teamMode of Object.keys(formats)){
  const state=createArmaxMatch({fighters:fighters.slice(0,2),partners:fighters.slice(2,4),mode:'training',teamMode});
  formats[teamMode]=practiceLessons(state).map(({id,label,hint})=>({id,label,hint}));
}
console.log(JSON.stringify({archive,team,solo,formats,challenges,profiles:fighters.map(p=>p.id),
  hz:ARMAX_RULES.hz,replayLimit:ARMAX_REPLAY_LIMIT}));
"""], cwd=ROOT))

catalogue = {row[0]: row[6] for row in list(book['Catalogue'].values)[1:] if row[0].startswith('nacre_')}
assert dict(runtime['archive']) == catalogue and len(runtime['archive']) == len(set(catalogue.values())) == 110
assert all((ROOT / image).is_file() for image in catalogue.values())
solo, formats, team = runtime['solo'], runtime['formats'], runtime['team']
assert set(solo) - set(parent['practice']) == {'drone'} and len(solo) == 13
assert {mode: [item['id'] for item in items] for mode, items in formats.items()} == {
    'tag': ['tag', 'duo'], 'assist': ['assist'], 'hybrid': ['tag', 'assist', 'duo']}
assert all(team[key] == val for key, val in parent['teamRules'].items())
assert set(runtime['profiles']) == set(parent['changes']) and runtime['hz'] == 60
assert len({c['source'] for c in runtime['challenges']}) == 4
bible = (OUT.parent / 'bible/EXTENSION_01_EQUIPES_ET_BONUS.md').read_text(encoding='utf-8')
assert all(c['source'] in bible for c in runtime['challenges'])
trials = json.loads((OUT / 'qa/rush-balance.json').read_text(encoding='utf-8'))
strategies = {'heavy': 'Lourd répété', 'lowOnHighGuard': 'Bas contre garde haute', 'varied': 'Alternance et garde'}
summary = []
for strategy, label in strategies.items():
    for rules in [False, True]:
        group = [t for t in trials if t['strategy'] == strategy and t['repertoire'] is rules]
        assert sorted(t['fighter'] for t in group) == sorted(runtime['profiles'])
        assert all(t['battles'] == 20 and 0 <= t['wins'] <= 20 for t in group)
        summary.append([label, 'Répertoire' if rules else 'Classique',
                        *[sum(t[key] for t in group) for key in ('battles','wins','withPattern','withCounter')]])
assert len(trials) == 60
pairs = len(runtime['profiles']) * (len(runtime['profiles']) - 1)
counts = {**parent['currentCounts'], 'practiceLessons': len(solo) + len(formats['hybrid']),
          'soloLessons': len(solo), 'teamLessons': len(formats['hybrid']),
          'orderedTeams': pairs, 'bonusChallenges': len(runtime['challenges'])}
delta = {
    'schemaVersion': 1, 'revisionLot': 'lot26', 'updatedOn': '2026-12-14',
    'baseCommit': 'd7cdd43d5867c3853135056ce933bb0965571cb6',
    'parentCatalog': str(PARENT.relative_to(ROOT)), 'parentCatalogSha256': hashlib.sha256(PARENT.read_bytes()).hexdigest(),
    'scope': 'Équipes, entraînement, défis, relecture et séries de Nacre. Visuels et statuts artistiques conservés.',
    'currentCounts': counts, 'globalFidelityCertified': False, 'teamRules': team,
    'practice': solo, 'teamPractice': formats, 'challenges': runtime['challenges'],
    'replay': {'maxSteps': runtime['replayLimit'], 'hz': runtime['hz'], 'modes': ['cpu', 'local'], 'persistent': False},
    'rushBalance': 'qa/rush-balance.json',
    'features': {name: 'src/armax-' + name + '.js' for name in
        ('team', 'team-duo', 'sequence', 'challenges', 'moves-effects', 'practice-lab', 'replay', 'rush-defense')},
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


add_sheet(0, 'Lot 26', [
    ['Nacre · 14 décembre 2026', 'Total', 'Fonctionnement et limites du prototype'],
    ['Fiches Armax', counts['total'], 'Les onglets à partir de Lot 25 et les identifiants des créations sont conservés.'],
    ['Images candidates', counts['withImage'], 'Dont 110 créations de Nacre consultables dans les Archives.'],
    ['Visuels à produire', counts['withoutImage'], 'Visuels historiques. Aucune nouvelle illustration dans ce lot.'],
    ['Équipes ordonnées', pairs, 'Dix meneurs et neuf partenaires possibles. Une même séquence de duo est adaptée aux paires.'],
    ['Coût de la super duo', team['duoCost'], 'Points de coordination. Ouverture au contact en Relais et Hybride.'],
    ['Dégâts de base du duo', team['duoDamage'], 'Total des trois impacts avant réduction. Une garde ou une esquive empêche la séquence.'],
    ['Défis', counts['bonusChallenges'], 'La réussite et le temps concernent la tentative courante. Aucune récompense persistante.'],
    ['Exercices distincts', counts['practiceLessons'], 'Treize en solo et trois en équipe. Leur disponibilité dépend des règles et des participants.'],
    ['Minutes de relecture', runtime['replayLimit']//(60*runtime['hz']), 'Dernier duel libre terminé. Sélectionner le résultat pour revoir le combat dans la session.'],
    ['Duels de boss simulés', sum(row[2] for row in summary), 'Dix personnages, vingt adversaires, deux règles, trois stratégies. Chaque essai commence à pleine vie.'],
    ['Fidélité 1:1 certifiée', counts['certified1to1'], 'Les contrôles mécaniques et techniques ne valent pas validation artistique.'],
], [38, 12, 100], 40, {2})
add_sheet(1, 'Défis', [
    ['Référence', 'Exercice', 'Objectif', 'Secondes par essai', 'Consigne', 'Conseil'],
    *[[c['source'], c['name'], f"{c['required']} sur {c['count']}", c['seconds'], c['brief'], c['tip']]
      for c in runtime['challenges']],
], [21, 26, 13, 16, 57, 55], 124, {3, 4})
add_sheet(2, 'Entraînement solo', [
    ['Exercice', 'Classique sur 100 duels', 'Répertoire sur 100 duels', 'Objectif et commandes de J1 au clavier'],
    *[[row['label'], row['classic'], row['repertoire'], row['hint']] for row in solo.values()],
], [28, 19, 19, 85], 53, {2, 3})
labels = {'hybrid': 'Hybride', 'tag': 'Relais', 'assist': 'Assistance'}
add_sheet(3, 'Entraînement équipe', [
    ['Format', 'Exercice', 'Coût', 'Délai en secondes', 'Consigne de J1'],
    *[[labels[mode], lesson['label'], team[lesson['id']+'Cost'], team[lesson['id']+'Cooldown']/runtime['hz'], lesson['hint']]
      for mode, lessons in formats.items() for lesson in lessons],
], [20, 20, 11, 16, 91], 70, {3, 4})
add_sheet(4, 'Défense des boss', [
    ['Stratégie simulée', 'Règles', 'Duels', 'Victoires du joueur', 'Duels avec répétition reconnue', 'Duels avec riposte'],
    *summary,
], [37, 23, 12, 21, 28, 28], 44, {3, 4, 5, 6})
book.active = 0
for i, sheet in enumerate(book):
    sheet.sheet_view.tabSelected = i == 0
    sheet.sheet_view.topLeftCell = 'A1'
output = OUT / 'production-catalog-delta.json'
path = OUT / 'Armax_Nacre_Lot26.xlsx'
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
