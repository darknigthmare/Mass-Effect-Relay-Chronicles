"""Rebuild the current production register after npm run build:universe and npm run progress."""
import argparse
import io
import json
import re
import subprocess
import textwrap
from collections import Counter
from datetime import datetime
from functools import lru_cache
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, NamedStyle, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.hyperlink import Hyperlink

ROOT = Path(__file__).resolve().parents[1]
LOT = 33
PREVIOUS_REGISTER = 31  # Lot 32 published the Armax catalogue, not a global workbook.
BASE = 'b91f4b0'
DATE = datetime(2026, 12, 15)
MONTHS = ('janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
          'septembre', 'octobre', 'novembre', 'décembre')
DIRECTORY = ROOT / f'docs/lot{LOT}'
OUT = DIRECTORY / 'Progression_Relay_Chronicles.xlsx'
ARCHIVE = ROOT / f'docs/lot{PREVIOUS_REGISTER}' / OUT.name
DLC = 'DLC/LesDettesDeNacre'
STATUSES = ['Défini', 'Prototype', 'Intégré', 'Validé']
PRIORITIES = ['P0', 'P1', 'P2']


def read(path):
    return json.loads((ROOT / path).read_text(encoding='utf-8'))


def unique(rows):
    result = {item['id']: item for item in rows}
    if len(result) != len(rows):
        raise ValueError('Identifiants en double')
    return result


# Use public game queries. Availability in one context is enough to count a
# simulation once. The same record can still occur in several annexes.
def game_data():
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', r"""
import { UNIVERSE_WORKS as works, UNIVERSE_RECORDS as records, UNIVERSE_SUMMARY } from './src/universe-data.js';
import { PRODUCTION_CATEGORIES as categories, productionBreakdown, productionTracks } from './src/production-progress.js';
import * as expansion from './src/expansion.js';
import * as chronicles from './src/chronicles.js';
import { UNIVERSE_ACTORS as actors, getUniversePowerUsage } from './src/universe-actors.js';
import { UNIVERSE_POWER_CATALOG_IDS as powerIds, UNIVERSE_POWER_MAPPINGS } from './src/universe-powers.js';
import { UNIVERSE_EQUIPMENT as equipment } from './src/universe-equipment.js';

const contexts = works.flatMap(w => w.periods.map(p => ({mediaId:w.id, periodId:p.id})));
const activities = [
  chronicles.listChronicleScenarios, chronicles.listChronicleReadings,
  chronicles.listComicBriefings, chronicles.listComicFields
].map(list => new Set(contexts.flatMap(c => list(c)).map(x => x.id)).size);
const simulations = [
  expansion.EXPANSION_ENTRIES, expansion.EXPANSION2_ENTRIES, expansion.EXPANSION3_ENTRIES
].flatMap((lot, index) => lot.map(x => {
  const edition = x.constraints?.editionProfile || 'standard';
  const available = contexts.filter(c => expansion.canRunExpansionEntry(
    x.id, c, {seed:17, difficulty:'normal', edition}
  ).ok).map(c => c.mediaId + ' / ' + c.periodId);
  return {id:x.id, lot:index + 1, mode:x.mode, edition, available,
          reason:x.blockedReason || x.constraints?.blockedReason};
}));
const mappings = Object.fromEntries(UNIVERSE_POWER_MAPPINGS.map(m => [m.catalogId, m.actionId]));
const usage = Object.fromEntries(getUniversePowerUsage().map(u => [u.catalogId, u]));
console.log(JSON.stringify({
  categories, summary:productionBreakdown(records, works), tracks:productionTracks(records),
  digests:UNIVERSE_SUMMARY.catalogDigests,
  records:records.map(x => [x.id, x.catalogWorkId, x.priority, x.status, x.category]),
  contexts:contexts.length, contextual:records.filter(x => x.availability.length).length,
  facts:records.filter(x => x.fact).length, activities, simulations, powerIds, mappings, usage,
  actors:Object.keys(actors).length, playable:Object.values(actors).filter(x => x.playable).length,
  equipment:Object.keys(equipment).length, supported:Object.values(equipment).filter(x => x.runtimeSupported).length
}));
"""], cwd=ROOT))


def catalogues(game):
    paths = ['docs/content-catalog.json']
    primary = read(paths[0])
    books = {'ME1': primary}
    for item in read('docs/universe/manifest.json')['workbooks']:
        paths.append(item['catalogPath'])
        book = read(item['catalogPath'])
        if item['id'] != book['id'] or book['id'] in books:
            raise ValueError(item['catalogPath'])
        books[book['id']] = book
    rows, sources = [], []
    for code, book in books.items():
        sources.extend(dict(x, code=code) for x in book['sources'])
        for row in book['entries']:
            refs = row['sourceIds'] if 'sourceIds' in row else [row['sourceId']]
            rows.append(dict(row, code=code, refs=refs))
    by_id, references = unique(rows), unique(sources)
    report = read(DIRECTORY / 'statistiques.json')
    digests = {path: sha256((ROOT / path).read_bytes()).hexdigest() for path in paths}
    if digests != game['digests']:
        raise ValueError('Registre périmé. Relancer npm run build:universe puis npm run progress.')
    if (report['schema'] != 1 or report['digests'] != digests or len(sources) != report['sources']
            or len({s['url'] for s in sources if s.get('url')}) != report['urls']
            or Counter(r['assetStatus'] for r in rows if r['code'] == 'ME1') != report['principalAssets']
            or any(report[key] != value for key, value in game['summary'].items())):
        raise ValueError('Statistiques périmées. Relancer npm run progress.')
    # Compare each raw record against the data used in the production screen.
    expected = sorted([r['id'], r['code'], r['priority'], r['status'], r['category']] for r in rows)
    if expected != sorted(game['records']):
        raise ValueError('Désaccord entre les catalogues et src/universe-data.js')
    for row in rows:
        for ref in row['refs']:
            if references[ref]['code'] != row['code']:
                raise ValueError(ref)
        for dep in row['dependencies']:
            if dep not in by_id:
                raise ValueError(dep)
    return rows, by_id, sources, primary['meta']


def changes(rows, categories):
    """Compare stable identifiers, irrespective of where the sheets were sorted."""
    archive = load_workbook(ARCHIVE, read_only=True, data_only=True)
    try:
        entries = archive['Fiches'].values
        if next(entries)[:7] != ('Identifiant', 'Catalogue', 'Priorité', 'Statut', 'Catégorie',
                                'Intitulé', 'Critère d’acceptation'):
            raise ValueError(f'En-tête inattendu dans {ARCHIVE.name}')
        previous = {}
        for key, code, priority, status, category, title, acceptance, *_ in entries:
            if key in previous or status not in STATUSES or priority not in PRIORITIES:
                raise ValueError(f'Fiche invalide dans le lot {PREVIOUS_REGISTER} · {key}')
            previous[key] = (code, priority, status, category, title, acceptance)
    finally:
        archive.close()
    current = {r['id']: (r['code'], r['priority'], r['status'], categories[r['category']],
                         r['name'], r['acceptance']) for r in rows}
    delta = []
    for key in sorted(previous.keys() | current.keys()):
        old, new = previous.get(key), current.get(key)
        if old and new and old[1:3] == new[1:3]:
            continue
        code, _, _, category, title, acceptance = new or old
        delta.append([key, code, old[1] if old else None, new[1] if new else None,
                      old[2] if old else 'Absente', new[2] if new else 'Absente', category, title, acceptance])
    return delta


def armax_entries():
    catalogue = read('docs/armax/lot32/production-catalog.json')
    entries = unique(catalogue['entries'])
    world = read(f'{DLC}/nacre-world.json')
    originals = read(f'{DLC}/nacre_roster_design.json')['fighters']
    for family in ['stages', 'enemies', 'bosses', 'props', 'projectilesVfx']:
        originals.extend(world[family])
    if unique(originals).keys() != {key for key in entries if key.startswith('nacre_')}:
        raise ValueError('Le périmètre de Nacre diffère de celui du registre Armax')
    items = list(entries.values())
    for row in items:
        for path in row['assetFiles']:
            if not (ROOT / path).is_file():
                raise FileNotFoundError(path)
    counts = dict(total=len(items), withImage=sum(bool(x['assetFiles']) for x in items),
                  certified1to1=sum(x['fidelity1to1Validated'] for x in items),
                  originalWithImage=sum(bool(entries[x['id']]['assetFiles']) for x in originals),
                  originalEntriesWiredInPrototypeCode=sum(
                      bool(entries[x['id']].get('prototypeImplementedInCode')) for x in originals))
    canonical = [row for row in items if not row['id'].startswith('nacre_')]
    counts.update(canonicalTotal=len(canonical), canonicalWithImage=sum(bool(r['assetFiles']) for r in canonical))
    expected = {**catalogue['inheritedRuntimeCounts'], **catalogue['currentCounts']}
    if any(expected[key] != n for key, n in counts.items()):
        raise ValueError('Registre Armax incohérent avec le lot 32')
    return items, counts, world


# Workbook layout. All row values are literals, including identifiers and
# acceptance criteria. Filters never change the global denominators.
INK, NAVY, TEAL, OCHRE = '163649', '113149', '006D6C', '864008'
PAPER, MIST, MINT, SAND = 'FFFFFF', 'EFF5F8', 'DCF3EA', 'FFEBC9'


def style(book, bg, fg=INK, bold=False, align='left', size=11, fmt='General'):
    # Resolve default arguments before caching. Two equivalent NamedStyle
    # instances can otherwise leave the second one unbound in openpyxl.
    return register_style(book, bg, fg, bold, align, size, fmt)


@lru_cache(None)
def register_style(book, bg, fg, bold, align, size, fmt):
    name = f'Lot{LOT}_{len(book.named_styles)}'
    book.add_named_style(NamedStyle(
        name=name, fill=PatternFill('solid', fgColor=bg),
        font=Font(name='Calibri', size=size, bold=bold, color=fg),
        alignment=Alignment(horizontal=align, vertical='center', wrap_text=True), number_format=fmt))
    return name


def page(book, name, widths, compact=False, tab=TEAL):
    ws = book.create_sheet(name)
    ws.sheet_view.showGridLines = False
    ws.sheet_view.zoomScale = 90
    ws.sheet_properties.tabColor = tab
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.orientation = 'landscape'
    ws.page_setup.paperSize = ws.PAPERSIZE_A3 if sum(widths) > 186 else ws.PAPERSIZE_A4
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = int(compact)
    ws.page_margins.left = ws.page_margins.right = 0.25
    ws.page_margins.top = ws.page_margins.bottom = 0.45
    ws.page_margins.header = ws.page_margins.footer = 0.20
    ws.oddFooter.left.text = f'Relay Chronicles   /   Lot {LOT}   /   {name}'
    ws.oddFooter.right.text = '&P / &N'
    for index, width in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(index)].width = width
    return ws


@lru_cache(8192)
def lines(value, width):
    return sum(max(1, len(textwrap.wrap(part, max(5, int(width * .90) - 1))))
               for part in value.splitlines())


def table(book, name, headers, widths, data, frozen=1, compact=False, tab=TEAL):
    if len(headers) != len(widths):
        raise ValueError(name)
    ws = page(book, name, widths, compact, tab)
    ws.freeze_panes = get_column_letter(frozen + 1) + '2'
    ws.print_title_rows = '1:1'
    ws.row_dimensions[1].height = 36
    for col, text in enumerate(headers, 1):
        ws.cell(1, col, text).style = style(book, NAVY, PAPER, True, 'center')
    for idx, values in enumerate(data, 2):
        height = 1
        for col, (text, width) in enumerate(zip(values, widths, strict=True), 1):
            bg, fg = (MIST if idx % 2 == 0 else PAPER), INK
            numeric = isinstance(text, (int, float))
            if text in ('P0', 'Manquante', 'À produire', 'Sans action'):
                bg, fg = SAND, OCHRE
            if text in ('Validé', 'Exercice', 'Proposé'):
                bg, fg = MINT, TEAL
            if headers[col - 1] == 'Ouvertes':
                bg, fg = (SAND, OCHRE) if text else (MINT, TEAL)
            cell = ws.cell(idx, col, None if text == '' else text)
            if cell.data_type == 'f':
                raise ValueError(f'Formule non prévue dans {name} {cell.coordinate}')
            cell.style = style(book, bg, fg, col == 1 or fg != INK, 'center' if numeric else 'left',
                               fmt='0.0" "%' if isinstance(text, float) else 'General')
            if isinstance(text, str):
                height = max(height, lines(text, width))
        ws.row_dimensions[idx].height = 16 * height + 7
    ws.auto_filter.ref = ws.dimensions
    return ws


def overview(book, rows, meta, delta):
    ws = page(book, 'Synthèse', [17, 17, 17, 17, 17, 17, 17, 17], True, NAVY)

    def band(row, text, appearance, start=1, end=8, height=24, link=None):
        ws.merge_cells(start_row=row, end_row=row, start_column=start, end_column=end)
        cell = ws.cell(row, start, text)
        if link:
            cell.hyperlink = Hyperlink(ref=cell.coordinate, location=f"'{link}'!A1", display=text)
        cell.style = appearance
        ws.row_dimensions[row].height = height

    def strip(row, texts, appearance):
        for col, text in enumerate(texts, 1):
            cell = ws.cell(row, col, text)
            cell.style = style(book, MINT, TEAL, True, 'center', 12, '0.0" "%') if isinstance(text, float) else appearance
        ws.row_dimensions[row].height = 24

    heading = style(book, NAVY, PAPER, True, 'center')
    band(1, '  RELAY CHRONICLES     /     SUIVI DE PRODUCTION', style(book, NAVY, PAPER, True, size=19), height=39)
    date = f'{DATE.day} {MONTHS[DATE.month - 1]} {DATE.year}'
    catalogues = len({row['code'] for row in rows})
    band(2, f'  Lot {LOT}     •     {date}     •     Départ {BASE}     •     {catalogues} catalogues     •     Toutes les priorités',
         style(book, TEAL, PAPER, True), height=27)
    band(3, '  Chaque fiche compte une fois. Le taux mesure la part au statut Validé, sans pondération du travail ou de la fidélité.',
         style(book, MIST), height=27)
    strip(4, ['Priorité', 'Fiches', *STATUSES, 'Ouvertes', 'Taux validé'], heading)
    for idx, key in enumerate([*PRIORITIES, 'Ensemble'], 5):
        bucket = [r for r in rows if r['priority'] == key] if key in PRIORITIES else rows
        counts = Counter(r['status'] for r in bucket)
        strip(idx, [key, len(bucket), *(counts[s] for s in STATUSES),
                    len(bucket) - counts['Validé'], counts['Validé'] / len(bucket) if bucket else '—'],
              style(book, TEAL, PAPER, True, 'center') if idx == 8 else style(book, MIST if idx % 2 else PAPER, align='center'))
    for idx, key in enumerate(STATUSES, 9):
        band(idx, key, style(book, MINT, TEAL, True, 'center'), 1, 2)
        band(idx, '  ' + meta['statusDefinitions'][key], style(book, MIST if idx % 2 else PAPER), 3)
    band(13, '  Ouvrir une feuille     /     Les tableaux se filtrent depuis leurs en-têtes.', style(book, NAVY, PAPER, True))
    for idx, pair in enumerate([
        ('Catalogues', 'Catégories'), ('Fiches', 'Ressources'), ('Sources', 'Chemins'),
        ('Annexes', 'Simulation'), ('Pouvoirs', 'Armax'), ('Combat 2D', 'Nacre')
    ], 14):
        for col, title in zip((1, 5), pair):
            band(idx, '  →   ' + title, style(book, MIST if idx % 2 else PAPER, TEAL, True), col, col + 3, 22, title)
    band(20, '  →   Évolutions', style(book, MINT, TEAL, True), 1, 2, 25, 'Évolutions')
    band(20, f'  Fiches ajoutées, retirées ou ayant changé de statut ou de priorité depuis le lot {PREVIOUS_REGISTER}   •   {len(delta)}',
         style(book, MINT, TEAL, True), 3, 8, 25)
    band(21, '  →   Domaines', style(book, MINT, TEAL, True), 1, 2, 25, 'Domaines')
    band(21, '  Classement par catalogue et catégorie. Chaque domaine cité compte au moins une validation.',
         style(book, MINT, TEAL, True), 3, 8, 25)
    band(22, '  Dans Fiches, filtrer P0 puis exclure Validé pour isoler les urgences. Une cellule vide indique un champ absent.',
         style(book, SAND, OCHRE), height=25)
    band(23, '  Les annexes ont leurs propres unités. La Simulation reprend des fiches existantes et Nacre fait partie d’Armax.',
         style(book, MIST), height=25)


def breakdown(book, name, labels, records, keys, compact=True):
    data = [[*keys(row), row['total'], *(row['statuses'][s] for s in STATUSES), row['open'],
             row['validated'] / row['total'] if row['total'] else '—',
             *(row['priorities'][p]['open'] for p in PRIORITIES)] for row in records]
    table(book, name, [*labels, 'Fiches', *STATUSES, 'Ouvertes', 'Taux validé',
                       'P0 ouvertes', 'P1 ouvertes', 'P2 ouvertes'],
          [16, 43, 11, 11, 14, 11, 11, 13, 13, 13, 13, 13], data, 2, compact, NAVY)


def registers(book, game, rows, sources, meta, delta):
    overview(book, rows, meta, delta)
    for name, label, key in [('Catalogues', 'Œuvre de rattachement', 'byCatalogue'),
                             ('Catégories', 'Catégorie', 'byCategory')]:
        breakdown(book, name, ['Code', label], game['summary'][key], lambda r: [r['id'], r['title']])
    ordered = sorted(rows, key=lambda r: (r['status'] == 'Validé', r['priority']))
    table(book, 'Fiches',
          ['Identifiant', 'Catalogue', 'Priorité', 'Statut', 'Catégorie', 'Intitulé', 'Critère d’acceptation',
           'État de la ressource', 'Chemin associé', 'Nature', 'Sources', 'Dépendances'],
          [26, 13, 10, 13, 19, 29, 63, 16, 26, 16, 25, 23],
          ([r['id'], r['code'], r['priority'], r['status'], game['categories'][r['category']],
            r['name'], r['acceptance'], r.get('assetStatus'), r.get('assetPath'),
            r.get('nature') or r['canonLevel'], '\n'.join(r['refs']), '\n'.join(r['dependencies'])] for r in ordered),
          2, tab=NAVY)
    primary = [r for r in rows if r['code'] == 'ME1']
    assets = []
    for key in meta['assetStatusValues']:
        subset = [r for r in primary if r['assetStatus'] == key]
        counts = Counter(r['status'] for r in subset)
        paths = [r['assetPath'] for r in subset if r.get('assetPath')]
        assets.append([key, len(subset), *(counts[s] for s in STATUSES), len(paths), len(set(paths))])
    table(book, 'Ressources',
          ['État ressource · catalogue ME1', 'Fiches', 'Fiche définie', 'Fiche prototype', 'Fiche intégrée',
           'Fiche validée', 'Chemin renseigné', 'Chemins distincts du groupe'],
          [29, 14, 17, 20, 17, 17, 20, 27], assets, compact=True)
    table(book, 'Sources', ['Référence', 'Catalogue', 'Titre', 'URL déclarée', 'Portée de la référence'],
          [35, 13, 39, 64, 80],
          ([s['id'], s['code'], s['title'], s.get('url'), s.get('scope')] for s in sources))
    links = []
    for row in ordered:
        paths = [('Chemin associé', [row['assetPath']] if row.get('assetPath') else []),
                 ('Implémentation', row.get('implementationPaths', [])),
                 ('Preuve citée', row.get('evidence', []))]
        for label, files in paths:
            for path in files:
                if not (ROOT / path).is_file():
                    raise FileNotFoundError(path)
                links.append([row['id'], row['code'], row['status'], label, path])
    table(book, 'Chemins', ['Identifiant', 'Catalogue', 'Statut', 'Rôle du fichier', 'Chemin dans le dépôt'],
          [42, 15, 16, 22, 79], links)


def annexes(book, game, by_id):
    armax, counts, world = armax_entries()
    nacre = read(f'{DLC}/nacre_fighter_asset_requirements.json')['assets']
    combat = read('docs/combat-2d/production.json')
    simulations = game['simulations']
    unique(simulations)
    usages = game['usage']
    mappings = game['mappings']
    if not usages.keys() <= mappings.keys() <= set(game['powerIds']):
        raise ValueError('Pouvoirs hors du catalogue')
    paths = [x['expectedPath'] for x in nacre if x.get('expectedPath')]
    for path in paths:
        if not (ROOT / 'public' / path).is_file():
            raise FileNotFoundError(path)
    summaries = [
        ['Chroniques', 'Périodes', game['contexts'], None, 'Couples œuvre et période proposés dans le registre.'],
        ['Chroniques', 'Fiches contextualisées', game['contextual'], len(by_id),
         'Au moins une disponibilité. Cette entrée peut être documentaire.'],
        ['Chroniques', 'Fiches factuelles', game['facts'], len(by_id), 'Repères Confirmé ou Établi dans le registre.'],
        *[['Chroniques', name, n, None, 'Identifiants distincts dans les périodes proposées.']
          for name, n in zip(['Scénarios', 'Lectures', 'Briefings BD', 'Missions BD'], game['activities'])],
        ['Chroniques', 'Acteurs jouables', game['playable'], game['actors'], 'Personnages avec indicateur playable.'],
        ['Chroniques', 'Équipements pris en charge', game['supported'], game['equipment'], 'Indicateur runtimeSupported.'],
        ['Pouvoirs', 'Correspondances', len(mappings), len(game['powerIds']), 'Une correspondance par fiche de pouvoir.'],
        ['Pouvoirs', 'Pouvoirs proposés', len(usages), len(game['powerIds']), 'Au moins un usage dans un profil.'],
        ['Pouvoirs', 'Actions distinctes proposées', len({u['actionId'] for u in usages.values()}), None,
         'Des pouvoirs de plusieurs œuvres peuvent partager une action.'],
    ]
    for i in (1, 2, 3, 0):
        lot = [x for x in simulations if not i or x['lot'] == i]
        summaries.append(['Simulation', f'Lot {i}' if i else 'Ensemble des trois lots',
                          sum(bool(x['available']) for x in lot), len(lot),
                          'Exercice partiel autorisé dans au moins un contexte avec l’édition indiquée.'])
    originals = sum(row['id'].startswith('nacre_') for row in armax)
    summaries.extend([
        ['Armax', 'Fiches illustrées', counts['withImage'], len(armax), 'Catalogue réconcilié du lot 32 avec les créations de Nacre.'],
        ['Armax', 'Archives de la saga illustrées', counts['canonicalWithImage'], counts['canonicalTotal'],
         'Images candidates. Les combattants jouables de Nacre ont un registre séparé.'],
        ['Armax', 'Fidélité 1:1 validée', counts['certified1to1'], len(armax), 'Indicateur de validation du registre Armax.'],
        ['Nacre', 'Raccordements au prototype', counts['originalEntriesWiredInPrototypeCode'], originals,
         'Sous-ensemble des fiches Armax. Les images restent des candidates.'],
        ['Nacre', 'Demandes avec chemin vérifié', len(paths), len(nacre),
         'Fichiers explicitement nommés par le cahier des charges des combattants.'],
        ['Nacre', 'Couches de décor prévues', sum(len(x['parallaxLayers']) for x in world['stages']), None,
         'Couches décrites dans les fiches des arènes.'],
        ['Combat 2D', 'Ressources en prototype', len(combat['assets']), None, 'Registre historique indépendant.'],
        ['Combat 2D', 'Demandes définies', len(combat['backlog']), None, 'Inventaire historique des travaux à mener.'],
    ])
    copper = 'AB621F'
    table(book, 'Annexes', ['Registre', 'Mesure', 'Nombre', 'Base', 'Périmètre de la mesure · ne pas additionner les lignes'],
          [20, 35, 14, 14, 82], summaries, compact=True, tab=copper)
    modes = dict(actor='Acteur', armor='Armure', weapon='Arme', fleet='Flotte', enemy='Ennemi')
    table(book, 'Simulation', ['Identifiant', 'Lot', 'Catalogue', 'Mode', 'Intitulé', 'Statut fiche', 'Accès',
                               'Édition testée', 'Contexte admissible ou raison de consultation seule'],
          [30, 9, 13, 14, 36, 16, 17, 15, 75],
          ([s['id'], s['lot'], by_id[s['id']]['code'], modes[s['mode']], by_id[s['id']]['name'],
            by_id[s['id']]['status'], 'Exercice' if s['available'] else 'Consultation', s['edition'],
            '\n'.join(s['available']) or s['reason']] for s in simulations), tab=copper)
    table(book, 'Pouvoirs', ['Identifiant', 'Catalogue', 'Intitulé', 'Statut fiche', 'Disponibilité', 'Action',
                             'Acteurs des profils', 'Scénarios des profils'], [30, 13, 35, 16, 20, 23, 33, 49],
          ([key, by_id[key]['code'], by_id[key]['name'], by_id[key]['status'],
            'Proposé' if key in usages else 'Associé seul' if key in mappings else 'Sans action', mappings.get(key),
            '\n'.join(usages.get(key, {}).get('actorIds', [])), '\n'.join(usages.get(key, {}).get('scenarioIds', []))]
           for key in game['powerIds']), tab=copper)
    table(book, 'Armax', ['Identifiant', 'Œuvre', 'Famille', 'Intitulé', 'Priorité', 'Statut Armax', 'Image',
                          'Prototype de Nacre', 'Validé 1:1', 'Fichiers candidats'],
          [37, 25, 24, 36, 12, 20, 16, 17, 14, 70],
          ([r['id'], r['work'], r['category'], r['name'], r['priority'], r['status'],
            'Candidate' if r['assetFiles'] else 'Manquante', 'Oui' if r.get('prototypeImplementedInCode') else None,
            'Oui' if r['fidelity1to1Validated'] else 'Non', '\n'.join(r['assetFiles'])] for r in armax), tab=copper)
    table(book, 'Combat 2D', ['Identifiant', 'Sujet', 'Type', 'État demandé', 'Priorité', 'Statut', 'Fichier', 'Note historique'],
          [34, 24, 19, 35, 12, 15, 51, 61],
          ([r['id'], r['subject'], r['kind'], r['state'], r['priority'], r['status'], r.get('file'), r['notes']]
           for r in combat['assets'] + combat['backlog']), tab=copper)
    table(book, 'Nacre', ['Demande combattant', 'Type', 'État initial', 'Chemin fourni par le cahier des charges · sous public/'],
          [48, 34, 17, 80], ([r['id'], r['kind'], r['status'], r.get('expectedPath')] for r in nacre), tab=copper)


def encode(book):
    # Normalise OOXML metadata to avoid locale, wall clock and filesystem noise.
    raw, packed = io.BytesIO(), io.BytesIO()
    book.properties.created = DATE
    book.properties.creator = 'Relay Chronicles'
    book.properties.title = f'Suivi de production · Lot {LOT}'
    book.save(raw)
    with ZipFile(raw) as src, ZipFile(packed, 'w') as dst:
        for name in sorted(src.namelist()):
            data = src.read(name)
            if name == 'docProps/core.xml':
                data = re.sub(rb'(<dcterms:modified[^>]*>)[^<]+', rb'\g<1>' + DATE.isoformat().encode() + b'Z', data)
            dst.writestr(ZipInfo(name, DATE.timetuple()[:6]), data, compress_type=ZIP_DEFLATED)
    return packed.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Compare without writing any files')
    args = parser.parse_args()
    if not (DIRECTORY / 'statistiques.json').is_file():
        raise SystemExit(f'Statistiques du lot {LOT} absentes. Lancer npm run build:universe puis npm run progress.')
    if args.check and not OUT.is_file():
        raise SystemExit(f'Classeur à générer avec python3 {Path(__file__).relative_to(ROOT)}')
    game = game_data()
    rows, by_id, sources, meta = catalogues(game)
    delta = changes(rows, game['categories'])
    book = Workbook()
    book.remove(book.active)
    registers(book, game, rows, sources, meta, delta)
    annexes(book, game, by_id)
    table(book, 'Évolutions',
          ['Identifiant', 'Catalogue', f'Priorité lot {PREVIOUS_REGISTER}', f'Priorité lot {LOT}',
           f'Statut lot {PREVIOUS_REGISTER}', f'Statut lot {LOT}', 'Catégorie', 'Intitulé', 'Critère d’acceptation'],
          [31, 14, 13, 13, 16, 16, 22, 32, 66], delta, 2, tab=NAVY)
    breakdown(book, 'Domaines', ['Catalogue', 'Catégorie avec au moins une validation'], game['tracks'],
              lambda r: [r['workId'], game['categories'][r['category']]], compact=False)
    payload = encode(book)
    if args.check:
        # Compression differences across platforms do not change the sheet contents.
        with ZipFile(io.BytesIO(payload)) as expected, ZipFile(OUT) as actual:
            if expected.namelist() != actual.namelist() or any(
                    expected.read(x) != actual.read(x) for x in expected.namelist()):
                raise SystemExit(f'Classeur à régénérer avec python3 {Path(__file__).relative_to(ROOT)}')
    # Verify the actual saved values, wrapping and style bindings. Cached
    # percentages can lose the least significant digit during XML encoding.
    def rounded(values):
        return tuple(round(v, 12) if isinstance(v, float) else v for v in values)

    check = load_workbook(io.BytesIO(payload), read_only=True)
    for ws in book:
        for index, (expected, cells) in enumerate(zip(ws.values, check[ws.title].rows, strict=True), 1):
            if rounded(expected) != rounded(cell.value for cell in cells):
                raise ValueError(f'Écart de relecture dans {ws.title} ligne {index}')
            for cell in cells:
                if cell.value is not None and (not cell.has_style or not cell.alignment.wrap_text):
                    raise ValueError(f'Style absent dans {ws.title} {cell.coordinate}')
        if ws.title != 'Synthèse':
            print(f'{ws.title} · {ws.max_row - 1}')
    check.close()
    if not args.check:
        OUT.parent.mkdir(exist_ok=True)
        OUT.write_bytes(payload)
    print('Classeur vérifié' if args.check else 'Classeur généré', OUT.relative_to(ROOT))


if __name__ == '__main__':
    main()
