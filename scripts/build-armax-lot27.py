"""Build the Nacre interface catalogue and the two local players' guide examples."""
import argparse
import hashlib
import json
import subprocess
from copy import copy
from pathlib import Path

from openpyxl import load_workbook
from openpyxl.styles import Alignment
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.pagebreak import Break

ROOT = Path(__file__).resolve().parents[1]
PARENT = ROOT / 'docs/armax/lot26/production-catalog-delta.json'
OUT = ROOT / 'docs/armax/lot27'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true', help='Compare the checked-in files without writing')
args = parser.parse_args()
parent = json.loads(PARENT.read_text(encoding='utf-8'))
book = load_workbook(PARENT.parent / 'Armax_Nacre_Lot26.xlsx')

# Read the same suggestions as the in-game guide. Take the translated keyboard
# and pad inputs from both seats so the spreadsheet has no separate key map.
runtime = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', r"""
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS as fighters } from './src/armax-data.js';
import { armaxArchive } from './src/armax-archive.js';
import { ARMAX_RULES as rules } from './src/armax-engine.js';
import { armaxGuideCombos, guideMarkup } from './src/armax-guide.js';
import { ARMAX_LOCAL_PADS } from './src/armax-local.js';
import { ARMAX_REPLAY_LIMIT as limit } from './src/armax-replay.js';
import { TEAM_RULES as team } from './src/armax-team.js';

const archive = armaxArchive().flatMap(group => group.items.map(x => [x.id, 'public/' + x.image]));
const combos = [];
for (const repertoire of [false, true]) for (const fighter of fighters) {
  const rows = armaxGuideCombos(fighter, repertoire);
  assert.deepEqual(rows, armaxGuideCombos(fighter, repertoire, 1));
  const seats = [0, 1].map(seat => {
    const html = guideMarkup(fighter, repertoire, './', seat, true);
    const matches = [...html.matchAll(/class="armax-combo">\s*<div><kbd>([^<]+)<\/kbd><small>Manette · ([^<]+)<\/small>/g)];
    assert.equal(matches.length, rows.length);
    return matches;
  });
  rows.forEach((row, i) => {
    const [, j1, pad] = seats[0][i], [, j2, other] = seats[1][i];
    assert.equal(pad, other);
    for (const keys of [j1, j2, pad]) {
      assert.equal(keys.split(' → ').length, row.sequence.length);
      assert.ok(!keys.includes('undefined'));
    }
    combos.push({ fighter: fighter.id, name: fighter.name, rules: repertoire ? 'repertoire' : 'classic',
                  ...row, j1, j2, pad });
  });
}
console.log(JSON.stringify({ archive, combos, team, rules, limit, allocation: ARMAX_LOCAL_PADS }));
"""], cwd=ROOT))

counts = parent['currentCounts'].copy()
catalogue = list(book['Catalogue'].values)[1:]
originals = {row[0]: row[6] for row in catalogue if row[0].startswith('nacre_')}
assert len(catalogue) == counts['total'] == counts['withImage'] + counts['withoutImage']
assert sum(bool(row[6]) for row in catalogue) == counts['withImage']
assert sum(row[5] == 'Oui' for row in catalogue) == counts['certified1to1'] == 0
assert dict(runtime['archive']) == originals and len(set(originals.values())) == counts['archiveItems']
assert all((ROOT / path).is_file() for path in originals.values())
assert runtime['team'] == parent['teamRules']
assert runtime['limit'] == parent['replay']['maxSteps'] and runtime['rules']['hz'] == parent['replay']['hz']
combos = runtime['combos']
rules = {'classic': 'Classique', 'repertoire': 'Répertoire'}
for key in rules:
    group = [row for row in combos if row['rules'] == key]
    assert {row['name'] for row in group} == {row[0] for row in list(book['Répertoire'].values)[1:]}
    counts[key + 'GuideCombos'] = len(group)
counts['guideCombos'] = len(combos)

features = {
    'hud': ['Affichage du duel', 'Portraits, vie, protection et manches en haut. En bas, la jauge indique le nombre de supers disponibles et la ressource du personnage.'],
    'framing': ['Cadrage', 'La caméra suit les combattants, les renforts et les zones annoncées. Le mode de réduction des mouvements privilégie une vue large. Les zones de contact restent inchangées.'],
    'combat-feedback': ['Signaux de combat', 'Chaque côté affiche les contacts confirmés. Le compteur indique les coups liés et les dégâts cumulés. La pause, les défis et les présentations suspendent ces signaux.'],
    'pause': ['Pause', 'Le menu indique les manches gagnées, les PV, la protection et la réserve. Il donne accès aux guides, à la sélection et à la sortie. En série, quitter coûte une tentative.'],
    'display': ['Plein écran', 'L’arène occupe la fenêtre. Le menu Pause permet de passer en plein écran si le navigateur le propose et de basculer les commandes tactiles.'],
    'touch': ['Écran tactile', 'Les boutons apparaissent automatiquement sur écran tactile. Utilisez la croix pour vous déplacer, sauter ou garder et les touches opposées pour attaquer.'],
    'guide': ['Guide des coups', 'Choisissez une catégorie et une technique pour lire les pas de préparation, d’activité et de récupération. Les commandes correspondent au joueur choisi.'],
    'gamepad': ['Manette en duel local', runtime['allocation']],
    'practice-ui': ['Laboratoire', 'Ouvrez les exercices, réglez les ressources ou analysez une frappe. L’objectif reste accessible dans l’arène. Le journal et les zones de contact facilitent la reprise.'],
    'replay-ui': ['Relecture', 'Le lecteur du dernier duel libre terminé se réduit à la demande. Les repères indiquent les manches. Le bilan compare l’état final enregistré à celui de la relecture.'],
}
sources = {key: 'src/armax-' + key + ('.css' if key == 'touch' else '.js') for key in features}
assert all((ROOT / name).is_file() for name in sources.values())

signals = {
    'combo': ['Coups', 'Au moins deux impacts liés sur la cible. Les dégâts incluent les points de protection retirés.'],
    'block': ['Garde', 'Le défenseur vient de bloquer une attaque. Le signal reste visible pendant le blocage.'],
    'absorb': ['Absorption', 'Une technique absorbe un impact et poursuit son mouvement.'],
    'parry': ['Parade', 'La parade de projectile a rencontré le tir.'],
    'counter': ['Contre', 'Une technique de contre a intercepté une frappe.'],
    'throw': ['Prise', 'La saisie aboutit. Le signal indique les dégâts réellement infligés.'],
    'escape': ['Prise contrée', 'Le défenseur se dégage dans la fenêtre de déprojection.'],
    'release': ['Déprojection', 'Les deux combattants se dégagent simultanément.'],
}
feedback = (ROOT / sources['combat-feedback']).read_text(encoding='utf-8')
for kind, (label, _) in signals.items():
    assert f"cue('{kind}', '{label}'" in feedback, kind

controls = [
    ['Duel', 'Pause et reprise', 'Échap', 'Start', 'Les actions proposées dépendent du mode.'],
    ['Guide', 'Catégorie', 'Gauche / droite', 'LB / RB', 'Équipe et Labo apparaissent selon le contexte.'],
    ['Guide', 'Détail d’un coup', 'Haut / bas puis Entrée', 'Haut / bas puis A', 'Dépliez la ligne pour consulter les trois phases.'],
    ['Guide', 'Retour', 'Échap', 'B', 'Le duel reste en pause si le guide a été ouvert depuis la pause.'],
    ['Laboratoire', 'Ouvrir le panneau', 'F2', 'View + LB', 'En entraînement, le bouton Labo ouvre aussi le panneau.'],
    ['Laboratoire', 'Au contact', 'Bouton Au contact', 'View + X', 'Replace les combattants à portée de prise.'],
    ['Laboratoire', 'Jauge max', 'Bouton Jauge max', 'View + Y', 'Prépare la super du personnage contrôlé.'],
    ['Laboratoire', 'Enregistrer', 'Bouton Enregistrer', 'View + A', 'En mode libre, dirigez la cible pendant cinq secondes au maximum.'],
    ['Laboratoire', 'Boucle', 'Bouton Boucle', 'View + B', 'Répète les commandes de la cible et vous rend votre personnage.'],
    ['Laboratoire', 'Arrêter', 'Bouton Arrêter', 'View + RB', 'Rétablit le comportement choisi pour la cible.'],
    ['Relecture', 'Lecture et pause', 'Bouton du lecteur', 'Start', 'Seuls les duels locaux ou libres contre l’IA sont enregistrés.'],
    ['Relecture', 'Changer de manche', 'Boutons du lecteur', 'LB / RB', 'Revient à la manche précédente ou passe à la suivante.'],
    ['Relecture', 'Avancer d’un pas', 'Bouton du lecteur', 'X', 'Avance d’un pas et suspend la lecture.'],
    ['Relecture', 'Réduire ou déployer', 'H', 'Sélection puis A', 'La barre réduite laisse davantage de place à l’arène.'],
]
delta = {
    'schemaVersion': 1, 'revisionLot': 'lot27', 'updatedOn': '2026-12-14',
    'baseCommit': '545e2640cc6dea3dcb2d9a55baf576a386e9ac6d',
    'parentCatalog': str(PARENT.relative_to(ROOT)), 'parentCatalogSha256': hashlib.sha256(PARENT.read_bytes()).hexdigest(),
    'scope': 'Interface et guides de Nacre. Les fiches, les illustrations et leurs statuts artistiques sont conservés.',
    'globalFidelityCertified': False, 'currentCounts': counts, 'features': sources,
    'interface': {key: dict(title=title, description=text) for key, (title, text) in features.items()},
    'signals': {key: dict(label=label, description=text) for key, (label, text) in signals.items()},
    'controls': [dict(screen=s, action=a, keyboardOrButton=k, gamepad=g, note=n) for s, a, k, g, n in controls],
    'replay': parent['replay'],
    'comboConditions': 'Les deux joueurs ont le même profil. Restez au contact de la cible immobile sans garde et enchaînez à chaque impact. Les dégâts incluent la protection.',
    'combos': combos,
}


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


add_sheet(0, 'Lot 27', [
    ['Nacre · 14 décembre 2026', 'Total', 'Lecture du classeur'],
    ['Fiches Armax', counts['total'], 'Les feuilles du lot 26 et des lots précédents conservent leur contenu.'],
    ['Images candidates', counts['withImage'], 'Les portraits utilisent les illustrations existantes recadrées dans l’interface.'],
    ['Illustrations manquantes', counts['withoutImage'], 'Elles concernent le catalogue historique.'],
    ['Fidélité 1:1 certifiée', counts['certified1to1'], 'Le statut des visuels reste inchangé. Les commandes et les exemples décrivent le prototype.'],
    ['Pas par seconde', runtime['rules']['hz'], 'Le guide détaille le temps de préparation, d’activité et de récupération dans cette unité.'],
    ['Coût de la super', runtime['rules']['superCost'], 'Points de jauge pour une super individuelle. Le chiffre en bas de l’écran indique combien de supers la jauge permet de lancer.'],
    ['Coût de la super duo', runtime['team']['duoCost'], 'Points de coordination en Relais et Hybride. Le partenaire doit être disponible.'],
    ['Enchaînements Classique', counts['classicGuideCombos'], delta['comboConditions']],
    ['Enchaînements Répertoire', counts['repertoireGuideCombos'], 'La feuille Enchaînements précise les touches de chaque joueur, les boutons de la manette et la jauge requise avec les ressources de début de manche.'],
    ['Minutes de relecture', runtime['limit'] // (60 * runtime['rules']['hz']), 'Durée maximale en mémoire pour la session. La fermeture d’Armax efface la relecture.'],
], [37, 12, 101], 47, {2})
add_sheet(1, 'Interface', [
    ['Élément', 'Fonctionnement dans le prototype', 'Source du jeu'],
    *[[title, description, sources[key]] for key, (title, description) in features.items()],
], [29, 88, 39], 51)
add_sheet(2, 'Signaux', [
    ['Signal visible', 'Signification au moment du contact', 'Identifiant'],
    *[[label, text, kind] for kind, (label, text) in signals.items()],
], [25, 89, 18], 49)
add_sheet(3, 'Commandes', [
    ['Écran', 'Action', 'Clavier ou bouton', 'Manette', 'Usage'],
    *controls,
], [19, 29, 29, 24, 60], 38)
add_sheet(4, 'Enchaînements', [
    ['Combattant', 'Règles', 'Clavier J1', 'Clavier J2', 'Manette', 'Jauge requise', 'Dégâts cumulés'],
    *[[c['name'], rules[c['rules']], c['j1'], c['j2'], c['pad'], c['cost'], c['damage']] for c in combos],
], [27, 17, 27, 27, 36, 13, 13], 35, {6, 7})
# Keep each fighter's examples together, five profiles per printed page.
groups = [(c['rules'], c['fighter']) for c in combos]
ends = [i + 2 for i in range(len(groups) - 1) if groups[i] != groups[i + 1]]
for end in ends[4::5]:
    book['Enchaînements'].row_breaks.append(Break(id=end))

book.active = 0
for i, sheet in enumerate(book):
    sheet.sheet_view.tabSelected = i == 0
    sheet.sheet_view.topLeftCell = 'A1'
output = OUT / 'production-catalog-delta.json'
path = OUT / 'Armax_Nacre_Lot27.xlsx'
if not args.check:
    OUT.mkdir(exist_ok=True)
    output.write_text(json.dumps(delta, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    book.save(path)
assert json.loads(output.read_text(encoding='utf-8')) == delta, output
check = load_workbook(path)
assert book.sheetnames == check.sheetnames and check.active.title == 'Lot 27'
for sheet in book:
    actual = check[sheet.title]
    assert list(actual.values) == list(sheet.values), sheet.title
    assert actual.freeze_panes == sheet.freeze_panes and actual.auto_filter.ref == sheet.auto_filter.ref
    print(sheet.title, sheet.max_row - 1)
check.close()
