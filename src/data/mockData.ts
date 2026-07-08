export interface Coordinates {
  lat: number;
  lng: number;
}

export interface LocationInfo {
  name: string;
  coords: Coordinates;
}

export type TransportMode = "walking" | "bike" | "car" | "metro" | "public_transport";

export type MoodCategory = "coffee" | "dinner" | "drinks" | "work" | "date" | "adventure" | "shopping";

export interface User {
  id: string;
  name: string;
  locationName: string;
  coords: Coordinates;
  budgetMin: number;
  budgetMax: number;
  transportMode: TransportMode;
  mood: MoodCategory;
  weight?: number;
  isExcluded?: boolean;
}

export interface Venue {
  id: string;
  name: string;
  coords: Coordinates;
  category: MoodCategory;
  averageCost: number; // in INR (₹)
  rating: number; // e.g. 4.5
  description: string;
  address: string;
  features: string[]; // e.g. ["quiet", "wifi", "good view", "lively"]
}

export interface TransitStation {
  id: string;
  name: string;
  coords: Coordinates;
  lines: string[]; // e.g. ["western", "metro_1", "central", "harbor"]
}

export interface TransitLine {
  id: string;
  name: string;
  color: string; // Hex color for mapping
  stations: string[]; // List of station IDs in order
}

export const MUMBAI_LOCATIONS: Record<string, LocationInfo> = {
  colaba: { name: "Colaba", coords: { lat: 18.9067, lng: 72.8147 } },
  fort: { name: "Fort", coords: { lat: 18.9348, lng: 72.8353 } },
  marine_lines: { name: "Marine Lines", coords: { lat: 18.9447, lng: 72.8244 } },
  malabar_hill: { name: "Malabar Hill", coords: { lat: 18.9548, lng: 72.7984 } },
  worli: { name: "Worli", coords: { lat: 19.0030, lng: 72.8174 } },
  lower_parel: { name: "Lower Parel", coords: { lat: 18.9953, lng: 72.8300 } },
  prabhadevi: { name: "Prabhadevi", coords: { lat: 19.0166, lng: 72.8295 } },
  dadar: { name: "Dadar", coords: { lat: 19.0178, lng: 72.8478 } },
  matunga: { name: "Matunga", coords: { lat: 19.0268, lng: 72.8493 } },
  sion: { name: "Sion", coords: { lat: 19.0390, lng: 72.8619 } },
  bandra: { name: "Bandra", coords: { lat: 19.0596, lng: 72.8295 } },
  khar: { name: "Khar", coords: { lat: 19.0700, lng: 72.8338 } },
  santacruz: { name: "Santacruz", coords: { lat: 19.0818, lng: 72.8412 } },
  juhu: { name: "Juhu", coords: { lat: 19.1075, lng: 72.8263 } },
  vile_parle: { name: "Vile Parle", coords: { lat: 19.0968, lng: 72.8438 } },
  andheri_west: { name: "Andheri West", coords: { lat: 19.1136, lng: 72.8697 } },
  lokhandwala: { name: "Lokhandwala", coords: { lat: 19.1308, lng: 72.8292 } },
  jogeshwari: { name: "Jogeshwari", coords: { lat: 19.1378, lng: 72.8498 } },
  goregaon: { name: "Goregaon", coords: { lat: 19.1550, lng: 72.8490 } },
  malad: { name: "Malad", coords: { lat: 19.1729, lng: 72.8365 } },
  kandivali: { name: "Kandivali", coords: { lat: 19.2025, lng: 72.8475 } },
  borivali: { name: "Borivali", coords: { lat: 19.2288, lng: 72.8541 } },
  kurla: { name: "Kurla", coords: { lat: 19.0726, lng: 72.8806 } },
  ghatkopar: { name: "Ghatkopar", coords: { lat: 19.0856, lng: 72.9082 } },
  chembur: { name: "Chembur", coords: { lat: 19.0622, lng: 72.8974 } },
  powai: { name: "Powai", coords: { lat: 19.1176, lng: 72.9060 } },
  vikhroli: { name: "Vikhroli", coords: { lat: 19.1112, lng: 72.9272 } },
  mulund: { name: "Mulund", coords: { lat: 19.1726, lng: 72.9565 } },
  thane: { name: "Thane", coords: { lat: 19.2183, lng: 72.9781 } },
  vashi: { name: "Vashi (Navi Mumbai)", coords: { lat: 19.0745, lng: 73.0039 } },
  nerul: { name: "Nerul (Navi Mumbai)", coords: { lat: 19.0330, lng: 73.0177 } },
  belapur: { name: "Belapur (Navi Mumbai)", coords: { lat: 19.0086, lng: 73.0247 } },
};

export const TRANSIT_STATIONS: TransitStation[] = [
  // Western Suburban Rail Line
  { id: "st_churchgate", name: "Churchgate Station", coords: { lat: 18.9322, lng: 72.8264 }, lines: ["western"] },
  { id: "st_marine_lines", name: "Marine Lines Station", coords: { lat: 18.9442, lng: 72.8236 }, lines: ["western"] },
  { id: "st_lower_parel", name: "Lower Parel Station", coords: { lat: 18.9950, lng: 72.8252 }, lines: ["western"] },
  { id: "st_dadar_w", name: "Dadar Western Station", coords: { lat: 19.0182, lng: 72.8431 }, lines: ["western", "central"] },
  { id: "st_bandra", name: "Bandra Railway Station", coords: { lat: 19.0617, lng: 72.8403 }, lines: ["western"] },
  { id: "st_santacruz", name: "Santacruz Station", coords: { lat: 19.0820, lng: 72.8420 }, lines: ["western"] },
  { id: "st_andheri_w", name: "Andheri Western Station", coords: { lat: 19.1197, lng: 72.8465 }, lines: ["western", "metro_1"] },
  { id: "st_borivali", name: "Borivali Railway Station", coords: { lat: 19.2294, lng: 72.8573 }, lines: ["western"] },

  // Central Suburban Rail Line
  { id: "st_cst", name: "CSMT Station", coords: { lat: 18.9400, lng: 72.8355 }, lines: ["central", "harbor"] },
  { id: "st_dadar_c", name: "Dadar Central Station", coords: { lat: 19.0175, lng: 72.8485 }, lines: ["central", "western"] },
  { id: "st_kurla", name: "Kurla Railway Station", coords: { lat: 19.0655, lng: 72.8895 }, lines: ["central", "harbor"] },
  { id: "st_ghatkopar_c", name: "Ghatkopar Central Station", coords: { lat: 19.0862, lng: 72.9080 }, lines: ["central", "metro_1"] },
  { id: "st_thane", name: "Thane Railway Station", coords: { lat: 19.2060, lng: 72.9745 }, lines: ["central"] },

  // Metro Line 1 (Versova - Andheri - Ghatkopar)
  { id: "st_versova", name: "Versova Metro Station", coords: { lat: 19.1290, lng: 72.8175 }, lines: ["metro_1"] },
  { id: "st_dn_nagar", name: "DN Nagar Metro Station", coords: { lat: 19.1250, lng: 72.8320 }, lines: ["metro_1"] },
  { id: "st_andheri_m", name: "Andheri Metro Station", coords: { lat: 19.1192, lng: 72.8472 }, lines: ["metro_1", "western"] },
  { id: "st_marol", name: "Marol Naka Metro Station", coords: { lat: 19.1120, lng: 72.8825 }, lines: ["metro_1"] },
  { id: "st_saki_naka", name: "Saki Naka Metro Station", coords: { lat: 19.1030, lng: 72.8880 }, lines: ["metro_1"] },
  { id: "st_ghatkopar_m", name: "Ghatkopar Metro Station", coords: { lat: 19.0858, lng: 72.9090 }, lines: ["metro_1", "central"] },

  // Harbor Suburban Rail Line
  { id: "st_vashi", name: "Vashi Station", coords: { lat: 19.0645, lng: 73.0015 }, lines: ["harbor"] },
  { id: "st_nerul", name: "Nerul Station", coords: { lat: 19.0322, lng: 73.0185 }, lines: ["harbor"] },
  { id: "st_belapur", name: "Belapur Station", coords: { lat: 19.0186, lng: 73.0402 }, lines: ["harbor"] },
];

export const TRANSIT_LINES: TransitLine[] = [
  {
    id: "western",
    name: "Western Suburban Railway",
    color: "#EF4444", // Red
    stations: [
      "st_churchgate",
      "st_marine_lines",
      "st_lower_parel",
      "st_dadar_w",
      "st_bandra",
      "st_santacruz",
      "st_andheri_w",
      "st_borivali",
    ],
  },
  {
    id: "central",
    name: "Central Suburban Railway",
    color: "#3B82F6", // Blue
    stations: [
      "st_cst",
      "st_dadar_c",
      "st_kurla",
      "st_ghatkopar_c",
      "st_thane",
    ],
  },
  {
    id: "metro_1",
    name: "Metro Line 1",
    color: "#6366F1", // Indigo
    stations: [
      "st_versova",
      "st_dn_nagar",
      "st_andheri_m",
      "st_marol",
      "st_saki_naka",
      "st_ghatkopar_m",
    ],
  },
  {
    id: "harbor",
    name: "Harbor Suburban Railway",
    color: "#10B981", // Emerald
    stations: [
      "st_cst",
      "st_kurla",
      "st_vashi",
      "st_nerul",
      "st_belapur",
    ],
  },
];

export const MOCK_VENUES: Venue[] = [
  // COFFEE
  {
    id: "v1",
    name: "Blue Tokai Coffee Roasters",
    coords: { lat: 19.0585, lng: 72.8305 }, // Bandra West (Near Bandra Stn)
    category: "coffee",
    averageCost: 450,
    rating: 4.6,
    description: "Specialty coffee roastery with quiet indoor work spaces and excellent single-origin brews.",
    address: "Perry Cross Road, Bandra West, Mumbai",
    features: ["quiet", "wifi", "indoor", "good for talking"],
  },
  {
    id: "v2",
    name: "Third Wave Coffee",
    coords: { lat: 19.1152, lng: 72.8682 }, // Andheri East (Near Andheri Stn)
    category: "coffee",
    averageCost: 400,
    rating: 4.4,
    description: "Contemporary coffee shop with large desks, high-speed internet, and artisanal baked goods.",
    address: "Lokhandwala Complex, Andheri West, Mumbai",
    features: ["wifi", "indoor", "charging ports"],
  },
  {
    id: "v3",
    name: "Subko Specialty Coffee Roasters",
    coords: { lat: 18.9940, lng: 72.8315 }, // Lower Parel (Near Lower Parel Stn)
    category: "coffee",
    averageCost: 650,
    rating: 4.8,
    description: "Reclaimed industrial loft space offering premier coffee flights and sourdough breads.",
    address: "Mathuradas Mill Compound, Lower Parel, Mumbai",
    features: ["premium design", "indoor", "wifi"],
  },
  {
    id: "v4",
    name: "Starbucks Reserve",
    coords: { lat: 18.9221, lng: 72.8328 }, // Fort (Near CSMT/Churchgate)
    category: "coffee",
    averageCost: 750,
    rating: 4.5,
    description: "High-end Reserve bar with premium micro-lot coffees, curated food pairings, and leather seating.",
    address: "Elphinstone Building, Horniman Circle, Fort, Mumbai",
    features: ["premium design", "indoor", "spacious"],
  },
  
  // DINNER
  {
    id: "v5",
    name: "The Sassy Spoon",
    coords: { lat: 19.1185, lng: 72.9082 }, // Powai (Near Marol/Ghatkopar)
    category: "dinner",
    averageCost: 1800,
    rating: 4.5,
    description: "Vibrant global dining restaurant with beautiful interiors and eclectic French-style decor.",
    address: "Hiranandani Gardens, Powai, Mumbai",
    features: ["lively", "premium design", "indoor"],
  },
  {
    id: "v6",
    name: "Bombay Canteen",
    coords: { lat: 18.9959, lng: 72.8288 }, // Lower Parel (Near Lower Parel Stn)
    category: "dinner",
    averageCost: 2200,
    rating: 4.7,
    description: "Award-winning restaurant serving modern Indian food in a recreated heritage bungalow setting.",
    address: "Kamala Mills, Lower Parel, Mumbai",
    features: ["lively", "music", "indoor", "premium design"],
  },
  {
    id: "v7",
    name: "Gajalee",
    coords: { lat: 19.1121, lng: 72.8590 }, // Vile Parle East (Near Andheri Stn)
    category: "dinner",
    averageCost: 1200,
    rating: 4.6,
    description: "Famous for coastal Maharashtrian seafood, serving fresh catch with traditional spices.",
    address: "Hanuman Road, Vile Parle East, Mumbai",
    features: ["family friendly", "indoor"],
  },
  {
    id: "v8",
    name: "Trishna",
    coords: { lat: 18.9302, lng: 72.8335 }, // Fort (Near CSMT/Churchgate)
    category: "dinner",
    averageCost: 1900,
    rating: 4.5,
    description: "World-renowned seafood restaurant serving butter garlic crab and traditional coastal cuisine.",
    address: "Sai Baba Marg, Kala Ghoda, Fort, Mumbai",
    features: ["indoor", "historic"],
  },

  // DRINKS
  {
    id: "v9",
    name: "Toit Brewery",
    coords: { lat: 19.0012, lng: 72.8270 }, // Lower Parel (Near Lower Parel Stn)
    category: "drinks",
    averageCost: 1500,
    rating: 4.4,
    description: "Craft microbrewery with industrial decor, serving fresh drafts and wood-fired pizzas.",
    address: "Mathuradas Mill Compound, Lower Parel, Mumbai",
    features: ["music", "lively", "beer garden", "outdoor"],
  },
  {
    id: "v10",
    name: "The Daily All Day",
    coords: { lat: 19.0570, lng: 72.8280 }, // Bandra (Near Bandra Stn)
    category: "drinks",
    averageCost: 1700,
    rating: 4.3,
    description: "Sleek monochrome cocktail bar known for progressive drinks and a lively weekend crowd.",
    address: "S.V. Road, Bandra West, Mumbai",
    features: ["music", "outdoor", "cocktails"],
  },
  {
    id: "v11",
    name: "British Brewing Company",
    coords: { lat: 19.0735, lng: 73.0012 }, // Vashi (Near Vashi Stn)
    category: "drinks",
    averageCost: 1300,
    rating: 4.2,
    description: "English pub-style tavern with a large selection of imports, sports screens, and comforting bar bites.",
    address: "Inorbit Mall, Vashi, Navi Mumbai",
    features: ["music", "sports screening", "indoor"],
  },

  // WORK SESSION
  {
    id: "v12",
    name: "Social - Powai",
    coords: { lat: 19.1170, lng: 72.9075 }, // Powai (Near Saki Naka)
    category: "work",
    averageCost: 800,
    rating: 4.3,
    description: "Co-working space by day, buzzing bar by night. Equipped with office amenities and fast internet.",
    address: "Central Avenue, Hiranandani Gardens, Powai, Mumbai",
    features: ["wifi", "charging ports", "lively", "large tables"],
  },
  {
    id: "v13",
    name: "Dosti House - US Consulate Library",
    coords: { lat: 19.0620, lng: 72.8625 }, // BKC (Near Bandra/Kurla Stn)
    category: "work",
    averageCost: 100,
    rating: 4.6,
    description: "Ultra-quiet public research library with private desks, rich archives, and focus zones.",
    address: "G-Block, Bandra Kurla Complex, Mumbai",
    features: ["quiet", "wifi", "indoor", "academic"],
  },
  {
    id: "v14",
    name: "The Board Game Co",
    coords: { lat: 19.0205, lng: 72.8465 }, // Dadar (Near Dadar Stn)
    category: "work",
    averageCost: 350,
    rating: 4.5,
    description: "A creative environment containing charging hubs, quiet corners, and library shelves.",
    address: "Dadar West, Mumbai",
    features: ["quiet", "wifi", "games"],
  },

  // DATE
  {
    id: "v15",
    name: "Olive Bar & Kitchen",
    coords: { lat: 19.0682, lng: 72.8252 }, // Khar (Near Bandra/Santacruz)
    category: "date",
    averageCost: 2800,
    rating: 4.6,
    description: "Rustic Mediterranean villa setting, soft candles, white gravel path, and exceptional European food.",
    address: "Union Park, Khar West, Mumbai",
    features: ["outdoor", "romantic", "premium design", "quiet"],
  },
  {
    id: "v16",
    name: "Bayview Cafe",
    coords: { lat: 18.9185, lng: 72.8340 }, // Colaba (Near CSMT/Churchgate)
    category: "date",
    averageCost: 950,
    rating: 4.2,
    description: "Rooftop eatery overlooking the harbor, perfect for sunsets and conversations.",
    address: "Hotel Harbour View, Colaba, Mumbai",
    features: ["good view", "outdoor", "budget friendly"],
  },
  {
    id: "v17",
    name: "Cecconi's Soho House",
    coords: { lat: 19.1035, lng: 72.8248 }, // Juhu (Near DN Nagar Metro)
    category: "date",
    averageCost: 3500,
    rating: 4.7,
    description: "Exquisite beach-facing Italian restaurant with plush seating and candlelit tables.",
    address: "Soho House, Juhu Tara Road, Santacruz West, Mumbai",
    features: ["good view", "romantic", "indoor", "premium design"],
  },

  // ADVENTURE
  {
    id: "v18",
    name: "Cluego Escape Rooms",
    coords: { lat: 19.0610, lng: 72.8330 }, // Bandra West (Near Bandra Stn)
    category: "adventure",
    averageCost: 900,
    rating: 4.7,
    description: "Immersive escape rooms with puzzles, interactive set pieces, and cooperative team challenges.",
    address: "Bandra West, Mumbai",
    features: ["active", "indoor", "group friendly"],
  },
  {
    id: "v19",
    name: "Smaaash",
    coords: { lat: 18.9972, lng: 72.8278 }, // Lower Parel (Near Lower Parel Stn)
    category: "adventure",
    averageCost: 1200,
    rating: 4.3,
    description: "Entertainment arena featuring virtual reality games, bowling, simulator cricket, and arcade.",
    address: "Gate 4, Kamala Mills, Lower Parel, Mumbai",
    features: ["active", "indoor", "loud", "group friendly"],
  },

  // SHOPPING
  {
    id: "v20",
    name: "Phoenix Palladium Mall",
    coords: { lat: 18.9935, lng: 72.8242 }, // Lower Parel (Near Lower Parel Stn)
    category: "shopping",
    averageCost: 1500,
    rating: 4.6,
    description: "Luxurious shopping destination housing international brands, gourmet grocers, and multi-cuisine hubs.",
    address: "Senapati Bapat Marg, Lower Parel, Mumbai",
    features: ["spacious", "indoor", "air conditioning"],
  },
  {
    id: "v21",
    name: "Linking Road Shopping District",
    coords: { lat: 19.0645, lng: 72.8360 }, // Bandra West (Near Bandra Stn)
    category: "shopping",
    averageCost: 500,
    rating: 4.2,
    description: "Vibrant shopping stretch featuring boutique clothing, artisanal craft shops, and street markets.",
    address: "Linking Road, Bandra West, Mumbai",
    features: ["active", "outdoor", "budget friendly"],
  },
  {
    id: "v22",
    name: "Inorbit Mall Malad",
    coords: { lat: 19.1729, lng: 72.8365 }, // Malad (Near Borivali/Goregaon)
    category: "shopping",
    averageCost: 1000,
    rating: 4.4,
    description: "Spacious mall with department stores, dining court, and recreational zones.",
    address: "Link Road, Malad West, Mumbai",
    features: ["indoor", "air conditioning", "family friendly"],
  }
];

export const MOCK_USERS_TEMPLATES: Record<string, User[]> = {
  trio: [
    {
      id: "u1",
      name: "Arjun",
      locationName: "Andheri West",
      coords: MUMBAI_LOCATIONS.andheri_west.coords,
      budgetMin: 200,
      budgetMax: 1000,
      transportMode: "metro",
      mood: "coffee",
    },
    {
      id: "u2",
      name: "Priya",
      locationName: "Bandra",
      coords: MUMBAI_LOCATIONS.bandra.coords,
      budgetMin: 500,
      budgetMax: 2000,
      transportMode: "car",
      mood: "coffee",
    },
    {
      id: "u3",
      name: "Rahul",
      locationName: "Vashi (Navi Mumbai)",
      coords: MUMBAI_LOCATIONS.vashi.coords,
      budgetMin: 300,
      budgetMax: 800,
      transportMode: "public_transport",
      mood: "coffee",
    },
  ],
  five_friends: [
    {
      id: "u1",
      name: "Arjun",
      locationName: "Andheri West",
      coords: MUMBAI_LOCATIONS.andheri_west.coords,
      budgetMin: 200,
      budgetMax: 800,
      transportMode: "metro",
      mood: "drinks",
    },
    {
      id: "u2",
      name: "Rahul",
      locationName: "Vashi (Navi Mumbai)",
      coords: MUMBAI_LOCATIONS.vashi.coords,
      budgetMin: 400,
      budgetMax: 1200,
      transportMode: "public_transport",
      mood: "drinks",
    },
    {
      id: "u3",
      name: "Priya",
      locationName: "Bandra",
      coords: MUMBAI_LOCATIONS.bandra.coords,
      budgetMin: 1000,
      budgetMax: 3000,
      transportMode: "car",
      mood: "drinks",
    },
    {
      id: "u4",
      name: "Karan",
      locationName: "Dadar",
      coords: MUMBAI_LOCATIONS.dadar.coords,
      budgetMin: 300,
      budgetMax: 1000,
      transportMode: "bike",
      mood: "drinks",
    },
    {
      id: "u5",
      name: "Neha",
      locationName: "Thane",
      coords: MUMBAI_LOCATIONS.thane.coords,
      budgetMin: 200,
      budgetMax: 700,
      transportMode: "metro",
      mood: "drinks",
    },
  ],
};
