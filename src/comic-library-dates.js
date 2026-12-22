import { productionSourceURL } from './continuation-catalogue.js';
import { getUniverseWork } from './universe-data.js';

// Keep every notice at its own precision. A publisher date, an announced
// on-sale date and a library listing do not date a reader's particular copy.
const catalog = getUniverseWork('LIB').sources.find((source) => source.id === 'LIB-S-CAT2015');
const volumes = [
  {
    isbn: '9781616551117',
    bookId: '22-500',
    publication: '2013-05-15',
    google: '2013-05-14',
    library: '2013-05-28',
    announced: null,
  },
  {
    isbn: '9781616556365',
    bookId: '26-326',
    publication: '2015-05-13',
    google: '2015-05-26',
    library: '2015',
    announced: '2015-05-19',
  },
];

export function hardcoverDates(number) {
  const volume = Number.isInteger(number) && volumes[number - 1];
  if (!volume) return null;
  const { isbn, bookId, publication, google, library, announced } = volume;
  return {
    volume: number,
    isbn,
    editionFormat: 'Édition reliée',
    market: 'Édition américaine en anglais',
    entries: [
      {
        id: 'publisher',
        label: 'Publication éditeur',
        date: publication,
        name: 'Dark Horse',
        url: `https://www.darkhorse.com/books/${bookId}/mass-effect-library-edition-volume-${number}-hc/`,
      },
      {
        id: 'announcement',
        label: 'Mise en vente annoncée',
        date: announced,
        name: announced ? 'Random House, printemps 2015, p. 103' : null,
        url: announced ? catalog?.url : null,
      },
      {
        id: 'google',
        label: 'Date bibliographique',
        date: google,
        name: 'Google Books',
        url: 'https://books.google.com/books?vid=ISBN' + isbn,
      },
      {
        id: 'library',
        label: 'Date bibliographique',
        date: library,
        name: 'Open Library',
        url: `https://openlibrary.org/isbn/${isbn}.json`,
      },
      { id: 'distribution', label: 'Distribution constatée', date: null, name: null, url: null },
      { id: 'copy', label: 'Date de l’exemplaire', date: null, name: null, url: null },
    ],
  };
}

export function renderHardcoverDates(number, esc) {
  const edition = hardcoverDates(number);
  if (!edition) return '';
  return `<details class="ld-dates" data-edition-dates="${number}">
   <summary>Dates du volume ${number} · comparer les notices</summary>
   <p>${esc(edition.market)} · ${esc(edition.editionFormat)} · ISBN ${esc(edition.isbn)}</p>
   <dl>${edition.entries
     .map((row) => {
       const url = productionSourceURL(row.url);
       return `<div data-date-kind="${esc(row.id)}"><dt>${esc(row.label)}</dt>
     <dd>${row.date ? `<time datetime="${row.date}">${row.date.split('-').reverse().join('/')}</time>` : 'À relever'}
        ${url ? `<a href="${esc(url)}" rel="noopener noreferrer" target="_blank">${esc(row.name)}</a>` : ''}</dd></div>`;
     })
     .join('')}</dl>
   <p class="small">Les notices diffèrent pour le même ISBN. Une annonce ne confirme pas la disponibilité en librairie. La date et la pagination de votre exemplaire restent à relever.</p>
 </details>`;
}
