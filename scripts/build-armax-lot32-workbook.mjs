#!/usr/bin/env node
// Run an exact copy of this builder in a conversation-specific temporary
// directory linked to CODEX_PRIMARY_RUNTIME_NODE_MODULES, using the primary
// Node runtime. Historical workbooks and catalogue inputs remain read-only.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { FileBlob, SpreadsheetFile, Workbook } from '@oai/artifact-tool';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf('--' + name);
  return index < 0 ? fallback : args[index + 1];
};
const usage = 'Usage: primary-node build-armax-lot32-workbook.mjs --repo PATH --output-dir PATH [--base XLSX] [--inspect-base] [--scratch-dir PATH] [--skill-tools PATH] [--github-ref BRANCH]';
assert.ok(option('repo') && option('output-dir'), usage);
const repo = path.resolve(option('repo'));
const outputDir = path.resolve(option('output-dir'));
const basePath = path.resolve(option('base', path.join(repo, 'docs/armax/lot27/Armax_Nacre_Lot27.xlsx')));
const python = process.env.CODEX_PRIMARY_RUNTIME_PYTHON;
assert.ok(python, 'CODEX_PRIMARY_RUNTIME_PYTHON is required.');
await fs.mkdir(outputDir, { recursive: true });

// Zip/XML parsing is read-only verification, independent of Artifact Tool.
const auditSource = String.raw`
import sys, json, zipfile, hashlib, posixpath
import xml.etree.ElementTree as ET
N={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main','r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
R='{http://schemas.openxmlformats.org/package/2006/relationships}'
with zipfile.ZipFile(sys.argv[1]) as z:
    shared=[]
    if 'xl/sharedStrings.xml' in z.namelist():
        shared=[''.join(t.itertext()) for t in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si',N)]
    book=ET.fromstring(z.read('xl/workbook.xml'))
    rels={r.attrib['Id']:r.attrib['Target'] for r in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
    styles=ET.fromstring(z.read('xl/styles.xml'))
    fonts=[ET.tostring(f,encoding='unicode') for f in styles.find('m:fonts',N)]
    def tree(el):
        if el is None: return None
        return [el.tag.split('}')[-1],dict(sorted(el.attrib.items())),[tree(c) for c in el]]
    components={k:list(styles.find('m:'+k,N)) for k in ['fonts','fills','borders','cellXfs']}
    formats={int(f.attrib['numFmtId']):f.attrib['formatCode'] for f in styles.findall('m:numFmts/m:numFmt',N)}
    def style(index):
        xf=components['cellXfs'][index]
        return {'font':tree(components['fonts'][int(xf.attrib.get('fontId','0'))]),'fill':tree(components['fills'][int(xf.attrib.get('fillId','0'))]),'border':tree(components['borders'][int(xf.attrib.get('borderId','0'))]),'alignment':tree(xf.find('m:alignment',N)),'numberFormat':formats.get(int(xf.attrib.get('numFmtId','0')),xf.attrib.get('numFmtId','0'))}
    sheets=[]
    for sh in book.find('m:sheets',N):
        target=rels[sh.attrib['{'+N['r']+'}id']]
        target=target.lstrip('/') if target.startswith('/') else posixpath.normpath('xl/'+target)
        root=ET.fromstring(z.read(target))
        cells={}
        cellStyles={}
        for c in root.findall('.//m:sheetData/m:row/m:c',N):
            kind=c.attrib.get('t','n')
            v=c.find('m:v',N)
            f=c.find('m:f',N)
            if kind=='inlineStr': value=''.join(c.find('m:is',N).itertext())
            elif kind=='s': value=shared[int(v.text)] if v is not None and v.text is not None else ''
            else: value=v.text if v is not None else None
            if f is not None: cells[c.attrib['r']]={'formula':f.text}
            elif value is not None: cells[c.attrib['r']]={'value':value,'kind':'str' if kind in ('s','inlineStr','str') else kind}
            cellStyles[c.attrib['r']]=style(int(c.attrib.get('s','0')))
        features={k:[ET.tostring(el,encoding='unicode') for el in root.findall('m:'+k,N)] for k in ['mergeCells','autoFilter','conditionalFormatting','dataValidations','hyperlinks','drawing','legacyDrawing','tableParts','sheetProtection']}
        relfile=posixpath.dirname(target)+'/_rels/'+posixpath.basename(target)+'.rels'
        sheetrels={r.attrib['Id']:r.attrib['Target'] for r in ET.fromstring(z.read(relfile))} if relfile in z.namelist() else {}
        nativeLinks={h.attrib['ref']:sheetrels.get(h.attrib.get('{'+N['r']+'}id')) for h in root.findall('m:hyperlinks/m:hyperlink',N)}
        dimensions={'rows':{r.attrib['r']:{k:v for k,v in r.attrib.items() if k not in ['r','spans']} for r in root.findall('m:sheetData/m:row',N)},'columns':[dict(c.attrib) for c in root.findall('m:cols/m:col',N)],'panes':[tree(p) for p in root.findall('m:sheetViews/m:sheetView/m:pane',N)],'gridlines':[v.attrib.get('showGridLines','1') for v in root.findall('m:sheetViews/m:sheetView',N)]}
        sheets.append({'name':sh.attrib['name'],'part':target,'cells':cells,'cellCount':len(cells),'cellStyles':cellStyles,'dimensions':dimensions,'features':features,'nativeLinks':nativeLinks,'xmlSha256':hashlib.sha256(z.read(target)).hexdigest()})
    print(json.dumps({'sheetNames':[s['name'] for s in sheets],'sheets':sheets,'fonts':fonts,'sha256':hashlib.sha256(open(sys.argv[1],'rb').read()).hexdigest()},ensure_ascii=False))
`;
const xlsxAudit = file => JSON.parse(execFileSync(python, ['-c', auditSource, file], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }));

if (args.includes('--inspect-base')) {
  const original = xlsxAudit(basePath);
  assert.equal(original.sheetNames.length, 19, 'The lot27 workbook must retain its 19 historical tabs.');
  const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load(basePath));
  const overview = await workbook.inspect({ kind: 'workbook,sheet', maxChars: 6000, tableMaxRows: 3, tableMaxCols: 3 });
  await fs.writeFile(path.join(outputDir, 'lot27-import-inspection.ndjson'), overview.ndjson);
  const preview = await workbook.render({ sheetName: 'Lot 27', range: 'A1:C11', scale: 1.5, format: 'png' });
  await fs.writeFile(path.join(outputDir, 'lot27-reference.png'), new Uint8Array(await preview.arrayBuffer()));
  const roundtripPath = path.resolve(option('scratch-dir', process.cwd()), 'lot27-roundtrip-inspection.xlsx');
  await (await SpreadsheetFile.exportXlsx(workbook)).save(roundtripPath);
  const roundtrip = xlsxAudit(roundtripPath);
  const differences = [];
  if (JSON.stringify(original.sheetNames) !== JSON.stringify(roundtrip.sheetNames)) differences.push('Worksheet names/order differ.');
  for (const before of original.sheets) {
    const after = roundtrip.sheets.find(sheet => sheet.name === before.name);
    if (!after) { differences.push(before.name + ': missing worksheet'); continue; }
    for (const address of new Set([...Object.keys(before.cells), ...Object.keys(after.cells)])) {
      if (JSON.stringify(before.cells[address]) !== JSON.stringify(after.cells[address])) differences.push(before.name + '!' + address + ': cell content differs');
    }
    for (const key of Object.keys(before.features)) {
      if (JSON.stringify(before.features[key]) !== JSON.stringify(after.features[key])) differences.push(before.name + ': ' + key + ' differs');
    }
    for (const address of Object.keys(before.cellStyles)) {
      if (JSON.stringify(before.cellStyles[address]) !== JSON.stringify(after.cellStyles[address])) differences.push(before.name + '!' + address + ': cell style differs');
    }
    if (JSON.stringify(before.dimensions) !== JSON.stringify(after.dimensions)) differences.push(before.name + ': dimensions or panes differ');
  }
  const report = {
    source: 'docs/armax/lot27/Armax_Nacre_Lot27.xlsx',
    sourceSha256: original.sha256,
    originalSheets: original.sheetNames,
    importedSheets: roundtrip.sheetNames,
    originalFonts: original.fonts,
    differenceCount: differences.length,
    differences: differences.slice(0, 40),
    canPreserveHistoricalSheets: differences.length === 0,
  };
  await fs.writeFile(path.join(outputDir, 'lot27-import-preservation.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ originalSheets: original.sheetNames.length, exportedSheets: roundtrip.sheetNames.length, differences: differences.length, firstDifferences: differences.slice(0, 12) }));
} else {
  const cataloguePath = path.join(repo, 'docs/armax/lot32/production-catalog.json');
  const manifestPath = path.join(repo, 'docs/armax/lot32/asset-manifest.json');
  const remainingPath = path.join(repo, 'docs/armax/lot32/remaining-assets.json');
  const sourceBytes = await Promise.all([cataloguePath, manifestPath, remainingPath, basePath].map(file => fs.readFile(file)));
  const [catalogue, manifest, remaining] = sourceBytes.slice(0, 3).map(bytes => JSON.parse(bytes.toString('utf8')));
  const sourceHashes = Object.fromEntries(['catalogue', 'manifest', 'remaining', 'historicalWorkbook'].map((name, i) => [name, createHash('sha256').update(sourceBytes[i]).digest('hex')]));
  assert.equal(catalogue.entries.length, 326);
  assert.equal(new Set(catalogue.entries.map(entry => entry.id)).size, 326);
  const before = xlsxAudit(basePath);
  assert.equal(before.sheetNames.length, 19);
  const previous = JSON.parse(await fs.readFile(path.join(repo, 'docs/armax/lot22/production-catalog.json'), 'utf8'));
  assert.deepEqual(catalogue.entries.map(entry => entry.id).sort(), previous.entries.map(entry => entry.id).sort());
  const entryById = new Map(catalogue.entries.map(entry => [entry.id, entry]));
  const attemptById = new Map(manifest.entries.map(entry => [entry.id, entry]));
  const newImages = manifest.entries.filter(entry => entry.assetPath);
  assert.equal(newImages.length, catalogue.currentCounts.newPngFiles);
  for (const image of newImages) {
    const bytes = await fs.readFile(path.join(repo, image.assetPath));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), image.sha256, image.id);
  }
  const missing = [...remaining.entries].sort((a, b) => a.priority.localeCompare(b.priority) || a.name.localeCompare(b.name, 'fr'));
  assert.deepEqual(missing.map(entry => entry.id).sort(), catalogue.entries.filter(entry => !entry.assetFiles?.length).map(entry => entry.id).sort());

  const workbook = Workbook.create();
  const sheets = Object.fromEntries(['Lot 32', 'Nouveaux visuels', 'Manquants', 'Catalogue lot32'].map(name => [name, workbook.worksheets.add(name)]));
  const FONT = 'Calibri'; // Matches the supplied lot27 workbook.
  const colors = { ink: '#133751', navy: '#123248', band: '#E5F0F5', line: '#A7BBC9', amber: '#FFF0D6', red: '#9B3434' };
  const links = [];
  const titles = [];
  const col = index => { let value = ''; for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) value = String.fromCharCode(65 + (n - 1) % 26) + value; return value; };
  const scalar = value => value == null ? '' : String(value).replace(/\r/g, '');
  const literal = value => /^[=+@]/.test(scalar(value)) ? "'" + scalar(value) : scalar(value);
  const sourceUrls = entry => [...new Set([...(entry.sourceUrls || []), ...(entry.latestReferenceReview?.sourceUrls || [])])].filter(url => /^https?:\/\//.test(url));
  const githubRef = option('github-ref', 'feat/armax-nacre-repertoire');
  const github = file => 'https://github.com/darknigthmare/Mass-Effect-Relay-Chronicles/blob/' + githubRef + '/' + file.split('/').map(encodeURIComponent).join('/');
  const historicalUrl = 'https://github.com/darknigthmare/Mass-Effect-Relay-Chronicles/blob/' + catalogue.baseCommit + '/docs/armax/lot27/Armax_Nacre_Lot27.xlsx';
  const sourceLabel = (url, index) => {
    const parsed = new URL(url);
    return 'Source ' + (index + 1) + ' : ' + parsed.hostname.replace(/^www\./, '');
  };
  function link(sheet, cell, url, label) {
    sheet.getRange(cell).values = [[literal(label)]];
    sheet.getRange(cell).format.font = { color: '#235B80', underline: 'single' };
    links.push({ sheet: sheet.name, cell, url });
  }
  function startSheet(sheet, title, widths, lastRow) {
    const lastCol = col(widths.length);
    const range = sheet.getRange('A1:' + lastCol + lastRow);
    range.format = { font: { name: FONT, size: 11, color: colors.ink }, verticalAlignment: 'center', wrapText: true, rowHeight: 16 };
    sheet.showGridLines = false;
    widths.forEach((width, index) => { sheet.getRange(col(index + 1) + '1:' + col(index + 1) + lastRow).format.columnWidth = width; });
    sheet.getRange('A1:A' + lastRow).format.columnWidth = 2.7109375;
    sheet.getRange('B2').values = [[title]];
    sheet.getRange('B2').format.font = { size: 14, bold: true };
    sheet.getRange('B2:' + lastCol + '2').format.borders = { bottom: { style: 'thin', color: colors.line } };
    sheet.getRange('B2:' + lastCol + '2').format.wrapText = false;
    sheet.getRange('B2:' + lastCol + '2').format.rowHeight = 24;
    sheet.getRange('B3').values = [[sheet.name]];
    sheet.getRange('B3').format.font = { italic: true, color: '#476779' };
    sheet.getRange('A4:' + lastCol + '4').format.rowHeight = 16;
    titles.push(sheet.name + '!B2:' + lastCol + '2');
  }
  function table(sheet, headers, rows, widths, name) {
    const last = rows.length + 5;
    startSheet(sheet, { 'Nouveaux visuels': 'Illustrations candidates du lot 32', 'Manquants': 'Illustrations encore manquantes', 'Catalogue lot32': 'Catalogue Armax actualisé' }[sheet.name], widths, last + 4);
    const end = col(headers.length);
    sheet.getRange('B5:' + end + last).values = [headers, ...rows];
    const native = sheet.tables.add('B5:' + end + last, true, name);
    native.style = 'TableStyleMedium2';
    native.showBandedRows = true;
    native.showFilterButton = true;
    sheet.getRange('B5:' + end + '5').format = { fill: colors.navy, font: { name: FONT, size: 11, color: '#FFFFFF', bold: true }, horizontalAlignment: 'center', verticalAlignment: 'center', wrapText: true, rowHeight: 32 };
    sheet.getRange('B6:' + end + last).format.horizontalAlignment = 'left';
    sheet.getRange('B6:' + end + last).format.autofitRows();
    sheet.freezePanes.freezeRows(5);
    sheet.freezePanes.freezeColumns(3);
    return { last, end };
  }
  function addSources(sheet, row, startCol, urls) {
    urls.forEach((url, index) => link(sheet, col(startCol + index) + row, url, sourceLabel(url, index)));
  }

  const records = catalogue.entries.map(entry => ({
    id: entry.id, name: entry.name, collection: entry.id.startsWith('nacre_') ? 'Nacre' : 'Canoniques',
    category: entry.category, work: entry.work, variant: [entry.variant, entry.dlc].filter(Boolean).join('\n'),
    present: entry.assetFiles?.length ? 1 : 0, certified: entry.fidelity1to1Validated === true ? 1 : 0,
    priority: entry.priority, status: entry.status, imageLot: entry.imageLot || '',
    review: entry.archiveNote || entry.referenceGap || entry.productionNote || '',
    files: entry.assetFiles || [], sources: sourceUrls(entry),
  }));
  const sourceCount = Math.max(...records.map(entry => entry.sources.length));
  const catalogueHeaders = ['ID', 'Nom', 'Collection', 'Catégorie', 'Opus', 'Variante', 'Image disponible', '1:1 certifié', 'Priorité', 'Statut', 'Lot du visuel', 'Réserves', 'Fichiers', 'Dossier source', ...Array.from({ length: sourceCount }, (_, i) => 'Source ' + (i + 1))];
  const catalogueRows = records.map(entry => [entry.id, entry.name, entry.collection, entry.category, entry.work, entry.variant, entry.present, entry.certified, entry.priority, entry.status, entry.imageLot, entry.review, entry.files.map(file => path.basename(file)).join('\n'), '', ...Array.from({ length: sourceCount }, () => '')].map(value => typeof value === 'number' ? value : literal(value)));
  const catalogueTable = table(sheets['Catalogue lot32'], catalogueHeaders, catalogueRows, [36, 27, 16, 22, 21, 43, 12, 12, 10, 14, 14, 88, 42, 24, ...Array(sourceCount).fill(28)], 'ArmaxCatalogue32');
  sheets['Catalogue lot32'].getRange('H6:I' + catalogueTable.last).format = { horizontalAlignment: 'right', numberFormat: '0' };
  sheets['Catalogue lot32'].getRange('J6:J' + catalogueTable.last).format.horizontalAlignment = 'center';
  sheets['Catalogue lot32'].getRange('H6:I' + catalogueTable.last).dataValidation = { rule: { type: 'whole', operator: 'between', formula1: 0, formula2: 1 } };
  sheets['Catalogue lot32'].getRange('H6:H' + catalogueTable.last).conditionalFormats.add('cellIs', { operator: 'equal', formula: 0, format: { fill: colors.amber } });
  records.forEach((entry, index) => {
    const row = index + 6;
    if (entry.files.length) link(sheets['Catalogue lot32'], 'N' + row, github(entry.files[0]), entry.files.map(file => path.basename(file)).join('\n'));
    link(sheets['Catalogue lot32'], 'O' + row, github('docs/armax/lot32/production-catalog.json'), 'Catalogue du lot 32');
    addSources(sheets['Catalogue lot32'], row, 15, entry.sources);
  });

  const newSourceCount = Math.max(...newImages.map(entry => sourceUrls(entry).length));
  const newRows = newImages.map(image => {
    const entry = entryById.get(image.id);
    return [entry.id, entry.name, entry.work, entry.variant, image.dimensions.join(' × ') + ' px', 'Image candidate', (image.review?.reservations || []).join('\n'), path.basename(image.assetPath), image.sha256, ...Array(newSourceCount).fill('')].map(literal);
  });
  const newTable = table(sheets['Nouveaux visuels'], ['ID', 'Nom', 'Opus', 'Variante', 'Dimensions', 'État', 'Réserves de fidélité', 'PNG', 'SHA-256', ...Array.from({ length: newSourceCount }, (_, i) => 'Source ' + (i + 1))], newRows, [36, 25, 12, 43, 20, 20, 93, 44, 44, ...Array(newSourceCount).fill(28)], 'ArmaxNewArt32');
  newImages.forEach((entry, index) => {
    link(sheets['Nouveaux visuels'], 'I' + (index + 6), github(entry.assetPath), path.basename(entry.assetPath));
    addSources(sheets['Nouveaux visuels'], index + 6, 10, sourceUrls(entry));
  });

  const missingSourceCount = Math.max(...missing.map(entry => entry.sourceUrls.length));
  const missingRows = missing.map(entry => {
    const current = entryById.get(entry.id);
    const attempt = attemptById.get(entry.id);
    return [entry.id, entry.name, entry.work, entry.variant, entry.priority, entry.historicalAutomaticRetryExcluded ? 1 : 0, attempt?.result === 'generation-rejected-no-file' ? 1 : 0, current.archiveNote || entry.reason, ...Array(missingSourceCount).fill('')].map(value => typeof value === 'number' ? value : literal(value));
  });
  const missingTable = table(sheets.Manquants, ['ID', 'Nom', 'Opus', 'Variante', 'Priorité', 'Exclusion historique', 'Refus sans fichier', 'Motif à résoudre', ...Array.from({ length: missingSourceCount }, (_, i) => 'Source ' + (i + 1))], missingRows, [36, 27, 13, 47, 11, 18, 19, 100, ...Array(missingSourceCount).fill(28)], 'ArmaxMissing32');
  sheets.Manquants.getRange('G6:H' + missingTable.last).format = { horizontalAlignment: 'right', numberFormat: '0' };
  missing.forEach((entry, index) => addSources(sheets.Manquants, index + 6, 9, entry.sourceUrls));

  const summary = sheets['Lot 32'];
  startSheet(summary, 'Armax : archives canoniques, lot 32', [36, 12, 16, 16, 16, 3, 60], 27);
  summary.tabColor = colors.navy;
  summary.getRange('B5').values = [['Situation au']];
  summary.getRange('C5').values = [[new Date(catalogue.updatedOn + 'T12:00:00Z')]];
  summary.getRange('C5:E5').format.wrapText = false;
  summary.getRange('C5').format.numberFormat = 'dd/mm/yyyy';
  summary.getRange('B7:F10').values = [['Collection', 'Fiches', 'Avec image', 'Sans image', '1:1 certifié'], ['Canoniques', null, null, null, null], ['Nacre', null, null, null, null], ['Total', null, null, null, null]];
  summary.getRange('B7:F7').format = { fill: colors.navy, font: { name: FONT, size: 11, color: '#FFFFFF', bold: true }, horizontalAlignment: 'center', rowHeight: 20 };
  const last = catalogueTable.last;
  for (const row of [8, 9]) summary.getRange('C' + row + ':F' + row).formulas = [[
    `=COUNTIFS('Catalogue lot32'!$D$6:$D$${last},B${row},'Catalogue lot32'!$B$6:$B$${last},"<>")`,
    `=COUNTIFS('Catalogue lot32'!$D$6:$D$${last},B${row},'Catalogue lot32'!$H$6:$H$${last},1,'Catalogue lot32'!$B$6:$B$${last},"<>")`,
    `=C${row}-D${row}`,
    `=SUMIFS('Catalogue lot32'!$I$6:$I$${last},'Catalogue lot32'!$D$6:$D$${last},B${row})`,
  ]];
  summary.getRange('C10:F10').formulas = [['=SUM(C8:C9)', '=SUM(D8:D9)', '=SUM(E8:E9)', '=SUM(F8:F9)']];
  summary.getRange('B10:F10').format = { fill: colors.band, font: { bold: true }, borders: { top: { style: 'thin', color: colors.line } } };
  summary.getRange('C8:F10').format = { horizontalAlignment: 'right', numberFormat: '#,##0' };
  summary.getRange('H7:H10').values = [['Consultation dans Archives canoniques.'], ['Les PNG livrés sont des poses fixes.'], ['La fidélité reste à comparer aux références.'], ['Les 10 combattants Nacre sont conservés.']];
  summary.getRange('H7:H10').format.wrapText = false;
  summary.getRange('B12:F12').format = { fill: colors.band, font: { bold: true } };
  summary.getRange('B12').values = [['Apports et travail restant']];
  summary.getRange('A12').values = [['x']];
  summary.getRange('A12').format.font = { color: '#BAC9D0' };
  summary.getRange('B14:B18').values = [['Nouveaux fichiers PNG'], ['Manquants sous exclusion historique'], ['Autres illustrations manquantes'], ['Refus de génération non résolus'], ['Nouveaux combattants jouables']];
  summary.getRange('C14:C18').formulas = [[`=COUNTIFS('Nouveaux visuels'!B6:B${newTable.last},"<>")`], [`=SUM('Manquants'!G6:G${missingTable.last})`], ['=E10-C15'], [`=SUM('Manquants'!H6:H${missingTable.last})`], [`='Catalogue lot32'!B${last + 3}`]];
  sheets['Catalogue lot32'].getRange('B' + (last + 2)).values = [['Nouveaux combattants jouables']];
  sheets['Catalogue lot32'].getRange('B' + (last + 3)).values = [[catalogue.currentCounts.newPlayableFighters]];
  summary.getRange('C14:C18').format = { horizontalAlignment: 'right', numberFormat: '#,##0' };
  summary.getRange('B14:B18').format.autofitRows();
  summary.getRange('H14:H18').values = [['Les nouveaux PNG sont accessibles dans la galerie.'], ['Aucune nouvelle relance automatique pour ces identités.'], ['Voir les motifs précis dans Manquants.'], ['Geth Juggernaut ME1 : aucun fichier produit.'], ['La galerie ajoute des fiches de consultation.']];
  summary.getRange('H14:H18').format.wrapText = false;
  summary.getRange('B21:F21').format = { fill: colors.band, font: { bold: true } };
  summary.getRange('B21').values = [['Historique']];
  summary.getRange('A21').values = [['x']];
  summary.getRange('A21').format.font = { color: '#BAC9D0' };
  summary.getRange('B23').values = [['Feuilles historiques du lot 27']];
  summary.getRange('C23').values = [[before.sheetNames.length]];
  summary.getRange('C23').format.horizontalAlignment = 'right';
  link(summary, 'H23', historicalUrl, 'Ouvrir les 19 feuilles du classeur historique');
  summary.getRange('B25').values = [['Lot 32 est un classeur autonome.']];
  summary.getRange('B25:F25').format.wrapText = false;
  summary.getRange('H25').values = [['Les feuilles historiques restent dans le lot 27 intact.']];
  summary.getRange('H25').format.wrapText = false;
  for (const [name, data] of [['Nouveaux visuels', newTable], ['Manquants', missingTable], ['Catalogue lot32', catalogueTable]]) {
    sheets[name].getRange('B6:' + data.end + data.last).format.autofitRows();
  }

  // Links are native OOXML relationships. The public Artifact Tool API has no
  // documented hyperlink setter; all values/formulas/styles above use Artifact Tool.
  const linkPath = path.join(outputDir, 'workbook-native-links.json');
  await fs.writeFile(linkPath, JSON.stringify(links, null, 2));
  const output = path.join(outputDir, 'Armax_Canonical_Lot32.xlsx');
  workbook.recalculate();
  const expected = [[216, 182, 34, 0], [110, 110, 0, 0], [326, 292, 34, 0]];
  assert.deepEqual(summary.getRange('C8:F10').values, expected);
  assert.deepEqual(summary.getRange('C14:C18').values, [[11], [30], [4], [1], [0]]);
  // A real source change must affect both the owning count and its summary.
  const chosenRow = records.findIndex(entry => entry.collection === 'Canoniques' && entry.present) + 6;
  sheets['Catalogue lot32'].getRange('H' + chosenRow).values = [[0]];
  assert.equal(summary.getRange('D8').values[0][0], 181);
  assert.equal(summary.getRange('E10').values[0][0], 35);
  assert.equal(summary.getRange('C10').values[0][0], 326);
  sheets['Catalogue lot32'].getRange('H' + chosenRow).values = [[1]];
  workbook.recalculate();
  assert.deepEqual(summary.getRange('C8:F10').values, expected);
  const inspection = await workbook.inspect({ kind: 'table', range: "'Lot 32'!B7:F18", include: 'values,formulas', tableMaxRows: 12, tableMaxCols: 5, maxChars: 6000 });
  await fs.writeFile(path.join(outputDir, 'workbook-summary-inspection.ndjson'), inspection.ndjson);
  const errors = await workbook.inspect({ kind: 'match', searchTerm: '#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!', options: { useRegex: true, maxResults: 50 }, summary: 'Lot32 formula error scan' });
  await fs.writeFile(path.join(outputDir, 'workbook-formula-scan.ndjson'), errors.ndjson);
  for (const [sheetName, range, name] of [
    ['Lot 32', 'A1:H27', 'summary'],
    ['Nouveaux visuels', 'B2:I9', 'new-art-top'],
    ['Nouveaux visuels', 'B10:I16', 'new-art-bottom'],
    ['Manquants', 'B2:I10', 'missing'],
    ['Manquants', 'B28:I36', 'missing-specific-references'],
    ['Catalogue lot32', 'B2:M11', 'catalogue'],
    ['Catalogue lot32', 'N5:R10', 'catalogue-sources'],
  ]) {
    const preview = await workbook.render({ sheetName, range, scale: 1.25, format: 'png' });
    await fs.writeFile(path.join(outputDir, name + '.png'), new Uint8Array(await preview.arrayBuffer()));
  }
  await (await SpreadsheetFile.exportXlsx(workbook)).save(output);
  const nativeLinks = String.raw`
import sys,json,zipfile,posixpath,os
import xml.etree.ElementTree as ET
file,links_path=sys.argv[1:]
N='http://schemas.openxmlformats.org/spreadsheetml/2006/main';R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';P='http://schemas.openxmlformats.org/package/2006/relationships'
ET.register_namespace('',N);ET.register_namespace('r',R)
with zipfile.ZipFile(file) as z: parts={n:z.read(n) for n in z.namelist()}
book=ET.fromstring(parts['xl/workbook.xml']); rels={r.attrib['Id']:r.attrib['Target'] for r in ET.fromstring(parts['xl/_rels/workbook.xml.rels'])}
targets={s.attrib['name']:(rels[s.attrib['{'+R+'}id']].lstrip('/') if rels[s.attrib['{'+R+'}id']].startswith('/') else posixpath.normpath('xl/'+rels[s.attrib['{'+R+'}id']])) for s in book.find('{'+N+'}sheets')}
grouped={}
for link in json.load(open(links_path)): grouped.setdefault(link['sheet'],[]).append(link)
after={'printOptions','pageMargins','pageSetup','headerFooter','rowBreaks','colBreaks','customProperties','cellWatches','ignoredErrors','smartTags','drawing','legacyDrawing','legacyDrawingHF','picture','oleObjects','controls','webPublishItems','tableParts','extLst'}
for name,links in grouped.items():
 target=targets[name]; root=ET.fromstring(parts[target]); relfile=posixpath.dirname(target)+'/_rels/'+posixpath.basename(target)+'.rels'
 relroot=ET.fromstring(parts[relfile]) if relfile in parts else ET.Element('{'+P+'}Relationships')
 container=ET.Element('{'+N+'}hyperlinks')
 existing={r.attrib['Id'] for r in relroot}
 for i,link in enumerate(links,1):
  rid='armaxLink'+str(i)
  assert rid not in existing
  ET.SubElement(container,'{'+N+'}hyperlink',{'ref':link['cell'],'{'+R+'}id':rid})
  ET.SubElement(relroot,'{'+P+'}Relationship',{'Id':rid,'Type':R+'/hyperlink','Target':link['url'],'TargetMode':'External'})
 index=next((i for i,c in enumerate(root) if c.tag.split('}')[-1] in after),len(root));root.insert(index,container)
 parts[target]=ET.tostring(root,encoding='utf-8',xml_declaration=True);parts[relfile]=ET.tostring(relroot,encoding='utf-8',xml_declaration=True)
tmp=file+'.links.tmp'
with zipfile.ZipFile(tmp,'w',zipfile.ZIP_DEFLATED) as z:
 for name,data in parts.items(): z.writestr(name,data)
os.replace(tmp,file)
print(json.dumps({'nativeHyperlinks':sum(map(len,grouped.values()))}))
`;
  const linkResult = execFileSync(python, ['-c', nativeLinks, output, linkPath], { encoding: 'utf8' });
  const skillRoot = path.resolve(option('skill-tools', path.join(homedir(), '.codex/skills/builtins/spreadsheets/container_tools')));
  const roles = ['--print-output', 'Lot 32', '--print-input', 'Nouveaux visuels', '--print-input', 'Manquants', '--print-input', 'Catalogue lot32'];
  execFileSync(python, [path.join(skillRoot, 'set_default_font.py'), output, '--font', FONT, '--middle', ...roles], { encoding: 'utf8' });
  const styleArgs = [path.join(skillRoot, 'check_style.py'), output, '--font', FONT, '--body-size', '11', '--gutter-digit-px', '7', '--middle', ...roles,
    ...titles.flatMap(title => ['--title', title]), ...Object.keys(sheets).flatMap(name => ['--gutter', name + '!A']), '--result-body', 'Lot 32!C8:F10', '--result-body', 'Lot 32!C14:C18'];
  const styleResult = execFileSync(python, styleArgs, { encoding: 'utf8' });
  const formulaResult = execFileSync(python, [path.join(skillRoot, 'check_formulas.py'), output, '--direct-link', 'Lot 32!C18', '--subtotal', 'Lot 32!C10:F10'], { encoding: 'utf8' });
  const orderResult = execFileSync(python, [path.join(skillRoot, 'check_worksheet_order.py'), output], { encoding: 'utf8' });
  const saved = xlsxAudit(output);
  assert.deepEqual(saved.sheetNames, Object.keys(sheets));
  for (const expected of links) assert.equal(saved.sheets.find(sheet => sheet.name === expected.sheet).nativeLinks[expected.cell], expected.url, expected.sheet + '!' + expected.cell);
  assert.equal(saved.sheets.find(sheet => sheet.name === 'Catalogue lot32').cells.B331.value, records.at(-1).id);
  assert.equal(createHash('sha256').update(await fs.readFile(basePath)).digest('hex'), sourceHashes.historicalWorkbook);
  const finalBytes = await Promise.all([cataloguePath, manifestPath, remainingPath].map(file => fs.readFile(file)));
  for (let i = 0; i < finalBytes.length; i++) assert.equal(createHash('sha256').update(finalBytes[i]).digest('hex'), Object.values(sourceHashes)[i], 'Source changed during workbook generation.');
  const reopened = await SpreadsheetFile.importXlsx(await FileBlob.load(output));
  assert.deepEqual(reopened.worksheets.getItem('Lot 32').getRange('C8:F10').values, expected);
  assert.deepEqual(reopened.worksheets.getItem('Lot 32').getRange('C14:C18').values, [[11], [30], [4], [1], [0]]);
  const report = {
    schemaVersion: 1, lot: 'lot32', producedOn: catalogue.updatedOn,
    sourceHashes, sourceWorkbook: 'docs/armax/lot27/Armax_Nacre_Lot27.xlsx',
    historicalSheets: before.sheetNames, historicalWorkbookUnchanged: true,
    mode: 'standalone', reason: 'Artifact Tool roundtrip loses native indentation in the historical workbook. The original workbook is retained unchanged and linked.',
    newSheets: saved.sheetNames, counts: catalogue.currentCounts,
    checks: { all326IdsPreserved: true, allNewPngHashesMatch: true, liveFormulaPerturbationRestored: true, summaryReconciled: true, savedWorkbookReopened: true, nativeHyperlinks: JSON.parse(linkResult).nativeHyperlinks },
    renderingFont: 'Calibri requested, Carlito metric-compatible fallback available to this runtime. Normal 11pt digit width rounded to 7px at 96dpi.',
    styleResult, formulaResult, orderResult,
    excelDesktopExecuted: false,
  };
  await fs.writeFile(path.join(outputDir, 'workbook-verification.json'), JSON.stringify(report, null, 2) + '\n');
  const destination = path.join(repo, 'docs/armax/lot32/Armax_Canonical_Lot32.xlsx');
  await fs.copyFile(output, destination);
  console.log(JSON.stringify({ output, destination, sheets: saved.sheetNames, counts: catalogue.currentCounts, nativeHyperlinks: report.checks.nativeHyperlinks }));
}
