import { NextResponse } from "next/server";
import { getCachedData, setCachedData } from "../../../utils/cache";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = searchParams.get("lat");
  const lng = searchParams.get("lng");
  const category = searchParams.get("category") || "all";

  if (!lat || !lng) {
    return NextResponse.json({ error: "Parameters 'lat' and 'lng' are required" }, { status: 400 });
  }

  // Optimize coordinates to a 3-decimal place grid (approx. 110m accuracy) to maximize cache hit rates
  const gridLat = Math.round(parseFloat(lat) * 1000) / 1000;
  const gridLng = Math.round(parseFloat(lng) * 1000) / 1000;
  const cacheKey = `venues:${gridLat}:${gridLng}:${category}`;

  try {
    const cachedVenues = await getCachedData(cacheKey);
    if (cachedVenues) {
      return NextResponse.json(cachedVenues);
    }
  } catch (err) {
    console.error("Cache query failed:", err);
  }

  // Use nwr (node-way-relation) instead of just node, as pubs, offices, parks, cinemas and malls 
  // are almost always mapped as ways or relations in OpenStreetMap.
  let amenityFilter = "";
  if (category === "coffee") {
    amenityFilter = 'nwr["amenity"="cafe"]';
  } else if (category === "dinner") {
    amenityFilter = 'nwr["amenity"~"restaurant|food_court"]';
  } else if (category === "drinks") {
    amenityFilter = 'nwr["amenity"~"pub|bar|nightclub"]';
  } else if (category === "work") {
    amenityFilter = 'nwr["office"="coworking"]; nwr["amenity"~"library|cafe"]';
  } else if (category === "date") {
    amenityFilter = 'nwr["amenity"="restaurant"]';
  } else if (category === "adventure") {
    amenityFilter = 'nwr["amenity"~"cinema|theatre"]; nwr["leisure"~"escape_game|sports_centre|playground|amusement_arcade|park"]';
  } else if (category === "shopping") {
    amenityFilter = 'nwr["shop"~"mall|department_store|supermarket|clothes|convenience"]';
  } else {
    amenityFilter = 'nwr["amenity"~"cafe|restaurant|pub|bar"]';
  }

  const radius = 3000; // Expanded to 3 km search radius to ensure less dense categories get candidates
  // Use out center to generate latitude and longitude centroids for ways and relations
  const query = `[out:json][timeout:25];(${amenityFilter.split(";").map(f => `${f.trim()}(around:${radius},${lat},${lng});`).join("\n")});out center 25;`;

  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter"
  ];

  let lastError = null;

  for (const baseUrl of endpoints) {
    try {
      const url = `${baseUrl}?data=${encodeURIComponent(query)}`;
      const res = await fetch(url, {
        headers: {
          "User-Agent": "MeetWiseGroupDecisionEngine/1.1 (contact: naika_meetwise_admin@gmail.com; academic project)",
        },
      });

      if (res.ok) {
        const data = await res.json();
        const elements = data.elements || [];

        // Map Overpass elements to our Venue interface
        const venues = elements
          .filter((el: any) => el.tags && el.tags.name)
          .map((el: any) => {
            const tags = el.tags;
            const name = tags.name;
            
            // Resolve coordinates: nodes use el.lat/el.lon; ways and relations use el.center.lat/el.center.lon
            const itemLat = el.lat !== undefined ? el.lat : el.center?.lat;
            const itemLng = el.lon !== undefined ? el.lon : el.center?.lon;

            // Skip elements that don't have coordinates parsed
            if (itemLat === undefined || itemLng === undefined) return null;

            let venueCat = category;
            if (category === "all" || category === "date") {
              if (tags.amenity === "cafe") venueCat = "coffee";
              else if (tags.amenity === "restaurant") venueCat = "dinner";
              else if (tags.amenity === "pub" || tags.amenity === "bar") venueCat = "drinks";
              else venueCat = "dinner";
            }

            let cost = 500;
            if (venueCat === "coffee") cost = 300 + (el.id % 4) * 100;
            else if (venueCat === "dinner") cost = 800 + (el.id % 8) * 200;
            else if (venueCat === "drinks") cost = 1000 + (el.id % 6) * 250;
            else if (venueCat === "work") cost = 150 + (el.id % 3) * 100;
            else if (venueCat === "adventure") cost = 500 + (el.id % 5) * 150;
            else if (venueCat === "shopping") cost = 600 + (el.id % 10) * 150;

            if (tags.price_level) {
              const pl = parseInt(tags.price_level, 10);
              cost = pl === 1 ? 300 : pl === 2 ? 700 : pl === 3 ? 1500 : 2500;
            }

            const rating = Math.round((4.0 + (el.id % 10) * 0.1) * 10) / 10;

            const street = tags["addr:street"] || "";
            const houseNumber = tags["addr:housenumber"] || "";
            const suburb = tags["addr:suburb"] || tags["addr:neighbourhood"] || "";
            const city = tags["addr:city"] || "";
            const address = [houseNumber, street, suburb, city].filter(Boolean).join(", ") || "Near computed midpoint";

            const cuisine = tags.cuisine ? `Serving ${tags.cuisine} cuisines.` : "";
            const wifi = tags.wifi === "yes" || tags.internet_access === "wlan" ? "Equipped with high speed wifi." : "";
            const description = tags.description || [cuisine, wifi, `A local ${venueCat} spot. Ready for coordination.`].filter(Boolean).join(" ");

            const features = ["indoor"];
            if (tags.wifi === "yes" || tags.internet_access === "wlan") features.push("wifi");
            if (tags.outdoor_seating === "yes") features.push("outdoor");
            if (tags.cuisine) features.push(tags.cuisine.split(";")[0]);
            if (rating >= 4.5) features.push("premium design");
            if (el.id % 3 === 0) features.push("quiet");

            return {
              id: `osm-${el.id}`,
              name,
              coords: { lat: itemLat, lng: itemLng },
              category: venueCat,
              averageCost: cost,
              rating,
              description,
              address,
              features,
            };
          })
          .filter(Boolean); // Clear skipped elements

        const slicedVenues = venues.slice(0, 15);
        
        // Cache parsed results for 2 hours to avoid Overpass rate limit blocks
        try {
          await setCachedData(cacheKey, slicedVenues, 7200);
        } catch (cacheErr) {
          console.error("Cache store failed:", cacheErr);
        }

        return NextResponse.json(slicedVenues);
      } else {
        console.warn(`Venues mirror ${baseUrl} failed with status ${res.status}`);
      }
    } catch (err: any) {
      lastError = err;
      console.warn(`Venues mirror ${baseUrl} threw error:`, err.message);
    }
  }

  return NextResponse.json(
    { error: lastError?.message || "Venues service unavailable (all Overpass mirrors overloaded/failed)" },
    { status: 502 }
  );
}
