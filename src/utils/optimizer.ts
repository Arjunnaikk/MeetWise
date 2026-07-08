import { Coordinates, User, Venue, TransportMode, MoodCategory } from "../data/mockData";

// Calculate distance between two coordinates in kilometers using Haversine formula
export function calculateDistance(coords1: Coordinates, coords2: Coordinates): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((coords2.lat - coords1.lat) * Math.PI) / 180;
  const dLng = ((coords2.lng - coords1.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((coords1.lat * Math.PI) / 180) *
      Math.cos((coords2.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Get travel speed in km/h and overhead time in minutes for each transport mode
export function getTransportMetrics(mode: TransportMode): { speed: number; overhead: number } {
  switch (mode) {
    case "walking":
      return { speed: 5, overhead: 0 };
    case "bike":
      return { speed: 18, overhead: 2 };
    case "car":
      return { speed: 25, overhead: 8 }; // Accounts for urban traffic
    case "metro":
      return { speed: 35, overhead: 6 }; // Accounts for station entry
    case "public_transport":
      return { speed: 15, overhead: 7 }; // Accounts for bus waiting
  }
}

export interface RouteSegment {
  mode: TransportMode;
  fromName: string;
  toName: string;
  distanceKm: number;
  timeMinutes: number;
  pathCoords: Coordinates[];
}

export interface TravelBreakdown {
  totalTimeMinutes: number;
  totalDistanceKm: number;
  segments: RouteSegment[];
}

export interface VenueRecommendation {
  venue: Venue;
  userMetrics: {
    userId: string;
    userName: string;
    distanceKm: number;
    timeMinutes: number;
    route: TravelBreakdown;
  }[];
  averageTravelTime: number;
  maxTravelTime: number;
  minTravelTime: number;
  fairnessScore: number;
  budgetScore: number;
  moodScore: number;
  ratingScore: number;
  finalScore: number;
}

// 1. Live Geocoding helper
export async function geocodeAddress(query: string): Promise<{ name: string; lat: number; lng: number }[]> {
  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error("Failed to geocode query");
    return await res.json();
  } catch (error) {
    console.error("Geocoding error:", error);
    return [];
  }
}

// 2. Live Venue fetcher
export async function fetchNearbyVenues(
  coords: Coordinates,
  category: MoodCategory | "all" = "all"
): Promise<Venue[]> {
  try {
    const res = await fetch(`/api/venues?lat=${coords.lat}&lng=${coords.lng}&category=${category}`);
    if (!res.ok) throw new Error("Failed to fetch venues");
    return await res.json();
  } catch (error) {
    console.error("Fetch venues error:", error);
    return [];
  }
}

// 3. Live Route Calculator helper (calling backend OSRM proxy)
export async function fetchLiveRoute(
  from: Coordinates,
  to: Coordinates,
  mode: TransportMode
): Promise<TravelBreakdown> {
  try {
    const res = await fetch(
      `/api/route?fromLat=${from.lat}&fromLng=${from.lng}&toLat=${to.lat}&toLng=${to.lng}&t=${Date.now()}`,
      { cache: "no-store" }
    );
    if (!res.ok) throw new Error("Failed to route");
    const data = await res.json();

    const roadDistanceKm = data.distanceKm;
    const drivingDurationMin = data.durationMinutes;
    const pathCoords = data.pathCoords;

    // We adjust duration client-side if the mode is not driving (car)
    let finalTimeMinutes = drivingDurationMin;
    const { speed, overhead } = getTransportMetrics(mode);

    if (mode === "walking") {
      finalTimeMinutes = (roadDistanceKm / speed) * 60;
    } else if (mode === "bike") {
      finalTimeMinutes = (roadDistanceKm / speed) * 60 + overhead;
    } else if (mode === "metro" || mode === "public_transport") {
      // Simulate transit schedule overhead
      finalTimeMinutes = (roadDistanceKm / speed) * 60 + overhead;
    }

    finalTimeMinutes = Math.round(finalTimeMinutes * 10) / 10;

    return {
      totalTimeMinutes: finalTimeMinutes,
      totalDistanceKm: roadDistanceKm,
      segments: [
        {
          mode,
          fromName: "Origin",
          toName: "Destination",
          distanceKm: roadDistanceKm,
          timeMinutes: finalTimeMinutes,
          pathCoords,
        },
      ],
    };
  } catch (error) {
    // Fallback to straight-line distance if API fails
    const straightDist = calculateDistance(from, to) * 1.35;
    const { speed, overhead } = getTransportMetrics(mode);
    const estMinutes = Math.round(((straightDist / speed) * 60 + overhead) * 10) / 10;
    return {
      totalTimeMinutes: estMinutes,
      totalDistanceKm: Math.round(straightDist * 100) / 100,
      segments: [
        {
          mode,
          fromName: "Origin",
          toName: "Destination",
          distanceKm: Math.round(straightDist * 100) / 100,
          timeMinutes: estMinutes,
          pathCoords: [from, to],
        },
      ],
    };
  }
}

// Compute geographic midpoint by minimizing maximum straight-line travel times
export function findOptimalMidpoint(users: User[]): Coordinates {
  const activeUsers = users.filter((u) => !u.isExcluded);
  const evaluationUsers = activeUsers.length > 0 ? activeUsers : users;

  if (evaluationUsers.length === 0) {
    return { lat: 19.0760, lng: 72.8777 }; // Default Mumbai center
  }

  let sumLat = 0;
  let sumLng = 0;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  evaluationUsers.forEach((user) => {
    sumLat += user.coords.lat;
    sumLng += user.coords.lng;
    
    if (user.coords.lat < minLat) minLat = user.coords.lat;
    if (user.coords.lat > maxLat) maxLat = user.coords.lat;
    if (user.coords.lng < minLng) minLng = user.coords.lng;
    if (user.coords.lng > maxLng) maxLng = user.coords.lng;
  });

  const centroid = { lat: sumLat / evaluationUsers.length, lng: sumLng / evaluationUsers.length };

  const latDiff = maxLat - minLat || 0.05;
  const lngDiff = maxLng - minLng || 0.05;
  
  const startLat = minLat - latDiff * 0.1;
  const endLat = maxLat + latDiff * 0.1;
  const startLng = minLng - lngDiff * 0.1;
  const endLng = maxLng + lngDiff * 0.1;

  let optimalCoords = centroid;
  let minMaxTime = Infinity;

  const steps = 15;
  for (let i = 0; i <= steps; i++) {
    const lat = startLat + (endLat - startLat) * (i / steps);
    for (let j = 0; j <= steps; j++) {
      const lng = startLng + (endLng - startLng) * (j / steps);
      const testPoint = { lat, lng };

      let maxTimeForPoint = 0;
      evaluationUsers.forEach((user) => {
        const dist = calculateDistance(user.coords, testPoint) * 1.3;
        const { speed, overhead } = getTransportMetrics(user.transportMode);
        const userWeight = user.weight !== undefined ? user.weight : 1.0;
        const estTime = ((dist / speed) * 60 + overhead) * userWeight;
        if (estTime > maxTimeForPoint) {
          maxTimeForPoint = estTime;
        }
      });

      if (maxTimeForPoint < minMaxTime) {
        minMaxTime = maxTimeForPoint;
        optimalCoords = testPoint;
      }
    }
  }

  return optimalCoords;
}

// Compute straight-line estimates for initial screening
export function scoreVenueEstimate(
  users: User[],
  venue: Venue,
  activeMood: MoodCategory | "all"
): Omit<VenueRecommendation, "userMetrics"> & { userMetricsEstimate: any[] } {
  const userMetricsEstimate = users.map((user) => {
    const straightDist = calculateDistance(user.coords, venue.coords) * 1.35;
    const { speed, overhead } = getTransportMetrics(user.transportMode);
    const estTime = Math.round(((straightDist / speed) * 60 + overhead) * 10) / 10;
    return {
      userId: user.id,
      userName: user.name,
      distanceKm: Math.round(straightDist * 100) / 100,
      timeMinutes: estTime,
    };
  });

  const travelTimes = userMetricsEstimate.map((m) => m.timeMinutes);
  const maxTravelTime = Math.max(...travelTimes);
  const minTravelTime = Math.min(...travelTimes);
  const averageTravelTime = travelTimes.reduce((a, b) => a + b, 0) / users.length;

  const timeDisparity = maxTravelTime - minTravelTime;
  let distanceScore = 100 - (maxTravelTime * 0.7) - (timeDisparity * 1.2);
  distanceScore = Math.max(10, Math.min(100, distanceScore));

  let totalBudgetScore = 0;
  users.forEach((user) => {
    const cost = venue.averageCost;
    if (cost >= user.budgetMin && cost <= user.budgetMax) {
      totalBudgetScore += 100;
    } else if (cost < user.budgetMin) {
      const diff = user.budgetMin - cost;
      totalBudgetScore += Math.max(60, 100 - (diff / 15));
    } else {
      const diff = cost - user.budgetMax;
      totalBudgetScore += Math.max(0, 100 - (diff / 4));
    }
  });
  const budgetScore = totalBudgetScore / users.length;

  let moodScore = 0;
  if (activeMood !== "all") {
    moodScore = venue.category === activeMood ? 100 : 15;
  } else {
    let matchingUsers = 0;
    users.forEach((user) => {
      if (venue.category === user.mood) {
        matchingUsers++;
      }
    });
    moodScore = users.length > 0 ? (matchingUsers / users.length) * 80 + 20 : 50;
  }

  const ratingScore = venue.rating * 20;

  const finalScore = Math.round(
    0.4 * distanceScore +
    0.3 * budgetScore +
    0.2 * moodScore +
    0.1 * ratingScore
  );

  return {
    venue,
    userMetricsEstimate,
    averageTravelTime: Math.round(averageTravelTime * 10) / 10,
    maxTravelTime: Math.round(maxTravelTime * 10) / 10,
    minTravelTime: Math.round(minTravelTime * 10) / 10,
    fairnessScore: Math.round(distanceScore),
    budgetScore: Math.round(budgetScore),
    moodScore: Math.round(moodScore),
    ratingScore: Math.round(ratingScore),
    finalScore,
  };
}

// Add support for local station proximity checks if centered in Mumbai
import { TransitStation, TRANSIT_STATIONS } from "../data/mockData";

export function findClosestStation(coords: Coordinates): TransitStation {
  let closest = TRANSIT_STATIONS[0];
  let minDist = Infinity;

  TRANSIT_STATIONS.forEach((station) => {
    const dist = calculateDistance(coords, station.coords);
    if (dist < minDist) {
      minDist = dist;
      closest = station;
    }
  });

  return closest;
}
