export const INTEREST_MIN = 5;
export const INTEREST_MAX = 15;
export const DEFAULT_INTEREST_OVERLAP = 3;

export const INTEREST_CATEGORIES: { id: string; label: string; items: string[] }[] = [
  {
    id: "outdoors",
    label: "Outdoors & walking",
    items: ["Walking", "Coast walks", "Country walks", "Long-distance paths", "Dog walks", "Hiking", "Wild swimming", "Sea swimming", "Kayaking", "Sailing", "Birdwatching", "Foraging", "Stargazing", "Camping"],
  },
  {
    id: "fitness",
    label: "Fitness & sport",
    items: ["Running", "Parkrun", "Cycling", "Gym", "Yoga", "Pilates", "Swimming", "Tennis", "Golf", "Football", "Cricket", "Rugby", "Climbing", "Five-a-side"],
  },
  {
    id: "food",
    label: "Food & drink",
    items: ["Cooking", "Baking", "Coffee", "Food markets", "Farmers' markets", "Sunday lunch", "Trying new restaurants", "Home cooking", "Wine", "Real ale", "Pubs with gardens", "Pub gardens", "Natural wine", "Cheese"],
  },
  {
    id: "music",
    label: "Music",
    items: ["Live music", "Gigs", "Festivals", "Classical music", "Jazz", "Folk", "Choir", "Playing an instrument", "Vinyl", "Radio"],
  },
  {
    id: "screen",
    label: "Film & TV",
    items: ["Cinema", "Film", "Documentaries", "Box sets", "Comedy shows", "Sport on TV", "True crime", "Quiz shows", "Period drama", "Foreign film"],
  },
  {
    id: "books",
    label: "Books & learning",
    items: ["Reading", "Book club", "History", "Podcasts", "Languages", "Evening classes", "Museums", "Quizzes", "Crosswords", "Lectures"],
  },
  {
    id: "arts",
    label: "Arts & culture",
    items: ["Art", "Galleries", "Theatre", "Musicals", "Photography", "Drawing", "Making things", "Crafts", "Pottery", "Dance"],
  },
  {
    id: "travel",
    label: "Travel",
    items: ["Weekend trips", "City breaks", "Train journeys", "Slow travel", "Camping trips", "Walking holidays", "Europe", "The coast", "National Trust", "Road trips"],
  },
  {
    id: "home",
    label: "Home & garden",
    items: ["Allotments", "Gardening", "Houseplants", "Cooking for friends", "DIY", "Interiors", "Hosting", "Board games at home", "Open fires", "Village life"],
  },
  {
    id: "pets",
    label: "Pets & animals",
    items: ["Dogs", "Cats", "Horses", "Wildlife", "Rescue dogs", "Dog-friendly pubs", "The countryside with a dog", "Volunteering with animals"],
  },
  {
    id: "tech",
    label: "Gaming & tech",
    items: ["Video games", "Board games", "Puzzles", "Gadgets", "Photography gear", "Cars", "Motorbikes", "Retro games"],
  },
  {
    id: "family",
    label: "Family & community",
    items: ["Family time", "Being an uncle or aunt", "School-gate chats", "Community groups", "Local clubs", "Mentoring", "Sunday with family", "Blended families"],
  },
  {
    id: "faith",
    label: "Faith & spirituality",
    items: ["Church", "Quiet faith", "Meditation", "Mindfulness", "Prayer", "Spiritual but not religious", "Pilgrimage", "Stillness"],
  },
  {
    id: "in",
    label: "Nights in",
    items: ["Cooking at home", "A good film", "Early nights", "Reading in bed", "Takeaway and a film", "Puzzles", "Blankets and tea", "No plans"],
  },
  {
    id: "out",
    label: "Nights out",
    items: ["Dinner out", "Pub quizzes", "Live comedy", "Dancing", "Wine bars", "Late dinners", "Gigs in small venues", "A proper night out"],
  },
  {
    id: "causes",
    label: "Causes & volunteering",
    items: ["Volunteering", "Local charities", "Environment", "Food banks", "Coaching kids' sport", "School governors", "Community gardens", "Campaigning"],
  },
  {
    id: "kent",
    label: "Kent",
    items: ["Whitstable", "The White Cliffs", "Hop farms", "Oast houses", "Canterbury", "Margate", "Folkestone", "Leeds Castle", "County cricket", "Kentish orchards", "The North Downs", "Harbour towns"],
  },
];

export const POPULAR_INTERESTS = ["Walking", "Cooking", "Coffee", "Reading", "Live music", "Dogs", "Coast walks", "Cricket"];

const LEGACY: Record<string, string> = {
  "Pubs with gardens": "Pubs with gardens",
};

export const ALL_INTERESTS: string[] = [];
const seen = new Set<string>();
for (const category of INTEREST_CATEGORIES) {
  for (const item of category.items) {
    if (!seen.has(item)) {
      seen.add(item);
      ALL_INTERESTS.push(item);
    }
  }
}

export function isKnownInterest(value: string): boolean {
  return seen.has(value) || value in LEGACY;
}

export function normaliseInterestList(raw: string[]): string[] {
  const next: string[] = [];
  for (const item of raw) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const mapped = LEGACY[trimmed] ?? trimmed;
    if (!next.includes(mapped)) next.push(mapped);
  }
  return next.slice(0, INTEREST_MAX);
}

export function sharedInterestNames(mine: string[], theirs: string[]): string[] {
  const theirsSet = new Set(theirs);
  return mine.filter((item) => theirsSet.has(item));
}

export function passesInterestThreshold(sharedCount: number, minimum: number): boolean {
  const floor = Math.max(0, minimum);
  if (floor === 0) return true;
  return sharedCount >= floor;
}

export function interestReason(shared: string[]): string {
  const names = shared.slice(0, 3);
  if (names.length === 0) return "";
  if (names.length === 1) return `You both like ${names[0].toLowerCase()}.`;
  if (names.length === 2) return `You both like ${names[0].toLowerCase()} and ${names[1].toLowerCase()}.`;
  const extra = shared.length - 3;
  const listed = `${names[0].toLowerCase()}, ${names[1].toLowerCase()} and ${names[2].toLowerCase()}`;
  return extra > 0 ? `You both like ${listed}, and ${extra} more.` : `You both like ${listed}.`;
}

export function interestGate<T extends { shared: number }>(candidates: T[], minimum: number): {
  ready: T[];
  threshold: number;
  blockedByThreshold: number;
  emptyBecauseThreshold: boolean;
} {
  const threshold = Math.max(0, minimum);
  const ready = candidates.filter((item) => passesInterestThreshold(item.shared, threshold));
  return {
    ready,
    threshold,
    blockedByThreshold: candidates.length - ready.length,
    emptyBecauseThreshold: ready.length === 0 && candidates.length > 0 && threshold > 0,
  };
}
