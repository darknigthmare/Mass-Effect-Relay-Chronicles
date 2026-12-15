import { createHash } from 'node:crypto';
import { cutCases } from '../src/cut-archive.js';
import { getEntryContinuity, getMediaPeriod } from '../src/continuity-data.js';

// Independent editorial baseline. Each fingerprint binds a claim to the
// precise external citation AND to its review task. Status, proofs and order
// are workflow metadata and have no bearing on the historical claim.
const fingerprints = {
  CALESTON: '73176345b4dbea5c2d0598c763853b89895f191aefbab35be9610d7e2dc412de',
  MISERY: 'a12762b02d4320a19d21981d83014f6f420165a93cbe8e51562cf3f28d971205',
  GLOBAL1: '365f8e8ea26c7f3448cca4be96185b74637cebcfbdae2c90db58c9d9c22b07dc',
  GLOBAL2: '88824f124150bcf53f53f1e2baa74eba896e0c588603c901c6fa8616fbbdfbe1',
  GLOBAL3: 'effa941947ef46dc0bbb35e1a94275892b951b581640c29d4009b27815bd5bfc',
  REFINERY: '372456f82f3ce7a92d39cbfeb0aa836a8f9179402091c1ecf878cf4c844f8936',
  GANGS: 'c28a841d4cbc341ffda30983a1932ab86900e02def8e43ef86249ad841d3d891',
  MARS: 'af622e39aa38d0330bff53ae05a5a14430595da8fbd3fefe27fd836227a4b6d7',
  BRAIN: '54c092d9e4e934105ceb14d3e3222ae6392b3e184acee7ef31464b7441d62578',
  CORP: '5fb9854ac7b24611394cad109beeade6611cfb0eb5f81bcd905189aabe694424',
  X57: '1cdd5dbeb6e26256176cb3af9fd7b2a32ed3f74da8a15b31fe3803dce04477ac',
  INTERRUPT: 'bd8d05819e6d19c156d06783d42ca012fb4aa7b06d2dc837d2c37b0b671f1518',
  ROUT: '0c83b3d71bc5a8920bc4dda590059a488a21041a3b22e1257828e1ddf451044e',
  CAMO: '8f0895db8c4e867f0f8023cd8dab197d709f05816006e8f832241c4f5b955c0f',
  LILITH: '7f194addfc1946cde88a3d218a3bd1a095d2dbc6a71ee3a3961844b1b5eb7578',
  CHANDANA: 'ea0762395b5c909f816cff417f41ef1ca9b85c2385383317c0d19b30b0d3baa1',
  KASUMI: '63cf979f1634d420ec66a9471ee37d8de7c419489a9f4601702dc65312146c57',
  ZAEED: '5d71b07ac0ae3a6ce1404d7327da9ce96627fa5165248b9303f612a048d100b8',
  NIKET: 'e4624b9eecd7ff4ea1dcba1f5a1afd17f7596ce05e2af2be660bb9fcc8282747',
  LEGION: '8a081d7091f872f9e7d9eb33811d70257a89e947e66649fce4f425e07e66e8f0',
  MORDINGRUNT: '122dfb9e98b04afad8aafeaa207df5680a7adca6ff63d106811d7e415dc53827',
  MAKO: 'abff41193a1cf1bfb47200cbdb1475f8dfe310cf531c6846e27defbba2897f2a',
  JACK: '146723c240f6499d72d17332db6eeb6d04ddd33c5466acdf4f5d2e71ae5ee4cb',
  DARK: 'b373fdeefece992ba631afa25865d065542bd953dda035df43ad8e9a03773797',
  TIM: '17c81afa90f5901753fdda825e506b42ee1680b09c88662b78b8f0f40aec012f',
  TEAM: '2b61953c944d7c25c12d86bf0a08426327a2117b6c0f7bc4a29428d410513909',
  ANDERSON: '767b191ca21da64b607c0eb1c0d2107a0d3ad098e3a9acfe4c8eecd626b85cc5',
  PINNACLE: 'c6699a7ac810c66a7becdad492e0e7a2c1db3d7e61e39640452e913465a24926',
  ARK: 'cb41896c6b0b95886075c4ece2c8ff323ace01d469b5f5c36db3f5c1c1f2f05a',
  INDOC: '1b93b7e2de64113536d08eb6fb8e2c40aeebfcf8b0b410842ebad4368a34ff0e',
  ME4: '627d0332378c9a7073a15b9e5ea76d27f921bfed17bfd9d5b366c309ec2c046f',
};

function editorialFields(record) {
  const ignored = ['priority', 'status', 'implementationPaths', 'implementationPath', 'evidence', 'validation'];
  return Object.keys(record)
    .sort()
    .filter((key) => !ignored.includes(key))
    .map((key) => [key, record[key]]);
}

export function cutFingerprint(entry, review, source) {
  return createHash('sha256')
    .update(JSON.stringify([entry, review, source].map(editorialFields)))
    .digest('hex');
}

function unique(records, prefix) {
  const result = new Map();
  for (const row of records) {
    if (typeof row.id !== 'string' || !row.id.startsWith(prefix) || result.has(row.id))
      throw new Error('Identifiant CUT invalide ou répété · ' + row.id);
    result.set(row.id, row);
  }
  return result;
}

export function checkCutClaims(book) {
  const media = getMediaPeriod('CUT');
  if (book.id !== 'CUT' || !media.locked || media.periods.length || media.timeline !== 'unassigned')
    throw new Error('Archive CUT hors continuité requise.');
  const entries = unique(book.entries, 'CUT-');
  const sources = unique(book.sources, 'CUT-');
  const expectedSources = new Set(Object.values(cutCases).map((item) => item.source));
  if (sources.size !== expectedSources.size || [...sources.keys()].some((id) => !expectedSources.has(id)))
    throw new Error('Références CUT modifiées sans révision.');
  for (const entry of book.entries) {
    const continuity = getEntryContinuity('CUT', entry);
    const isClaim = entry.id.startsWith('CUT-CASE-');
    if (
      continuity.lockReason !== 'cut-content' ||
      continuity.availability.length ||
      continuity.playable ||
      ['sourceId', 'sourceUrl', 'canonLevel'].some((key) => Object.hasOwn(entry, key)) ||
      (isClaim ? !Object.hasOwn(cutCases, entry.id.slice(9)) : !['Extrapolation', 'À vérifier'].includes(entry.nature))
    )
      throw new Error('Classement CUT non révisé · ' + entry.id);
  }
  for (const [key, info] of Object.entries(cutCases)) {
    const id = 'CUT-CASE-' + key;
    const entry = entries.get(id);
    const review = entries.get('CUT-QA-' + key);
    const source = sources.get(info.source);
    if (
      !entry ||
      !review ||
      !source ||
      entry.nature !== info.nature ||
      entry.sourceIds?.length !== 1 ||
      entry.sourceIds[0] !== info.source ||
      review.sourceIds?.length !== 1 ||
      review.sourceIds[0] !== info.source ||
      review.dependencies?.length !== 1 ||
      review.dependencies[0] !== id ||
      !source.url?.startsWith('https://') ||
      cutFingerprint(entry, review, source) !== fingerprints[key]
    )
      throw new Error('Provenance CUT à réexaminer · ' + id);
  }
}
