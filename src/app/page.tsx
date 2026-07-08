"use client";

import { useState, useMemo, useEffect } from "react";
import { User, Venue, MOCK_USERS_TEMPLATES } from "../data/mockData";
import {
  findOptimalMidpoint,
  fetchNearbyVenues,
  scoreVenueEstimate,
  fetchLiveRoute,
  VenueRecommendation
} from "../utils/optimizer";
import ThemeToggle from "../components/ThemeToggle";
import GroupManager from "../components/GroupManager";
import InteractiveMap from "../components/InteractiveMap";
import VenueList from "../components/VenueList";
import AIAssistant, { AIFilters } from "../components/AIAssistant";
import { 
  Loader2, 
  Compass, 
  AlertCircle, 
  ArrowRight, 
  Users, 
  Scale, 
  Terminal, 
  MapPin, 
  Clock, 
  Wallet,
  CheckCircle,
  Sparkles,
  Link,
  Copy,
  Info
} from "lucide-react";

export default function Home() {
  const [viewMode, setViewMode] = useState<"landing" | "app">("landing");
  const [users, setUsers] = useState<User[]>([]);
  const [selectedVenue, setSelectedVenue] = useState<Venue | null>(null);
  const [votes, setVotes] = useState<Record<string, string[]>>({});
  const [aiFilters, setAiFilters] = useState<AIFilters | null>(null);

  // Collaborative Room states
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Recommendations and loading state
  const [recommendations, setRecommendations] = useState<VenueRecommendation[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // 1. Read ?room= param on client mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get("room");
    if (roomParam) {
      setActiveRoomId(roomParam.toUpperCase());
      setViewMode("app");
    } else {
      // Default offline preview initialization
      setUsers(MOCK_USERS_TEMPLATES.trio);
    }
  }, []);

  // 2. Collaborative room initialization and SSE synchronizer stream
  useEffect(() => {
    if (!activeRoomId) return;

    let active = true;
    let eventSource: EventSource | null = null;

    const mapServerUserToClient = (p: any): User => ({
      id: p.id,
      name: p.name,
      locationName: p.locationName,
      coords: { lat: p.lat, lng: p.lng },
      budgetMin: p.budgetMin,
      budgetMax: p.budgetMax,
      transportMode: p.transportMode as any,
      mood: p.mood as any,
      weight: p.weight,
      isExcluded: p.isExcluded,
    });

    const loadInitialRoom = async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`/api/rooms/${activeRoomId}`);
        if (!res.ok) {
          throw new Error("Shared session room not found. Falling back to local preview.");
        }
        const data = await res.json();
        if (!active) return;

        // Load synced states
        setUsers(data.participants.map(mapServerUserToClient));

        // Map votes record
        const votesRecord: Record<string, string[]> = {};
        data.votes.forEach((v: any) => {
          if (!votesRecord[v.venueId]) votesRecord[v.venueId] = [];
          votesRecord[v.venueId].push(v.participantName);
        });
        setVotes(votesRecord);

        // Map AI filters
        if (data.aiCategory) {
          setAiFilters({
            category: data.aiCategory,
            maxBudget: data.aiMaxBudget || undefined,
            features: JSON.parse(data.aiFeatures || "[]"),
          });
        }
      } catch (e: any) {
        if (active) {
          setRoomError(e.message);
          setActiveRoomId(null);
          setUsers(MOCK_USERS_TEMPLATES.trio);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadInitialRoom();

    // Connect Server-Sent Events stream
    try {
      eventSource = new EventSource(`/api/rooms/${activeRoomId}/sync`);
      
      eventSource.addEventListener("update", (event: any) => {
        const freshState = JSON.parse(event.data);
        if (!active) return;

        setUsers(freshState.participants.map(mapServerUserToClient));

        const votesRecord: Record<string, string[]> = {};
        freshState.votes.forEach((v: any) => {
          if (!votesRecord[v.venueId]) votesRecord[v.venueId] = [];
          votesRecord[v.venueId].push(v.participantName);
        });
        setVotes(votesRecord);

        if (freshState.aiCategory) {
          setAiFilters({
            category: freshState.aiCategory,
            maxBudget: freshState.aiMaxBudget || undefined,
            features: JSON.parse(freshState.aiFeatures || "[]"),
          });
        }
      });
    } catch (e) {
      console.error("Failed to start SSE stream connection:", e);
    }

    return () => {
      active = false;
      if (eventSource) eventSource.close();
    };
  }, [activeRoomId]);

  // Recalculate optimal midpoint coordinates (approximation)
  const optimalMidpoint = useMemo(() => {
    return findOptimalMidpoint(users);
  }, [users]);

  // Dynamic async orchestration for fetching and routing live candidates
  useEffect(() => {
    let active = true;
    if (users.length === 0) {
      setRecommendations([]);
      return;
    }

    const loadRecommendations = async () => {
      setIsLoading(true);
      try {
        const category = aiFilters?.category || "all";
        // 1. Fetch live candidates around midpoint
        const rawVenues = await fetchNearbyVenues(optimalMidpoint, category);

        if (!active) return;
        if (rawVenues.length === 0) {
          setRecommendations([]);
          setIsLoading(false);
          return;
        }

        // Apply budget & feature tags filters client-side
        const filtered = rawVenues.filter((venue) => {
          if (aiFilters?.maxBudget && venue.averageCost > aiFilters.maxBudget) return false;
          if (aiFilters?.features && aiFilters.features.length > 0) {
            const hasAll = aiFilters.features.every(f => venue.features.includes(f));
            if (!hasAll) return false;
          }
          return true;
        });

        // 2. Score candidates with straight-line estimates
        const estimatedRecs = filtered.map((venue) =>
          scoreVenueEstimate(users, venue, category)
        );

        // Take top 5 candidates
        const sortedEstimates = estimatedRecs
          .sort((a, b) => b.finalScore - a.finalScore)
          .slice(0, 5);

        // 3. Query OSRM in parallel for actual road route metrics for the top 5
        const detailedRecs = await Promise.all(
          sortedEstimates.map(async (est) => {
            const userMetrics = await Promise.all(
              users.map(async (user) => {
                const route = await fetchLiveRoute(user.coords, est.venue.coords, user.transportMode);
                return {
                  userId: user.id,
                  userName: user.name,
                  distanceKm: route.totalDistanceKm,
                  timeMinutes: route.totalTimeMinutes,
                  route,
                };
              })
            );

            // Re-calculate scores using actual travel durations
            const travelTimes = userMetrics.map((m) => m.timeMinutes);
            const maxTravelTime = Math.max(...travelTimes);
            const minTravelTime = Math.min(...travelTimes);
            const averageTravelTime = travelTimes.reduce((a, b) => a + b, 0) / users.length;

            const timeDisparity = maxTravelTime - minTravelTime;
            let distanceScore = 100 - (maxTravelTime * 0.7) - (timeDisparity * 1.2);
            distanceScore = Math.max(10, Math.min(100, distanceScore));

            const finalScore = Math.round(
              0.4 * distanceScore +
              0.3 * est.budgetScore +
              0.2 * est.moodScore +
              0.1 * est.ratingScore
            );

            return {
              venue: est.venue,
              userMetrics,
              averageTravelTime: Math.round(averageTravelTime * 10) / 10,
              maxTravelTime: Math.round(maxTravelTime * 10) / 10,
              minTravelTime: Math.round(minTravelTime * 10) / 10,
              fairnessScore: Math.round(distanceScore),
              budgetScore: est.budgetScore,
              moodScore: est.moodScore,
              ratingScore: est.ratingScore,
              finalScore,
            };
          })
        );

        if (!active) return;

        // Sort by final exact score
        detailedRecs.sort((a, b) => b.finalScore - a.finalScore);
        setRecommendations(detailedRecs);
      } catch (error) {
        console.error("Failed to load recommendations:", error);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadRecommendations();

    return () => {
      active = false;
    };
  }, [users, optimalMidpoint, aiFilters]);

  // Find detailed route segments for selected venue to pass to the Map UI
  const selectedVenueMetrics = useMemo(() => {
    if (!selectedVenue) return [];
    const rec = recommendations.find((r) => r.venue.id === selectedVenue.id);
    return rec ? rec.userMetrics : [];
  }, [selectedVenue, recommendations]);

  // Reset selected venue when users change
  useEffect(() => {
    setSelectedVenue(null);
  }, [users]);

  // Server-synced room action triggers
  const handleToggleVote = async (venueId: string, userName: string) => {
    if (activeRoomId) {
      try {
        await fetch(`/api/rooms/${activeRoomId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "toggle_vote",
            data: { participantName: userName, venueId },
          }),
        });
      } catch (err) {
        console.error("Failed to sync vote:", err);
      }
    } else {
      setVotes((prev) => {
        const list = prev[venueId] || [];
        const nextList = list.includes(userName)
          ? list.filter((name) => name !== userName)
          : [...list, userName];
        return { ...prev, [venueId]: nextList };
      });
    }
  };

  const handleApplyAIFilters = async (filters: AIFilters) => {
    if (activeRoomId) {
      try {
        await fetch(`/api/rooms/${activeRoomId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update_ai_filters",
            data: filters,
          }),
        });
      } catch (err) {
        console.error("Failed to sync AI filters:", err);
      }
    } else {
      setAiFilters(filters);
      setSelectedVenue(null);
    }
  };

  const handleResetAIFilters = async () => {
    if (activeRoomId) {
      try {
        await fetch(`/api/rooms/${activeRoomId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update_ai_filters",
            data: { category: "all", maxBudget: null, features: [] },
          }),
        });
      } catch (err) {
        console.error("Failed to reset AI filters:", err);
      }
    } else {
      setAiFilters(null);
      setSelectedVenue(null);
    }
  };

  // Launch a new collaborative session on the server
  const handleCreateRoom = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/rooms", { method: "POST" });
      const data = await res.json();
      if (data.roomId) {
        const newUrl = `${window.location.pathname}?room=${data.roomId}`;
        window.history.pushState({ path: newUrl }, "", newUrl);
        setActiveRoomId(data.roomId);
        setViewMode("app");
      }
    } catch (err) {
      console.error("Failed to initialize collaborative room:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyInviteLink = () => {
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${activeRoomId}`;
    navigator.clipboard.writeText(inviteUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="flex-1 w-full bg-background text-foreground flex flex-col font-sans transition-colors duration-200">
      {/* Premium Header */}
      <header className="border-b border-border bg-card/60 backdrop-blur-md sticky top-0 z-40 w-full px-6 py-4 flex justify-between items-center transition-colors">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-primary text-primary-foreground flex items-center justify-center font-mono font-extrabold text-base tracking-tighter">
            MW
          </div>
          <div className="flex flex-col">
            <h1 className="text-base font-bold tracking-tight text-foreground">
              MEETWISE
            </h1>
            <span className="text-[9px] font-mono tracking-widest text-muted-foreground uppercase font-bold">
              Collaborative Decision Platform
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => setViewMode(viewMode === "landing" ? "app" : "landing")}
            className="px-3.5 py-1.5 rounded border border-border text-xs font-mono font-bold hover:bg-muted text-foreground transition-all uppercase tracking-wider"
          >
            {viewMode === "landing" ? "Workspace" : "Presentation"}
          </button>
          <ThemeToggle />
        </div>
      </header>

      {/* Conditional View Rendering */}
      {viewMode === "landing" ? (
        /* Startup Landing Page */
        <div className="flex-1 w-full max-w-5xl mx-auto px-6 py-12 md:py-20 flex flex-col gap-16 text-card-foreground">
          
          {/* Hero Section */}
          <section className="flex flex-col items-center text-center gap-6 max-w-3xl mx-auto">
            <span className="px-3 py-1 bg-highlight/10 border border-highlight/30 text-highlight rounded-full text-[9px] font-mono font-bold uppercase tracking-widest flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" />
              GEOSPATIAL RECOMMENDATION ENGINE
            </span>
            <h2 className="text-3xl md:text-5xl font-black tracking-tight text-foreground leading-none">
              DECIDE WHERE TO MEET, WITHOUT THE DISPARITY
            </h2>
            <p className="text-sm md:text-base text-muted-foreground leading-relaxed">
              MeetWise is an AI-powered collaborative decision platform that recommends the fairest meeting locations for groups. We optimize for travel times, budgets, vibes, and venue suitability in real time.
            </p>
            <div className="flex flex-wrap gap-4 justify-center mt-2">
              <button
                onClick={handleCreateRoom}
                className="px-6 py-3 bg-highlight text-white rounded font-mono text-xs font-bold tracking-wider hover:bg-highlight/95 hover:shadow-lg transition-all flex items-center gap-2"
              >
                CREATE SHARED SESSION ROOM
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("app")}
                className="px-6 py-3 border border-border rounded bg-card/50 hover:bg-muted font-mono text-xs font-bold tracking-wider text-foreground transition-all"
              >
                TRY LOCAL OFFLINE APP
              </button>
            </div>
          </section>

          {/* The Problem Simulation Box */}
          <section className="border border-border bg-card/40 rounded-xl p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-center shadow-xs">
            <div className="flex flex-col gap-4">
              <span className="text-[10px] font-mono text-highlight font-bold uppercase tracking-wider">
                THE COORDINATION CHAOS
              </span>
              <h3 className="text-xl font-bold tracking-tight text-foreground">
                Ditch the chaotic WhatsApp group plans
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Traditional group chats are highly inefficient for planning. Everyone has a different starting point, travel method, and budget. Finding the right midpoint manually is tedious, and almost always results in someone traveling too far or overspending.
              </p>
              
              <div className="flex flex-col gap-2 mt-2">
                <div className="flex items-center gap-2 text-xs">
                  <CheckCircle className="w-4 h-4 text-emerald-500" />
                  <span className="text-foreground">Resolves budget incompatibilities</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <CheckCircle className="w-4 h-4 text-emerald-500" />
                  <span className="text-foreground">Optimizes commute times globally</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <CheckCircle className="w-4 h-4 text-emerald-500" />
                  <span className="text-foreground">Considers individual transport preferences</span>
                </div>
              </div>
            </div>

            {/* Simulated Chat Interface */}
            <div className="bg-zinc-950 dark:bg-zinc-900 border border-border rounded-lg p-5 font-mono text-[10px] text-zinc-300 flex flex-col gap-3 shadow-inner">
              <span className="text-[8px] text-zinc-500 font-bold block border-b border-zinc-800 pb-1.5">
                WHATSAPP GROUP PLANNER SIMULATION
              </span>
              <div className="flex flex-col">
                <span className="text-highlight font-bold">Arjun:</span>
                <span>I'm in Andheri. Let's meet!</span>
              </div>
              <div className="flex flex-col">
                <span className="text-emerald-500 font-bold">Rahul:</span>
                <span>I'm in Vashi (Navi Mumbai). That's too far for me, come over here.</span>
              </div>
              <div className="flex flex-col">
                <span className="text-amber-500 font-bold">Priya:</span>
                <span>Let's meet at Bandra instead? It's a midpoint?</span>
              </div>
              <div className="flex flex-col">
                <span className="text-red-400 font-bold">Rahul:</span>
                <span>Bandra is still 1 hour for me by train. Plus, my budget is max 500.</span>
              </div>
              <div className="text-zinc-500 border-t border-zinc-800 pt-2 text-center text-[9px] font-bold uppercase mt-1">
                SYSTEM: 30 minutes wasted. Meetup aborted.
              </div>
            </div>
          </section>

          {/* The Algorithm / Fairness Showcase */}
          <section id="engine" className="flex flex-col gap-8 scroll-mt-24">
            <div className="text-center flex flex-col items-center gap-2">
              <span className="text-[10px] font-mono text-highlight font-bold uppercase tracking-wider">
                CORE OPTIMIZATION ENGINE
              </span>
              <h3 className="text-2xl font-bold tracking-tight text-foreground">
                Weighted Fairness Optimization Algorithm
              </h3>
              <p className="text-xs text-muted-foreground max-w-xl">
                Unlike simple geographic midpoints that treat all users as birds flying in straight lines, MeetWise minimizes maximum travel times and variance across group members using real-world road networks.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Unfair Case */}
              <div className="border border-border bg-card p-5 rounded-lg flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-mono text-red-500 font-bold uppercase">
                    TRADITIONAL GEOMETRIC MIDPOINT
                  </span>
                  <span className="px-2 py-0.5 bg-red-500/10 text-red-500 text-[8px] font-mono font-bold rounded">
                    UNFAIR
                  </span>
                </div>
                <h4 className="text-sm font-bold text-foreground">
                  The Centroid Problem
                </h4>
                <p className="text-xs text-muted-foreground">
                  A simple geographic center often ignores transit accessibility and traffic patterns, leaving outlying users with massive commutes.
                </p>
                <div className="bg-muted/40 p-3 rounded font-mono text-[10px] flex flex-col gap-1.5 mt-2">
                  <div className="flex justify-between">
                    <span>Friend A (Andheri):</span>
                    <span>15 mins</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Friend B (Powai):</span>
                    <span>16 mins</span>
                  </div>
                  <div className="flex justify-between text-red-500 font-bold">
                    <span>Friend C (Vashi):</span>
                    <span>80 mins (commute bottleneck)</span>
                  </div>
                  <div className="border-t border-border/80 pt-1.5 flex justify-between font-bold text-foreground">
                    <span>Average Commute:</span>
                    <span>37 mins</span>
                  </div>
                </div>
              </div>

              {/* Fair Case */}
              <div className="border border-highlight bg-card p-5 rounded-lg flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-mono text-emerald-500 font-bold uppercase">
                    MEETWISE GEOSPATIAL FAIRNESS
                  </span>
                  <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-500 text-[8px] font-mono font-bold rounded">
                    OPTIMIZED
                  </span>
                </div>
                <h4 className="text-sm font-bold text-foreground">
                  Minimizing Maximum Commutes
                </h4>
                <p className="text-xs text-muted-foreground">
                  MeetWise scans nearby road routes in parallel to minimize commute disparity and variance, distributing travel times evenly for the group.
                </p>
                <div className="bg-highlight/5 border border-highlight/20 p-3 rounded font-mono text-[10px] flex flex-col gap-1.5 mt-2">
                  <div className="flex justify-between">
                    <span>Friend A (Andheri):</span>
                    <span>30 mins</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Friend B (Powai):</span>
                    <span>28 mins</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Friend C (Vashi):</span>
                    <span>29 mins</span>
                  </div>
                  <div className="border-t border-highlight/30 pt-1.5 flex justify-between font-bold text-highlight">
                    <span>Average Commute:</span>
                    <span>29 mins (balanced leg)</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* System Design Stack */}
          <section className="flex flex-col gap-6">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground text-center">
              SYSTEM ARCHITECTURE & INTEGRATED APIs
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-center font-mono">
              <div className="border border-border p-4 rounded bg-card/40 flex flex-col items-center gap-1.5">
                <MapPin className="w-5 h-5 text-highlight" />
                <span className="text-[10px] font-bold text-foreground">GEOCONDING</span>
                <span className="text-[8px] text-muted-foreground">Nominatim Address Search</span>
              </div>
              <div className="border border-border p-4 rounded bg-card/40 flex flex-col items-center gap-1.5">
                <Compass className="w-5 h-5 text-highlight" />
                <span className="text-[10px] font-bold text-foreground">ROUTING API</span>
                <span className="text-[8px] text-muted-foreground">OSRM Road Geometry</span>
              </div>
              <div className="border border-border p-4 rounded bg-card/40 flex flex-col items-center gap-1.5">
                <Scale className="w-5 h-5 text-highlight" />
                <span className="text-[10px] font-bold text-foreground">VENUES DISCOVERY</span>
                <span className="text-[8px] text-muted-foreground">OSM Overpass interpreter</span>
              </div>
              <div className="border border-border p-4 rounded bg-card/40 flex flex-col items-center gap-1.5">
                <Terminal className="w-5 h-5 text-highlight" />
                <span className="text-[10px] font-bold text-foreground">AI PARSER</span>
                <span className="text-[8px] text-muted-foreground">Natural Language Processing</span>
              </div>
            </div>
          </section>

          {/* Target Audiences */}
          <section className="border-t border-border pt-12 flex flex-col md:flex-row justify-between items-center gap-6">
            <div>
              <h4 className="text-xs font-mono font-bold text-muted-foreground uppercase">
                TARGET IMPLEMENTATION CONTEXTS
              </h4>
              <div className="flex flex-wrap gap-4 mt-2">
                <span className="text-[10px] font-mono px-2.5 py-1 border border-border rounded bg-muted/40 text-foreground">Friend Meetups</span>
                <span className="text-[10px] font-mono px-2.5 py-1 border border-border rounded bg-muted/40 text-foreground">Couples Date Planning</span>
                <span className="text-[10px] font-mono px-2.5 py-1 border border-border rounded bg-muted/40 text-foreground">Hybrid Office Teams</span>
              </div>
            </div>
            
            <button
              onClick={handleCreateRoom}
              className="px-5 py-2.5 bg-primary text-primary-foreground font-mono text-[10px] font-bold rounded uppercase tracking-wider hover:bg-primary/95 transition-all"
            >
              LAUNCH RECOMMENDER WORKSPACE
            </button>
          </section>

        </div>
      ) : (
        /* The App Recommender Workspace */
        <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 flex flex-col gap-6">
          
          {/* Room Sync Sharing Info Bar */}
          {activeRoomId ? (
            <div className="border border-highlight/25 bg-highlight/3 rounded-lg p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
              <div>
                <span className="text-[10px] font-mono text-highlight font-bold uppercase tracking-wider block">
                  COLLABORATIVE SESSION ACTIVE [ROOM: {activeRoomId}]
                </span>
                <span className="text-xs text-muted-foreground mt-0.5 block">
                  Share this planning room invite link with your group to collaborate live:
                </span>
              </div>
              <div className="flex items-center gap-2 w-full md:w-auto">
                <input
                  type="text"
                  readOnly
                  value={typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}?room=${activeRoomId}` : ""}
                  className="bg-card border border-border px-3 py-1.5 rounded text-xs font-mono text-muted-foreground focus:outline-none w-full md:w-72 shadow-inner"
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                />
                <button
                  onClick={handleCopyInviteLink}
                  className="px-3.5 py-1.5 bg-highlight text-white rounded font-mono text-xs font-bold tracking-wider hover:bg-highlight/95 transition-all flex items-center gap-1.5 shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedLink ? "COPIED" : "COPY LINK"}
                </button>
              </div>
            </div>
          ) : (
            <div className="border border-border border-dashed bg-card/40 rounded-lg p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
              <div>
                <span className="text-[10px] font-mono text-muted-foreground font-bold uppercase tracking-wider block">
                  LOCAL PREVIEW MODE
                </span>
                <span className="text-xs text-muted-foreground mt-0.5 block font-medium">
                  You are editing coordinates offline. Create a shared session room to invite your friends and plan live!
                </span>
              </div>
              <button
                onClick={handleCreateRoom}
                className="px-4 py-2 bg-primary text-primary-foreground font-mono text-xs font-bold rounded uppercase tracking-wider hover:bg-primary/95 transition-all flex items-center gap-2 shrink-0"
              >
                <Users className="w-4 h-4" />
                CREATE SHARED ROOM
              </button>
            </div>
          )}

          {roomError && (
            <div className="border border-red-500/20 bg-red-500/5 rounded-lg p-3 flex items-center gap-2.5 text-xs text-red-500 font-mono">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{roomError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Room Controls + AI Assistant */}
            <section className="lg:col-span-4 flex flex-col gap-6">
              <div className="border border-border bg-card/50 rounded-lg p-5 flex flex-col gap-5">
                <div>
                  <h2 className="text-sm font-bold tracking-tight text-foreground">
                    MEETUP ROOM SETUP
                  </h2>
                  <p className="text-xs text-muted-foreground mt-1">
                    Configure locations, travel weights, budgets, and modes.
                  </p>
                </div>
                
                <GroupManager 
                  users={users} 
                  onUpdateUsers={setUsers} 
                  roomId={activeRoomId || undefined} 
                />
              </div>

              <AIAssistant
                onApplyFilters={handleApplyAIFilters}
                onResetFilters={handleResetAIFilters}
              />
            </section>

            {/* Right Column: Interactive Map & Recommendations list */}
            <section className="lg:col-span-8 flex flex-col gap-6">
              {/* Map Section */}
              <div className="flex flex-col gap-3">
                <div>
                  <h2 className="text-sm font-bold tracking-tight text-foreground uppercase">
                    INTELLIGENT ROUTE MAP
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Visualizing optimal midpoint calculations and relative distances.
                  </p>
                </div>

                <InteractiveMap
                  users={users}
                  venues={recommendations.map((r) => r.venue)}
                  selectedVenue={selectedVenue}
                  optimalMidpoint={optimalMidpoint}
                  onSelectVenue={setSelectedVenue}
                  userMetricsBreakdown={selectedVenueMetrics}
                />
              </div>

              {/* Recommendations List (with loading state) */}
              {isLoading ? (
                <div className="flex flex-col items-center justify-center p-12 border border-border bg-card rounded-lg gap-3">
                  <Loader2 className="w-8 h-8 text-highlight animate-spin" />
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
                    Resolving OSM candidate venues & computing OSRM road routes...
                  </span>
                </div>
              ) : recommendations.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-12 border border-border bg-card rounded-lg gap-2 text-center">
                  <AlertCircle className="w-8 h-8 text-amber-500" />
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
                    No nearby spots found
                  </span>
                  <p className="text-[10px] text-muted-foreground max-w-xs mt-1">
                    Try widening your budget filter, choosing a different category, or adjusting user coordinates.
                  </p>
                </div>
              ) : (
                <VenueList
                  recommendations={recommendations}
                  selectedVenue={selectedVenue}
                  onSelectVenue={setSelectedVenue}
                  users={users}
                  votes={votes}
                  onToggleVote={handleToggleVote}
                />
              )}
            </section>
          </div>
        </main>
      )}

      {/* Footer */}
      <footer className="border-t border-border mt-12 py-6 px-6 text-center text-[10px] font-mono text-muted-foreground uppercase tracking-widest bg-card/20">
        MEETWISE REAL-TIME ROUTING & REAL VENUES (NOMINATIM, OVERPASS & OSRM)
      </footer>
    </div>
  );
}
