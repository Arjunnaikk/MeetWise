import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");

  if (!q) {
    return NextResponse.json({ error: "Query parameter 'q' is required" }, { status: 400 });
  }

  // Resilient failover chain of public Nominatim mirrors
  const endpoints = [
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=5`,
    `https://nominatim.openstreetmap.de/search?q=${encodeURIComponent(q)}&format=json&limit=5`,
    `https://nominatim.openstreetmap.fr/search?q=${encodeURIComponent(q)}&format=json&limit=5`
  ];

  let lastError = null;

  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "MeetWiseGroupDecisionEngine/1.1 (contact: naika_meetwise_admin@gmail.com; academic student project)",
          "Accept": "application/json",
          "Referer": "https://meetwise-decision-planner.vercel.app"
        },
        next: { revalidate: 3600 } // Cache geocode coordinates for 1 hour
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const results = data.map((item: any) => ({
            name: item.display_name,
            lat: parseFloat(item.lat),
            lng: parseFloat(item.lon),
          }));
          return NextResponse.json(results);
        }
      } else {
        console.warn(`Geocode mirror ${url} failed with status ${res.status}`);
      }
    } catch (err: any) {
      lastError = err;
      console.warn(`Geocode mirror ${url} threw error:`, err.message);
    }
  }

  return NextResponse.json(
    { error: lastError?.message || "Geocoding service unavailable (mirrors rate limited or blocked)" },
    { status: 502 }
  );
}
