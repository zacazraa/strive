export type Desire = "meaning" | "peace" | "perspective";
export type Depth =
  | "meaning-extreme" | "meaning-moderate"
  | "peace-disappear" | "peace-exhale"
  | "perspective-culture" | "perspective-nightlife";
export type TravelRange = "nearby" | "regional" | "continent" | "worldwide";
export type EditorialPriority = "featured" | "strong" | "supporting";
export type LandscapeTag =
  | "Alpine peaks"
  | "Glacier/snow"
  | "Lakes/rivers/waterfalls"
  | "Coast/islands"
  | "Volcanic/geothermal"
  | "Forest/canyon"
  | "Village/cultural landscape";
export type ExtremeDuration = "day-hike" | "multi-day";
export type ExtremeDifficulty = "Hard" | "Expert";
export type ExtremeRemoteness = "High" | "Very high" | "Extreme";
export type ExtremeRemotenessFilter = "high" | "extreme";
export type StandardDuration = "short" | "longer";
export type StandardRemotenessFilter = "accessible" | "more-remote";
export type HiddenAccessFilter = "walk" | "water";
export type HiddenSeclusionFilter = "high" | "very-high";
export type EstablishedAccessFilter = "public-transport" | "taxi";
export type EstablishedPopularityFilter = "low" | "high";
export type HistorySettingFilter = "town-village" | "district" | "site-complex";
export type HistoricalFocus = "Ancient" | "Faith" | "War";
export type NightOutFilter = "bars-social" | "clubs-dancing";
export type NightlifeLayoutFilter = "compact" | "district";

export interface ExtremeRefinements {
  durations: ExtremeDuration[];
  difficulties: ExtremeDifficulty[];
  remoteness: ExtremeRemotenessFilter[];
}

export interface StandardRefinements {
  durations: StandardDuration[];
  remoteness: StandardRemotenessFilter[];
}

export interface HiddenRefinements {
  access: HiddenAccessFilter[];
  seclusion: HiddenSeclusionFilter[];
}

export interface EstablishedRefinements {
  access: EstablishedAccessFilter[];
  popularity: EstablishedPopularityFilter[];
}

export interface HistoryRefinements {
  settings: HistorySettingFilter[];
  focuses: HistoricalFocus[];
}

export interface NightlifeRefinements {
  nightOut: NightOutFilter[];
  layouts: NightlifeLayoutFilter[];
}

export interface RefinementsByDepth {
  "meaning-extreme": ExtremeRefinements;
  "meaning-moderate": StandardRefinements;
  "peace-disappear": HiddenRefinements;
  "peace-exhale": EstablishedRefinements;
  "perspective-culture": HistoryRefinements;
  "perspective-nightlife": NightlifeRefinements;
}

export interface Filters {
  origin: string;
  desire: Desire | null;
  depth: Depth | null;
  travelRange: TravelRange | null;
}

export type MatchPath =
  | "adventure_extreme"
  | "adventure_standard"
  | "peace_hidden"
  | "peace_established"
  | "culture_history"
  | "culture_nightlife";

export interface DiscoveredPlace {
  id: string;
  name: string;
  country: string;
  tagline: string;
  lat: number;
  lon: number;
  gateway: {
    iata: string;
    city: string;
    country: string;
    lat: number;
    lon: number;
    distanceKm: number;
  } | null;
  kb: CuratedPlace;
  matchPath: MatchPath;
  distanceFromOriginKm: number | null;
  estimatedTravelHours: number | null;
  fitReasons: string[];
}

export interface AdventureExtremeRecommendationProfile {
  durationMinHours: number | null;
  durationMaxHours: number | null;
  tripDays: 1 | 2 | 3;
  difficulty: ExtremeDifficulty;
  technicality: "Nontechnical" | "Light scrambling" | "Scrambling" | "Protected" | "Technical";
  remoteness: ExtremeRemoteness;
  scenicVariety: "Strong" | "Exceptional";
  landscapeTags: LandscapeTag[];
  editorialPriority: EditorialPriority;
  editorialRationale: string;
}

export interface AdventureStandardRecommendationProfile {
  durationMinHours: number;
  durationMaxHours: number;
  difficulty: "Easy" | "Moderate";
  remoteness: "Low" | "Moderate";
  scenicVariety: "Strong" | "Exceptional";
  landscapeTags: LandscapeTag[];
  editorialPriority: EditorialPriority;
  editorialRationale: string;
}

export interface PeaceHiddenRecommendationProfile {
  accessMode: "Walk" | "Boat" | "Kayak" | "Water taxi" | "Mixed";
  accessMinutes: number | null;
  seclusion: "High" | "Very high";
  landscapeTags: LandscapeTag[];
  editorialPriority: EditorialPriority;
  editorialRationale: string;
}

export interface PeaceEstablishedRecommendationProfile {
  accessMode: "Public transport" | "Ferry" | "Taxi" | "Mixed";
  accessMinutes: number;
  facilities: "Comfortable" | "Full";
  popularity: "Low" | "High";
  requiredWalking: "None" | "Easy";
  placeScope: "Town/village" | "Waterfront" | "Island";
  landscapeTags: LandscapeTag[];
  editorialPriority: EditorialPriority;
  editorialRationale: string;
}

export interface CultureHistoryRecommendationProfile {
  setting: "Town/village" | "District" | "Site complex";
  focusTags: HistoricalFocus[];
  filterDescriptions: Record<string, string>;
  editorialPriority: EditorialPriority;
  editorialRationale: string;
}

export interface CultureNightlifeRecommendationProfile {
  nightOutTags: ("Bars · social" | "Clubs · dancing")[];
  layout: "Compact" | "District";
  filterDescriptions: Record<string, string>;
  editorialPriority: EditorialPriority;
  editorialRationale: string;
}

export interface RecommendationProfiles {
  adventure_extreme?: AdventureExtremeRecommendationProfile;
  adventure_standard?: AdventureStandardRecommendationProfile;
  peace_hidden?: PeaceHiddenRecommendationProfile;
  peace_established?: PeaceEstablishedRecommendationProfile;
  culture_history?: CultureHistoryRecommendationProfile;
  culture_nightlife?: CultureNightlifeRecommendationProfile;
}

export interface CuratedPlace {
  id: string;
  name: string;
  country: string;
  coords: { lat: number; lon: number };
  blurb: string;
  thingsToDo: string[];
  matchPaths: MatchPath[];
  gatewayIata: string;
  arrivalSteps: string;
  access: "easy" | "moderate" | "hard";
  dailyBudget: { low: number; high: number; currency: "USD" };
  tourismLevel: string;
  cashEssential: string;
  primaryLanguage: string;
  safetyLevel: string;
  finalTransfer: {
    mode: string;
    costLow: number;
    costHigh: number;
    currency: "USD";
    timeEstimate: string;
  };
  adventureProfile?: {
    hikeLevel: string;
    hikeNotes: string;
    remoteness: string;
    remotenessNotes: string;
    safetyProfile: string;
    safetyNotes: string;
  };
  peaceProfile?: {
    settingTitle: string;
    settingNotes: string;
    accessTitle: string;
    accessNotes: string;
    cautionTitle: string;
    cautionNotes: string;
  };
  cultureProfile?: {
    characterTitle: string;
    characterNotes: string;
    bestTimeTitle: string;
    bestTimeNotes: string;
    cautionTitle: string;
    cautionNotes: string;
  };
  recommendationProfiles?: RecommendationProfiles;
  research: {
    status: "researching" | "verified";
    lastVerified?: string;
    safetySources?: string[];
    transportationSources?: string[];
    budgetSources?: string[];
    seasonalityClosures?: string;
    restrictionSources?: string[];
  };
  routeEvidence: {
    type: "official" | "locally-documented" | "community-corroborated";
    notes: string;
    sources: string[];
  };
  sourceUrl: string;
  heroPhotoUrl?: string;
  photoCreditUrl?: string;
}

export interface MatchChoice {
  path: MatchPath;
  firstChoice: string;
  secondChoice: string;
  includeWhen: string;
  excludeWhen: string;
  lifecycle: "defined" | "researching" | "live";
}

export interface KnowledgeBase {
  source: "knowledge-base.xlsx";
  choices: MatchChoice[];
  places: CuratedPlace[];
}
