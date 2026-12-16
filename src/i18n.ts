/**
 * Localized UI messages for the Arbre-o-matic Fan Chart plugin (EN, PL, FR).
 */

export interface ArbreMessages {
  title: string;
  sectionLayout: string;
  sectionContent: string;
  sectionColors: string;
  generations: string;
  angle: string;
  chronologyMode: string;
  chronologyDesc: string;
  showMarriages: string;
  showMissing: string;
  colorScheme: string;
  schemeSex: string;
  schemeGeneration: string;
  schemePatronym: string;
  schemeBirthTown: string;
  schemeBirthRegion: string;
  schemeAgeDeath: string;
  schemeAgeMarriage: string;
  schemeBirthDate: string;
  schemeOccupation: string;
  schemeChildrenCount: string;
  schemeNone: string;
  placesMode: string;
  placesReduced: string;
  placesFull: string;
  placesNone: string;
  yearsOnly: string;
  givenFirst: string;
  firstNameOnly: string;
  invertTextArc: string;
  emptyNoRoot: string;
  loading: string;
  zoomIn: string;
  zoomOut: string;
  zoomFit: string;
  setAsRoot: string;
  sosaLabel: (n: number) => string;
}

const EN: ArbreMessages = {
  title: 'Arbre-o-matic Fan Chart',
  sectionLayout: 'Fan Geometry',
  sectionContent: 'Names, Dates & Rings',
  sectionColors: 'Coloring',
  generations: 'Generations',
  angle: 'Fan Angle',
  chronologyMode: 'Chronological spacing',
  chronologyDesc: 'Scale radial depth by real birth-year intervals.',
  showMarriages: 'Show marriage rings',
  showMissing: 'Show empty ancestor slots',
  colorScheme: 'Color Scheme',
  schemeSex: 'Sex',
  schemeGeneration: 'Generation gradient',
  schemePatronym: 'Surname',
  schemeBirthTown: 'Birth town',
  schemeBirthRegion: 'Birth region / country',
  schemeAgeDeath: 'Lifespan gradient',
  schemeAgeMarriage: 'Marriage age gradient',
  schemeBirthDate: 'Birth year gradient',
  schemeOccupation: 'Occupation',
  schemeChildrenCount: 'Children count',
  schemeNone: 'Classic monochrome',
  placesMode: 'Places display',
  placesReduced: 'Town only',
  placesFull: 'Full place',
  placesNone: 'Hide places',
  yearsOnly: 'Years only',
  givenFirst: 'Given name first',
  firstNameOnly: 'First given name only',
  invertTextArc: 'Flip bottom-half arc text',
  emptyNoRoot: 'Select a person to display the Arbre-o-matic fan chart.',
  loading: 'Rendering fan chart…',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  zoomFit: 'Fit to view',
  setAsRoot: 'Set as root',
  sosaLabel: (n) => `Sosa #${n}`,
};

const PL: ArbreMessages = {
  title: 'Wachlarz Arbre-o-matic',
  sectionLayout: 'Geometria wachlarza',
  sectionContent: 'Nazwiska, daty i pierścienie',
  sectionColors: 'Kolorystyka',
  generations: 'Pokolenia',
  angle: 'Kąt wachlarza',
  chronologyMode: 'Skala chronologiczna',
  chronologyDesc: 'Skaluj głębokość pierścieni według odstępów lat urodzenia.',
  showMarriages: 'Pokaż pierścienie małżeństw',
  showMissing: 'Pokaż puste pola przodków',
  colorScheme: 'Schemat kolorów',
  schemeSex: 'Płeć',
  schemeGeneration: 'Gradient pokoleń',
  schemePatronym: 'Nazwisko',
  schemeBirthTown: 'Miejscowość urodzenia',
  schemeBirthRegion: 'Region / kraj urodzenia',
  schemeAgeDeath: 'Długość życia',
  schemeAgeMarriage: 'Wiek w dniu ślubu',
  schemeBirthDate: 'Rok urodzenia',
  schemeOccupation: 'Zawód',
  schemeChildrenCount: 'Liczba dzieci',
  schemeNone: 'Klasyczny monochromatyczny',
  placesMode: 'Wyświetlanie miejsc',
  placesReduced: 'Tylko miejscowość',
  placesFull: 'Pełna nazwa miejsca',
  placesNone: 'Ukryj miejsca',
  yearsOnly: 'Tylko lata',
  givenFirst: 'Najpierw imię',
  firstNameOnly: 'Tylko pierwsze imię',
  invertTextArc: 'Obracaj dolny tekst po łuku',
  emptyNoRoot: 'Wybierz osobę, aby wyświetlić wachlarz Arbre-o-matic.',
  loading: 'Renderowanie wachlarza…',
  zoomIn: 'Powiększ',
  zoomOut: 'Pomniejsz',
  zoomFit: 'Dopasuj widok',
  setAsRoot: 'Pokaż drzewo dla tej osoby',
  sosaLabel: (n) => `Sosa #${n}`,
};

const FR: ArbreMessages = {
  title: 'Éventail Arbre-o-matic',
  sectionLayout: 'Géométrie',
  sectionContent: 'Noms, dates et unions',
  sectionColors: 'Coloration',
  generations: 'Générations',
  angle: 'Angle de l’éventail',
  chronologyMode: 'Échelle chronologique',
  chronologyDesc: 'Adapter la profondeur radiale selon les écarts de naissance.',
  showMarriages: 'Afficher les mariages',
  showMissing: 'Afficher les cases vides',
  colorScheme: 'Coloration',
  schemeSex: 'Sexe',
  schemeGeneration: 'Génération',
  schemePatronym: 'Patronyme',
  schemeBirthTown: 'Commune de naissance',
  schemeBirthRegion: 'Région / pays de naissance',
  schemeAgeDeath: 'Âge au décès',
  schemeAgeMarriage: 'Âge au mariage',
  schemeBirthDate: 'Année de naissance',
  schemeOccupation: 'Profession',
  schemeChildrenCount: 'Nombre d’enfants',
  schemeNone: 'Monochrome classique',
  placesMode: 'Lieux',
  placesReduced: 'Commune seule',
  placesFull: 'Lieu complet',
  placesNone: 'Masquer les lieux',
  yearsOnly: 'Années uniquement',
  givenFirst: 'Prénom puis nom',
  firstNameOnly: 'Premier prénom seul',
  invertTextArc: 'Inverser le texte du bas',
  emptyNoRoot: 'Sélectionnez un individu pour afficher l’éventail Arbre-o-matic.',
  loading: 'Génération de l’éventail…',
  zoomIn: 'Zoomer',
  zoomOut: 'Dézoomer',
  zoomFit: 'Ajuster',
  setAsRoot: 'Définir comme souche',
  sosaLabel: (n) => `Sosa n°${n}`,
};

/** Returns the localized message catalog matching `locale` (defaults to English). */
export function getMessages(locale: string | undefined): ArbreMessages {
  const norm = (locale ?? 'en').toLowerCase();
  if (norm.startsWith('pl')) return PL;
  if (norm.startsWith('fr')) return FR;
  return EN;
}
