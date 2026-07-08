"use client";

import { useEffect, useRef, useState } from "react";
import { Coordinates, User, Venue } from "../data/mockData";
import { Waypoints, MapPin, Navigation, Info } from "lucide-react";
import "leaflet/dist/leaflet.css";

const METRO_PATHS: Record<string, [number, number][]> = {
  yellow: [
    [19.2680, 72.8568], // Dahisar E
    [19.2630, 72.8465], // Anand Nagar
    [19.2568, 72.8443], // Kandarpada
    [19.2510, 72.8410], // Mandapeshwar
    [19.2435, 72.8390], // Eksar
    [19.2290, 72.8360], // Borivali W
    [19.2155, 72.8348], // Shimpoli
    [19.2025, 72.8340], // Kandivali W
    [19.1868, 72.8340], // Malad W
    [19.1750, 72.8345], // Lower Malad
    [19.1628, 72.8358], // Goregaon W
    [19.1465, 72.8375], // Oshiwara
    [19.1350, 72.8335], // Lower Oshiwara
    [19.1215, 72.8315]  // Andheri W
  ],
  red: [
    [19.2885, 72.8680], // Kashigaon
    [19.2780, 72.8625], // Miragaon
    [19.2680, 72.8568], // Dahisar E (Interchange)
    [19.2560, 72.8585], // Ovaripada
    [19.2295, 72.8605], // Rashtriya Udyan
    [19.2195, 72.8625], // Magathane
    [19.2050, 72.8655], // Akurli
    [19.1830, 72.8688], // Kurar
    [19.1690, 72.8710], // Dindoshi
    [19.1585, 72.8722], // Aarey
    [19.1528, 72.8732], // Goregaon E
    [19.1360, 72.8725], // Jogeshwari E
    [19.1255, 72.8708], // Mogra
    [19.1170, 72.8690]  // Gundavali
  ],
  blue: [
    [19.1314, 72.8162], // Versova
    [19.1245, 72.8255], // D.N. Nagar (Interchange)
    [19.1215, 72.8362], // Azad Nagar
    [19.1195, 72.8468], // Andheri Metro
    [19.1160, 72.8565], // WEH
    [19.1118, 72.8615], // Chakala JB Nagar
    [19.1105, 72.8690], // Airport Road
    [19.1100, 72.8738], // Marol Naka (Interchange)
    [19.1028, 72.8872], // Saki Naka
    [19.0980, 72.8995], // Asalpha
    [19.0982, 72.9090]  // Jagruti Nagar
  ],
  aqua: [
    [19.1228, 72.8820], // SEEPZ
    [19.1188, 72.8770], // MIDC Andheri
    [19.1100, 72.8738], // Marol Naka
    [19.0965, 72.8745], // CSMI Airport T2
    [19.0995, 72.8605], // Sahar Road
    [19.0905, 72.8540], // CSMI Airport T1
    [19.0790, 72.8430], // Santacruz
    [19.0545, 72.8440]  // Bandra Colony
  ]
};

const getMetroLineName = (locationName: string): "yellow" | "red" | "blue" | "aqua" | null => {
  const name = locationName.toLowerCase();
  if (name.includes("bandra") || name.includes("santacruz") || name.includes("airport") || name.includes("seepz") || name.includes("midc")) {
    return "aqua";
  }
  if (name.includes("versova") || name.includes("dn nagar") || name.includes("jagruti") || name.includes("asalpha") || name.includes("saki") || name.includes("chakala") || name.includes("marol")) {
    return "blue";
  }
  if (name.includes("andheri west") || name.includes("borivali") || name.includes("kandivali") || name.includes("malad") || name.includes("oshiwara") || name.includes("eksar")) {
    return "yellow";
  }
  if (name.includes("andheri east") || name.includes("goregaon east") || name.includes("dahisar") || name.includes("aarey") || name.includes("jogeshwari") || name.includes("gundavali")) {
    return "red";
  }
  if (name.includes("vashi")) {
    return "blue";
  }
  return "yellow"; // default fallback
};

interface InteractiveMapProps {
  users: User[];
  venues: Venue[];
  selectedVenue: Venue | null;
  optimalMidpoint: Coordinates;
  onSelectVenue: (venue: Venue) => void;
  userMetricsBreakdown?: any[];
}

export default function InteractiveMap({
  users,
  venues,
  selectedVenue,
  optimalMidpoint,
  onSelectVenue,
  userMetricsBreakdown = [],
}: InteractiveMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any>(null);
  const routesRef = useRef<any>(null);
  const [L, setL] = useState<any>(null);

  // 1. Load Leaflet dynamically on mount (Client-only)
  useEffect(() => {
    if (typeof window === "undefined" || !mapContainerRef.current) return;

    import("leaflet").then((leafletModule) => {
      const leaflet = leafletModule.default;
      setL(leaflet);

      if (!mapRef.current && mapContainerRef.current) {
        // Determine initial theme
        const isDark = document.documentElement.classList.contains("dark");
        const initialTileUrl = isDark
          ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          : "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";

        const map = leaflet.map(mapContainerRef.current, {
          zoomControl: true,
          attributionControl: true,
        }).setView([optimalMidpoint.lat, optimalMidpoint.lng], 13);

        const tileLayer = leaflet.tileLayer(initialTileUrl, {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
          maxZoom: 19,
        }).addTo(map);

        mapRef.current = map;
        (map as any)._tileLayer = tileLayer;
        markersRef.current = leaflet.layerGroup().addTo(map);
        routesRef.current = leaflet.layerGroup().addTo(map);
      }
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // 2. Listen to dark/light theme changes to update tiles
  useEffect(() => {
    if (!mapRef.current) return;

    const observer = new MutationObserver(() => {
      if (!mapRef.current) return;
      const isDark = document.documentElement.classList.contains("dark");
      const tileUrl = isDark
        ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        : "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";

      const map = mapRef.current as any;
      if (map._tileLayer) {
        map._tileLayer.setUrl(tileUrl);
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  // 3. Update Markers & Polylines when coordinates or selection shifts
  useEffect(() => {
    if (!L || !mapRef.current || !markersRef.current || !routesRef.current) return;

    const map = mapRef.current;
    const markersGroup = markersRef.current;
    const routesGroup = routesRef.current;

    // Clear previous plots
    markersGroup.clearLayers();
    routesGroup.clearLayers();

    const bounds: any[] = [];

    // Draw User markers
    users.forEach((user) => {
      const userIcon = L.divIcon({
        html: `<div class="flex flex-col items-center">
                 <div class="bg-card dark:bg-zinc-900 border border-primary px-1.5 py-0.5 rounded text-[8px] font-mono font-bold tracking-wider text-primary shadow-md text-center whitespace-nowrap">
                   ${user.name.toUpperCase()}
                 </div>
                 <div class="w-3 h-3 rounded-full bg-primary border-2 border-white dark:border-zinc-950 mt-1 shadow-md"></div>
               </div>`,
        className: "custom-user-marker-icon",
        iconSize: [80, 45],
        iconAnchor: [40, 40],
      });

      L.marker([user.coords.lat, user.coords.lng], { icon: userIcon }).addTo(markersGroup);
      bounds.push([user.coords.lat, user.coords.lng]);
    });

    // Draw Venue markers
    venues.forEach((venue) => {
      const isSelected = selectedVenue?.id === venue.id;
      const venueIcon = L.divIcon({
        html: `<div class="flex flex-col items-center select-none">
                 <div class="px-1.5 py-0.5 rounded text-[7px] font-mono border text-center shadow-md whitespace-nowrap transition-all duration-200 ${
                   isSelected
                     ? "bg-emerald-500 border-emerald-600 text-white font-bold scale-105"
                     : "bg-card dark:bg-zinc-900 border-border text-foreground opacity-80 scale-95"
                 }">
                   ${venue.name.length > 10 ? `${venue.name.substring(0, 8)}..` : venue.name}
                 </div>
                 <div class="w-2.5 h-2.5 rounded-full ${
                   isSelected
                     ? "bg-emerald-500 border-2 border-white dark:border-zinc-950 scale-125"
                     : "bg-emerald-600 dark:bg-emerald-500 border border-white dark:border-zinc-950"
                 } mt-1 shadow-md"></div>
               </div>`,
        className: "custom-venue-marker-icon",
        iconSize: [100, 45],
        iconAnchor: [50, 40],
      });

      const marker = L.marker([venue.coords.lat, venue.coords.lng], { icon: venueIcon }).addTo(markersGroup);
      marker.on("click", () => {
        onSelectVenue(venue);
      });

      bounds.push([venue.coords.lat, venue.coords.lng]);
    });

    // Draw Midpoint (only if no venue is selected)
    if (!selectedVenue) {
      const midpointIcon = L.divIcon({
        html: `<div class="flex flex-col items-center">
                 <div class="bg-amber-500/10 border border-amber-500/40 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded text-[7px] font-mono font-bold tracking-wider text-center whitespace-nowrap shadow-sm">
                   MIDPOINT
                 </div>
                 <div class="w-3 h-3 rounded-full bg-amber-500 border-2 border-white dark:border-zinc-950 mt-1 shadow-md"></div>
               </div>`,
        className: "custom-midpoint-marker-icon",
        iconSize: [100, 45],
        iconAnchor: [50, 40],
      });

      L.marker([optimalMidpoint.lat, optimalMidpoint.lng], { icon: midpointIcon }).addTo(markersGroup);
      bounds.push([optimalMidpoint.lat, optimalMidpoint.lng]);
    }

    // Draw active routes
    if (selectedVenue && userMetricsBreakdown.length > 0) {
      userMetricsBreakdown.forEach((metric) => {
        const route = metric.route;
        if (!route || !route.segments) return;

        route.segments.forEach((segment: any) => {
          if (!segment.pathCoords || segment.pathCoords.length === 0) return;

          const latlngs = segment.pathCoords.map((pt: any) => [pt.lat, pt.lng]);
          const isWalking = segment.mode === "walking";

          // Glow route polyline
          L.polyline(latlngs, {
            color: isWalking ? "#71717a" : "#3b82f6",
            weight: isWalking ? 3 : 6,
            opacity: 0.25,
          }).addTo(routesGroup);

          // Solid routing polyline
          L.polyline(latlngs, {
            color: isWalking ? "#a1a1aa" : "#2563eb",
            weight: isWalking ? 1.5 : 3.5,
            dashArray: isWalking ? "4, 4" : undefined,
            opacity: 0.85,
          }).addTo(routesGroup);
        });
      });

      // Draw Metro Lines if Metro mode is selected for any participant
      users.forEach((user) => {
        if (user.transportMode === "metro") {
          const lineKey = getMetroLineName(user.locationName);
          if (lineKey && METRO_PATHS[lineKey]) {
            const coords = METRO_PATHS[lineKey];
            const color =
              lineKey === "yellow"
                ? "#eab308"
                : lineKey === "red"
                ? "#ef4444"
                : lineKey === "blue"
                ? "#0284c7"
                : "#0d9488"; // aqua

            // Draw Metro track base
            L.polyline(coords, {
              color,
              weight: 5.5,
              opacity: 0.8,
            }).addTo(routesGroup);

            // Draw track dashed overlay (creates railway ties effect!)
            L.polyline(coords, {
              color: "#ffffff",
              weight: 1.5,
              dashArray: "6, 6",
              opacity: 0.95,
            }).addTo(routesGroup);

            // Draw small station circles along the metro route
            coords.forEach((pt) => {
              L.circleMarker(pt, {
                radius: 2.5,
                fillColor: "#ffffff",
                color: "#18181b",
                weight: 1.2,
                fillOpacity: 1,
              }).addTo(routesGroup);
            });
          }
        }
      });
    } else {
      // Fallback straight lines to midpoint
      users.forEach((user) => {
        L.polyline(
          [
            [user.coords.lat, user.coords.lng],
            [optimalMidpoint.lat, optimalMidpoint.lng],
          ],
          {
            color: "#6366f1",
            weight: 1.5,
            dashArray: "4, 4",
            opacity: 0.45,
          }
        ).addTo(routesGroup);
      });
    }

    // Fit map bounds to show all markers
    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), {
        padding: [60, 60],
        maxZoom: 15,
      });
    }
  }, [L, users, venues, selectedVenue, optimalMidpoint, userMetricsBreakdown]);

  return (
    <div className="relative flex flex-col flex-1 h-full min-h-[550px] border border-border bg-muted/20 dark:bg-card/5 rounded-lg overflow-hidden transition-all duration-300">
      
      {/* Map Control Info Panels Overlay */}
      <div className="absolute top-4 left-4 right-4 z-40 flex flex-col md:flex-row justify-between gap-2 pointer-events-none">
        
        {/* Left Indicator */}
        <div className="self-start flex flex-col gap-1 bg-card/95 dark:bg-zinc-900/95 backdrop-blur-md border border-border px-3.5 py-2.5 rounded shadow-sm text-foreground pointer-events-auto">
          <div className="flex items-center gap-1.5 text-xs font-mono font-bold">
            <Waypoints className="w-4 h-4 text-highlight animate-pulse" />
            LIVE GEOSPATIAL MAP
          </div>
          <span className="text-[9px] font-mono text-muted-foreground uppercase leading-none mt-1">
            Real Street Networks via OpenStreetMap & OSRM
          </span>
        </div>
      </div>

      {/* Leaflet Map Div container */}
      <div ref={mapContainerRef} className="w-full h-full min-h-[550px] z-0" />

      {/* Selected Venue Bottom Details Panel Overlay */}
      {selectedVenue && (
        <div className="absolute bottom-4 left-4 right-4 z-40 bg-card/95 dark:bg-zinc-900/95 backdrop-blur-md border border-border p-4 rounded-lg shadow-lg flex flex-col md:flex-row justify-between gap-3 text-card-foreground">
          <div className="flex flex-col">
            <span className="text-[9px] font-mono text-emerald-500 font-bold tracking-widest uppercase">
              SELECTED SPOT DETAILS
            </span>
            <h3 className="text-sm font-bold tracking-tight text-foreground mt-0.5">
              {selectedVenue.name}
            </h3>
            <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
              {selectedVenue.description}
            </p>
          </div>
          
          <div className="flex items-center gap-4 self-end md:self-center">
            <div className="text-right">
              <span className="block text-[8px] font-mono text-muted-foreground uppercase font-bold">
                AVERAGE COST
              </span>
              <span className="text-xs font-mono font-bold text-foreground">
                ₹{selectedVenue.averageCost}
              </span>
            </div>

            <div className="text-right">
              <span className="block text-[8px] font-mono text-muted-foreground uppercase font-bold">
                RATING
              </span>
              <span className="text-xs font-mono font-bold text-foreground">
                {selectedVenue.rating} / 5
              </span>
            </div>

            <button
              onClick={() => {
                // Clear selection
                // @ts-ignore
                onSelectVenue(null);
              }}
              className="px-3 py-1.5 rounded border border-border text-[9px] font-mono bg-muted/60 hover:bg-muted text-foreground transition-all font-bold"
            >
              CLEAR
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
