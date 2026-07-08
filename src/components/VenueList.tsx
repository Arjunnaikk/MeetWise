"use client";

import { useState } from "react";
import { VenueRecommendation } from "../utils/optimizer";
import { User, Venue } from "../data/mockData";
import { Star, ShieldAlert, CheckCircle, ThumbsUp, Landmark, Clock, Wallet, HelpCircle, Trophy, MapPin, Navigation } from "lucide-react";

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

interface VenueListProps {
  recommendations: VenueRecommendation[];
  selectedVenue: Venue | null;
  onSelectVenue: (venue: Venue) => void;
  users: User[];
  votes: Record<string, string[]>; // venueId -> string[] (user names who voted)
  onToggleVote: (venueId: string, userName: string) => void;
}

export default function VenueList({
  recommendations,
  selectedVenue,
  onSelectVenue,
  users,
  votes,
  onToggleVote,
}: VenueListProps) {
  const [activeVoter, setActiveVoter] = useState<string>(users[0]?.name || "");
  const [hoveredScoreBreakdown, setHoveredScoreBreakdown] = useState<string | null>(null);

  // Sync active voter if the users list changes
  const currentVoter = users.find(u => u.name === activeVoter) ? activeVoter : (users[0]?.name || "");

  // Find the current winning venue (the one with the most votes)
  let winningVenueId: string | null = null;
  let maxVotes = 0;
  
  Object.entries(votes).forEach(([venueId, userList]) => {
    if (userList.length > maxVotes) {
      maxVotes = userList.length;
      winningVenueId = venueId;
    } else if (userList.length === maxVotes && maxVotes > 0) {
      // In case of a tie, we don't declare a single winner or keep it open
    }
  });

  return (
    <div className="flex flex-col gap-6 text-card-foreground">
      {/* Group Voting Header Selector */}
      {users.length > 0 && (
        <div className="bg-muted/30 dark:bg-zinc-900/30 border border-border p-4 rounded-lg flex flex-col gap-3">
          <div className="flex flex-col md:flex-row justify-between md:items-center gap-2">
            <div>
              <span className="text-[10px] font-mono tracking-widest text-muted-foreground font-bold uppercase block">
                GROUP DECISION PORTAL
              </span>
              <span className="text-xs font-semibold text-foreground mt-0.5 block">
                Select a friend to cast or retract votes on the options below:
              </span>
            </div>
            
            <select
              value={currentVoter}
              onChange={(e) => setActiveVoter(e.target.value)}
              className="px-2.5 py-1.5 bg-card border border-border rounded text-xs font-mono text-foreground focus:outline-none focus:border-highlight"
            >
              {users.map((user) => (
                <option key={user.id} value={user.name}>
                  Vote as {user.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Recommendations List */}
      <div className="flex flex-col gap-4">
        <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
          RECOMMENDED MEETING VENUES
        </h3>

        {recommendations.length === 0 ? (
          <div className="p-8 border border-dashed border-border rounded-lg text-center bg-card text-muted-foreground">
            Add friends with coordinates to compute venue recommendations.
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {recommendations.slice(0, 6).map((rec) => {
              const { venue, finalScore, fairnessScore, averageTravelTime, userMetrics, budgetScore, moodScore } = rec;
              const isSelected = selectedVenue?.id === venue.id;
              const venueVotes = votes[venue.id] || [];
              const hasVoted = venueVotes.includes(currentVoter);
              const isWinner = venue.id === winningVenueId && maxVotes > 0;

              return (
                <div
                  key={venue.id}
                  onClick={() => onSelectVenue(venue)}
                  className={`relative cursor-pointer border rounded-lg p-5 bg-card hover:shadow-md transition-all duration-300 ${
                    isSelected
                      ? "border-highlight ring-1 ring-highlight bg-highlight/2 dark:bg-highlight/1"
                      : "border-border hover:border-muted-foreground/35"
                  }`}
                >
                  {/* Top line tags */}
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-semibold tracking-wider text-emerald-500 uppercase">
                          {venue.category}
                        </span>
                        
                        {isWinner && (
                          <span className="flex items-center gap-1 bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded text-[8px] font-mono font-bold uppercase tracking-wider">
                            <Trophy className="w-2.5 h-2.5 inline" />
                            WINNER
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-bold text-foreground mt-1 tracking-tight">
                        {venue.name}
                      </h4>
                      <div className="flex items-center gap-1 mt-1 text-muted-foreground">
                        <MapPin className="w-3 h-3 shrink-0 text-muted-foreground/75" />
                        <span className="text-[10px] font-mono tracking-tight line-clamp-1">
                          {venue.address}
                        </span>
                      </div>
                    </div>

                    {/* Fairness/Overall Score Indicator */}
                    <div className="relative flex flex-col items-end">
                      <div
                        onMouseEnter={() => setHoveredScoreBreakdown(venue.id)}
                        onMouseLeave={() => setHoveredScoreBreakdown(null)}
                        className="flex items-center justify-center w-10 h-10 border-2 border-highlight rounded-full bg-card shadow-sm cursor-help"
                      >
                        <span className="text-xs font-mono font-extrabold text-foreground">
                          {finalScore}
                        </span>
                      </div>
                      <span className="text-[8px] font-mono text-muted-foreground uppercase font-bold tracking-wider mt-1">
                        MATCH SCORE
                      </span>

                      {/* Tooltip score breakdown overlay */}
                      {hoveredScoreBreakdown === venue.id && (
                        <div className="absolute right-0 top-12 z-30 w-48 p-3 bg-zinc-950 dark:bg-zinc-900 border border-border text-white text-[10px] font-mono rounded shadow-xl pointer-events-none flex flex-col gap-1.5">
                          <span className="text-zinc-400 font-bold uppercase tracking-wider mb-1 block">
                            MATCH SCORE BREAKDOWN
                          </span>
                          <div className="flex justify-between">
                            <span>Travel Distance (40%):</span>
                            <span className="text-highlight font-bold">{fairnessScore}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Budget Match (30%):</span>
                            <span className="text-highlight font-bold">{budgetScore}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Vibe Match (20%):</span>
                            <span className="text-highlight font-bold">{moodScore}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Rating (10%):</span>
                            <span className="text-highlight font-bold">{Math.round(venue.rating * 20)}%</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground mt-2.5 leading-relaxed">
                    {venue.description}
                  </p>

                  {/* Highlights section: Cost, Rating, Average Time */}
                  <div className="grid grid-cols-3 gap-2 border-y border-border/60 my-4 py-3 text-xs font-mono">
                    <div className="flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5 text-muted-foreground" />
                      <div>
                        <span className="block text-[8px] text-muted-foreground font-bold uppercase">
                          COST
                        </span>
                        <span className="text-foreground font-semibold">
                          ₹{venue.averageCost} avg
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      <div>
                        <span className="block text-[8px] text-muted-foreground font-bold uppercase">
                          RATING
                        </span>
                        <span className="text-foreground font-semibold">
                          {venue.rating} / 5
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                      <div>
                        <span className="block text-[8px] text-muted-foreground font-bold uppercase">
                          AVG COMMUTE
                        </span>
                        <span className="text-foreground font-semibold">
                          {averageTravelTime} min
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Travel times breakdown for each friend */}
                  <div className="flex flex-col gap-2">
                    <span className="text-[9px] font-mono text-muted-foreground uppercase font-bold tracking-wider">
                      INDIVIDUAL TRAVEL TIMES & FAIRNESS
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {userMetrics.map((metric) => {
                        const user = users.find((u) => u.id === metric.userId);
                        return (
                          <div
                            key={metric.userId}
                            className="bg-muted/40 border border-border/80 px-2 py-1.5 rounded text-[10px] font-mono flex items-center gap-1.5 text-foreground"
                          >
                            <span className="font-bold text-highlight">{metric.userName}</span>
                            <span className="text-muted-foreground">({user?.transportMode.substring(0, 4)}):</span>
                            <span className="font-semibold">{metric.timeMinutes}m</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Segmented multi-modal pathway details */}
                  {isSelected && (
                    <div className="mt-2.5 pt-3.5 border-t border-border/60 flex flex-col gap-2.5 bg-muted/10 dark:bg-zinc-950/20 p-3 rounded">
                      <span className="text-[9px] font-mono text-muted-foreground uppercase font-bold tracking-wider block">
                        STEP-BY-STEP COMMUTE SEGMENTS
                      </span>
                      <div className="flex flex-col gap-4">
                        {userMetrics.map((metric) => {
                          const user = users.find((u) => u.id === metric.userId);
                          const isExcluded = user?.isExcluded;
                          return (
                            <div key={metric.userId} className="flex flex-col gap-2 border-b border-border/40 pb-3 last:border-0 last:pb-0">
                              <div className="flex justify-between font-mono text-[10px] font-bold text-foreground">
                                <span className="flex items-center gap-1.5">
                                  {metric.userName.toUpperCase()} Commute Leg
                                  {isExcluded && (
                                    <span className="px-1 py-0.5 bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[7px] rounded">
                                      OUTLIER
                                    </span>
                                  )}
                                </span>
                                <span className="text-muted-foreground">{metric.timeMinutes} mins total</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-muted-foreground font-mono text-[9px]">
                                {metric.route.segments.map((seg: any, sidx: number) => (
                                  <span key={sidx} className="flex items-center gap-2">
                                    {sidx > 0 && <span className="text-muted-foreground/40 text-xs font-bold">&rarr;</span>}
                                    <span className="px-2 py-1 rounded bg-muted dark:bg-zinc-900 text-foreground border border-border flex flex-col gap-0.5 min-w-[90px]">
                                      <span className="font-bold text-highlight capitalize">{seg.mode}</span>
                                      <span>{seg.distanceKm}km ({seg.timeMinutes}m)</span>
                                    </span>
                                  </span>
                                ))}
                              </div>

                              {/* Ride booking links */}
                              {!isExcluded && (() => {
                                const uberDrop = JSON.stringify({
                                  addressLine1: venue.name,
                                  addressLine2: venue.address || "Meeting Venue",
                                  id: `osm-${venue.id}`,
                                  source: "SEARCH",
                                  latitude: venue.coords.lat,
                                  longitude: venue.coords.lng,
                                  provider: "google_places"
                                });
                                const uberPickup = JSON.stringify({
                                  addressLine1: `${metric.userName}'s Location`,
                                  addressLine2: user?.locationName || "Pickup Location",
                                  id: user?.id || "pickup",
                                  source: "SEARCH",
                                  latitude: user?.coords.lat,
                                  longitude: user?.coords.lng,
                                  provider: "google_places"
                                });
                                const uberUrl = `https://m.uber.com/go/drop?drop%5B0%5D=${encodeURIComponent(uberDrop)}&pickup=${encodeURIComponent(uberPickup)}`;
                                const rapidoUrl = `https://m.rapido.bike/unup-home/seo/${encodeURIComponent(user?.locationName || "Pickup")}/${encodeURIComponent(venue.name)}`;

                                return (
                                  <div className="flex flex-col gap-2 mt-0.5">
                                    <div className="flex gap-2.5">
                                      <a
                                        href={uberUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="px-2 py-1 bg-zinc-950 dark:bg-zinc-900 text-white border border-border rounded font-mono text-[8px] font-bold tracking-wider hover:bg-zinc-800 transition-all flex items-center gap-1"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <Navigation className="w-2.5 h-2.5" />
                                        RIDE UBER
                                      </a>
                                      <a
                                        href={rapidoUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="px-2 py-1 bg-[#fcd116] text-black border border-amber-500/25 rounded font-mono text-[8px] font-bold tracking-wider hover:bg-[#e2bb10] transition-all flex items-center gap-1"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <Navigation className="w-2.5 h-2.5 text-black" />
                                        RIDE RAPIDO
                                      </a>
                                    </div>

                                    {/* WhatsApp book link if Metro is active */}
                                    {user?.transportMode === "metro" && (() => {
                                      const lineKey = getMetroLineName(user.locationName);
                                      let waLink = "http://wa.me/+918652635500?text=hi";
                                      let lineLabel = "Red / Yellow Line";
                                      if (lineKey === "aqua") {
                                        waLink = "http://wa.me/+919873016836?text=hi";
                                        lineLabel = "Aqua Line";
                                      } else if (lineKey === "blue") {
                                        waLink = "http://wa.me/+919670008889?text=hi";
                                        lineLabel = "Blue Line";
                                      }
                                      return (
                                        <a
                                          href={waLink}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="px-2 py-1.5 bg-[#25d366] text-white border border-[#20ba5a] rounded font-mono text-[8px] font-bold tracking-wider hover:bg-[#20ba5a] transition-all flex items-center gap-1.5 w-fit"
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          <Navigation className="w-2.5 h-2.5 text-white" />
                                          BOOK METRO ({lineLabel.toUpperCase()})
                                        </a>
                                      );
                                    })()}
                                  </div>
                                );
                              })()}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Voting Area */}
                  {users.length > 0 && (
                    <div
                      className="border-t border-border/60 mt-4 pt-3 flex justify-between items-center"
                      onClick={(e) => {
                        // Prevent click from bubbles selecting the venue
                        e.stopPropagation();
                      }}
                    >
                      {/* Voted friends list */}
                      <div className="flex items-center gap-1.5">
                        {venueVotes.length === 0 ? (
                          <span className="text-[10px] font-mono text-muted-foreground">
                            No votes yet
                          </span>
                        ) : (
                          <div className="flex -space-x-1.5 items-center">
                            {venueVotes.map((name) => (
                              <div
                                key={name}
                                className="w-5 h-5 rounded-full bg-highlight border border-card flex items-center justify-center text-[8px] font-mono font-bold text-white uppercase shadow-xs"
                                title={`Voted by ${name}`}
                              >
                                {name.charAt(0)}
                              </div>
                            ))}
                            <span className="text-[9px] font-mono text-muted-foreground ml-2.5">
                              {venueVotes.length} {venueVotes.length === 1 ? "vote" : "votes"}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Vote action button */}
                      <button
                        onClick={() => onToggleVote(venue.id, currentVoter)}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded text-[10px] font-mono font-bold transition-all border ${
                          hasVoted
                            ? "bg-highlight border-highlight text-white"
                            : "bg-card border-border hover:border-highlight text-foreground"
                        }`}
                      >
                        <ThumbsUp className={`w-3 h-3 ${hasVoted ? "fill-white" : ""}`} />
                        {hasVoted ? "VOTED" : "VOTE"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
