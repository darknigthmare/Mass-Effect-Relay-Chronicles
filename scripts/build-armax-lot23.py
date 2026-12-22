"""Rebuild the Nacre delta and its workbook without rewriting historical evidence."""
from pathlib import Path
import hashlib
import json
import subprocess

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs/armax/lot23'
BASE = ROOT / 'docs/armax/lot22/production-catalog.json'
ART = ROOT / 'public/assets/armax/lot22/originals/bosses/nacre_boss_03.png'
OUT.mkdir(exist_ok=True)
catalog = json.loads(BASE.read_text())
entries = {row['id']: row for row in catalog['entries']}
runtime = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
import { ARMAX_FIGHTERS } from './src/armax-data.js';
import { ARMAX_BOSSES, ARMAX_ENEMIES, ARMAX_EFFECTS, ARMAX_STAGE_ART } from './src/armax-expansion-data.js';
import { armaxRepertoire } from './src/armax-moves.js';
import { armaxDecisions } from './src/armax-decisions.js';
// Later lots add more effects to the shared runtime. Keep this snapshot at lot 23.
const effects = ARMAX_EFFECTS.filter(fx => ['kinetic', 'overload', 'biotic', 'guard', 'recharge',
  'frost', 'impact', 'trap', 'anchor'].includes(fx.kind));
const profiles=[...ARMAX_FIGHTERS,...ARMAX_BOSSES,...ARMAX_ENEMIES,...effects,...ARMAX_STAGE_ART];
console.log(JSON.stringify({
  wired:profiles.filter(p=>p.assetAvailable).map(p=>p.id),
  boss:ARMAX_BOSSES.find(p=>p.id==='nacre_boss_03'),
  fighters:ARMAX_FIGHTERS.map(p=>{
    const m=armaxRepertoire(p.id);
    return {id:p.id,choices:armaxDecisions(p.id),moves:[...m.normalMoves,m.command,m.throw,...m.specials,m.super]};
  })
}));
"""], cwd=ROOT))
wired = set(runtime['wired'])
assert len(entries) == 326 and len(wired) == 79 and wired <= entries.keys()
boss = runtime['boss']
assert ROOT / 'public' / boss['sprite'] == ART
assert not entries[boss['id']]['assetFiles'] and boss['assetAvailable']
changes = {}
moves, choices = [], []
for fighter in runtime['fighters']:
    fid = fighter['id']
    name = entries[fid]['name']
    assert len(fighter['moves']) == 16 and len(fighter['choices']) == 2
    changes[fid] = dict(prototypeImplementedInCode=True, repertoire=16, decisions=2,
                        source='src/armax-moves.js', status='Prototype', fullKitImplemented=False)
    for move in fighter['moves']:
        moves.append([name, move['input'], move['name'], move['damage'], move['startupFrames'],
                      move['activeFrames'], move['recoveryFrames'], move.get('meterCost',0), move['guard']])
    for option in fighter['choices']:
        choices.append([name, option['id'], option['label'], option['outcome']])
for key in sorted(wired):
    if not entries[key].get('prototypeImplementedInCode'):
        changes[key] = dict(prototypeImplementedInCode=True, status='Prototype', source='src/armax-view.js')
changes[boss['id']].update(
    assetFiles=[str(ART.relative_to(ROOT))], assetPresence='png_original_candidat',
    sha256=hashlib.sha256(ART.read_bytes()).hexdigest(), nativeSize=boss['nativeSize'],
    visualBounds=boss['visualBounds'], source='src/armax-triage.js', animationComplete=False,
    provenance='ImageGen, création originale en pied, PNG RGBA natif. Voir README.md.',
)
rows = []
for key, old in entries.items():
    change = changes.get(key, {})
    files = change.get('assetFiles', old['assetFiles'])
    if key.startswith('nacre_'):
        assert all((ROOT / path).is_file() for path in files) and files
        hook = 'Prototype' if key in wired else 'Non raccordé'
        assert (key in wired) == change.get('prototypeImplementedInCode', old['prototypeImplementedInCode'])
    else:
        hook = 'Hors lot'
        assert not change
    rows.append([key, old['name'], old['category'], 'Candidate' if files else 'Manquante',
                 hook, 'Non', ' · '.join(files)])
present = sum(row[3]=='Candidate' for row in rows)
assert present == 281 and len(moves) == 160 and len(choices) == 20
delta = {
    'schemaVersion': 1, 'revisionLot': 'lot23', 'updatedOn': '2026-12-14',
    'baseCommit': '1e06e94394e5ca1c191c68031638bf42d89746d6',
    'parentCatalog': str(BASE.relative_to(ROOT)), 'parentCatalogSha256': hashlib.sha256(BASE.read_bytes()).hexdigest(),
    'scope': 'Complément du lot 22 par identifiant. Les observations et preuves du lot précédent restent historiques.',
    'currentCounts': {'total':len(entries),'withImage':present,'withoutImage':len(entries)-present,
                      'originalWithImage':110,'originalEntriesWiredInPrototypeCode':len(wired),
                      'certified1to1':0,'repertoireMoves':len(moves),'localOutcomes':len(choices)},
    'globalFidelityCertified':False,'changes':changes,
}
(OUT/'production-catalog-delta.json').write_text(json.dumps(delta, ensure_ascii=False, indent=2)+'\n')

book = Workbook()
book.remove(book.active)
def sheet(title, headers, widths, data, height):
    ws = book.create_sheet(title)
    ws.append(headers)
    for row in data:
        ws.append(row)
    for i, width in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = width
    for i, row in enumerate(ws.rows, 1):
        ws.row_dimensions[i].height = 32 if i == 1 else height
        for cell in row:
            cell.font = Font(name='Calibri', size=11, color='FFFFFF' if i==1 else '133751', bold=i==1 or cell.column==1)
            color = '123248' if i==1 else 'FFE3B2' if cell.value=='Manquante' else 'E7F2F6' if i%2==0 else 'FFFFFF'
            cell.fill = PatternFill('solid', fgColor=color)
            cell.alignment = Alignment(vertical='center',wrap_text=True)
    ws.auto_filter.ref = ws.dimensions
    ws.freeze_panes = 'B2'
    ws.sheet_view.showGridLines = False
    ws.sheet_properties.pageSetUpPr.fitToPage=True
    ws.page_setup.orientation='landscape'
    ws.page_setup.fitToWidth=1
    ws.page_setup.fitToHeight=0
    ws.print_title_rows='1:1'

sheet('Lot 23', ['Nacre · 14 décembre 2026','Total','Périmètre du contrôle'],[39,13,92],[
    ['Fiches Armax',len(rows),'Lot 22 et complément lot 23. Les 216 fiches historiques gardent leurs réserves.'],
    ['Illustrations candidates',present,'Une base fixe pour chaque original de Nacre, dont Halek Orr.'],
    ['Visuels manquants',len(rows)-present,'Les 45 manquants historiques restent ouverts.'],
    ['Raccordements Nacre',len(wired),'10 combattants, 20 arènes, 20 ennemis, 20 boss et 9 effets.'],
    ['Coups du répertoire',len(moves),'Temps en pas de 1/60 s. Dégâts avant protection et enchaînement. Effets adaptés.'],
    ['Suites de route',len(choices),'Une seule décision par route terminée. Les conséquences sont narratives.'],
    ['Fidélité 1:1 certifiée',0,'Les poses fixes et les tests ne valident ni animation complète ni fidélité intégrale.'],
],38)
sheet('Catalogue',['ID','Sujet','Famille','Image','Jeu Nacre','Validé 1:1','Fichiers candidats'],[38,40,24,17,18,15,78],rows,60)
sheet('Répertoire',['Combattant','Entrée','Action','Dégâts','Début','Actif','Récupération','Coût','Garde'],[29,21,44,12,10,10,18,10,15],moves,34)
sheet('Décisions',['Combattant','Choix','Décision','Conséquence locale'],[27,10,42,86],choices,72)
path=OUT/'Armax_Nacre_Lot23.xlsx'
book.save(path)
check=load_workbook(path,read_only=True)
for ws, original in zip(check,book):
    expected=[[c.value or None if isinstance(c.value,str) else c.value for c in row] for row in original.rows]
    assert [list(row) for row in ws.values]==expected,ws.title
    print(ws.title,ws.max_row-1)
check.close()
