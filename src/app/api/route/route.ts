import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const fromLat = searchParams.get("fromLat");
  const fromLng = searchParams.get("fromLng");
  const toLat = searchParams.get("toLat");
  const toLng = searchParams.get("toLng");

  if (!fromLat || !fromLng || !toLat || !toLng) {
    return NextResponse.json(
      { error: "Parameters fromLat, fromLng, toLat, and toLng are required" },
      { status: 400 }
    );
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { cache: "no-store" });

    if (!res.ok) {
      throw new Error(`OSRM router returned status ${res.status}`);
    }

    const data = await res.json();
    const routes = data.routes || [];

    if (routes.length === 0) {
      return NextResponse.json({ error: "No route found between these points" }, { status: 404 });
    }

    const route = routes[0];
    const distanceKm = route.distance / 1000;
    const durationMinutes = route.duration / 60;
    const geojsonCoords = route.geometry?.coordinates || [];

    // Map geojson coordinates [lng, lat] to our Coordinates structure { lat, lng }
    const pathCoords = geojsonCoords.map(([lng, lat]: [number, number]) => ({
      lat,
      lng,
    }));

    return NextResponse.json({
      distanceKm: Math.round(distanceKm * 100) / 100,
      durationMinutes: Math.round(durationMinutes * 10) / 10,
      pathCoords: pathCoords.length > 0 ? pathCoords : [{ lat: parseFloat(fromLat), lng: parseFloat(fromLng) }, { lat: parseFloat(toLat), lng: parseFloat(toLng) }],
    });
  } catch (error: any) {
    console.error("Route API error:", error);
    return NextResponse.json({ error: error.message || "Failed to calculate road route" }, { status: 500 });
  }
}
