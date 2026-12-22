/**
 * Localized UI messages for the Arbre-o-matic Fan Chart plugin (EN, PL, FR).
 */

export interface ArbreMessages {
  title: string;
  sectionLayout: string;
  sectionContent: string;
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
  emptyNotFound: string;
  loadError: string;
  loading: string;
  partialNotice: string;
  dismissNotice: string;
  unnamed: string;
  selectedPersonFallback: string;
  zoomIn: string;
  zoomOut: string;
  zoomFit: string;
  setAsRoot: string;
  sosaLabel: (n: number) => string;
}

const EN: ArbreMessages = {
  title: 'Arbre-o-matic Fan Chart',
  sectionLayout: 'Fan geometry',
  sectionContent: 'Names, dates & places',
  generations: 'Generations',
  angle: 'Fan angle',
  chronologyMode: 'Chronological spacing',
  chronologyDesc: 'Scale radial depth by real birth-year intervals.',
  showMarriages: 'Show marriage rings',
  showMissing: 'Show empty ancestor slots',
  colorScheme: 'Color scheme',
  schemeSex: 'Sex',
  schemeGeneration: 'Generation',
  schemePatronym: 'Surname',
  schemeBirthTown: 'Birth town',
  schemeBirthRegion: 'Birth region / country',
  schemeAgeDeath: 'Lifespan',
  schemeAgeMarriage: 'Marriage age',
  schemeBirthDate: 'Birth year',
  schemeOccupation: 'Occupation',
  schemeChildrenCount: 'Children count (loaded families only)',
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
  emptyNotFound: 'Selected person could not be found in this dataset.',
  loadError: 'Failed to load ancestor data. Please try again.',
  loading: 'Rendering fan chart…',
  partialNotice: 'Showing a partial ancestor dataset — some remote branches may be truncated.',
  dismissNotice: 'Dismiss notice',
  unnamed: 'N.N.',
  selectedPersonFallback: 'Selected person',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  zoomFit: 'Fit',
  setAsRoot: 'Show chart for this person',
  sosaLabel: (n) => `Sosa #${n}`,
};

const PL: ArbreMessages = {
  title: 'Wykres wachlarzowy Arbre-o-matic',
  sectionLayout: 'Geometria wachlarza',
  sectionContent: 'Imiona, nazwiska, daty i miejsca',
  generations: 'Pokolenia',
  angle: 'Kąt wachlarza',
  chronologyMode: 'Skala chronologiczna',
  chronologyDesc: 'Skaluj głębokość pierścieni według odstępów lat urodzenia.',
  showMarriages: 'Pokaż pierścienie małżeństw',
  showMissing: 'Pokaż puste pola przodków',
  colorScheme: 'Schemat kolorów',
  schemeSex: 'Płeć',
  schemeGeneration: 'Według pokoleń',
  schemePatronym: 'Nazwisko',
  schemeBirthTown: 'Miejscowość urodzenia',
  schemeBirthRegion: 'Region / kraj urodzenia',
  schemeAgeDeath: 'Długość życia',
  schemeAgeMarriage: 'Wiek w dniu ślubu',
  schemeBirthDate: 'Rok urodzenia',
  schemeOccupation: 'Zawód',
  schemeChildrenCount: 'Liczba dzieci (wczytane rodziny)',
  schemeNone: 'Klasyczny monochromatyczny',
  placesMode: 'Wyświetlanie miejsc',
  placesReduced: 'Tylko miejscowość',
  placesFull: 'Pełna nazwa miejsca',
  placesNone: 'Ukryj miejsca',
  yearsOnly: 'Tylko lata',
  givenFirst: 'Najpierw imię',
  firstNameOnly: 'Tylko pierwsze imię',
  invertTextArc: 'Odwracaj tekst w dolnej połowie łuku',
  emptyNoRoot: 'Wybierz osobę, aby wyświetlić wachlarz Arbre-o-matic.',
  emptyNotFound: 'Nie znaleziono wybranej osoby w tym zbiorze danych.',
  loadError: 'Nie udało się wczytać danych przodków. Spróbuj ponownie.',
  loading: 'Generowanie wachlarza…',
  partialNotice:
    'Wyświetlono częściowy zbiór przodków — niektóre zdalne gałęzie mogą być skrócone.',
  dismissNotice: 'Zamknij powiadomienie',
  unnamed: 'N.N.',
  selectedPersonFallback: 'Wybrana osoba',
  zoomIn: 'Powiększ',
  zoomOut: 'Pomniejsz',
  zoomFit: 'Dopasuj',
  setAsRoot: 'Ustaw jako osobę główną',
  sosaLabel: (n) => `Sosa nr ${n}`,
};

const FR: ArbreMessages = {
  title: 'Éventail Arbre-o-matic',
  sectionLayout: 'Géométrie',
  sectionContent: 'Noms, dates et lieux',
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
  schemeChildrenCount: 'Nombre d’enfants (familles chargées)',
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
  emptyNotFound: 'L’individu sélectionné est introuvable dans cet ensemble de données.',
  loadError: 'Échec du chargement des ancêtres. Veuillez réessayer.',
  loading: 'Génération de l’éventail…',
  partialNotice:
    'Affichage d’un jeu d’ancêtres partiel — certaines branches distantes peuvent être tronquées.',
  dismissNotice: 'Fermer l’avis',
  unnamed: 'N.N.',
  selectedPersonFallback: 'Individu sélectionné',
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
