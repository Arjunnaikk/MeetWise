"use client";

import { useState, useRef } from "react";
import { User, TransportMode, MoodCategory, MOCK_USERS_TEMPLATES } from "../data/mockData";
import { Plus, Trash2, Settings2, MapPin, Users } from "lucide-react";
import { findClosestStation, calculateDistance, geocodeAddress } from "../utils/optimizer";

interface GroupManagerProps {
  users: User[];
  onUpdateUsers: (users: User[]) => void;
  roomId?: string;
}

interface GeocodedResult {
  name: string;
  lat: number;
  lng: number;
}

export default function GroupManager({ users, onUpdateUsers, roomId }: GroupManagerProps) {
  const debounceTimers = useRef<Record<string, NodeJS.Timeout>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [addLocQuery, setAddLocQuery] = useState("");
  const [addSuggestions, setAddSuggestions] = useState<GeocodedResult[]>([]);
  const [selectedAddLoc, setSelectedAddLoc] = useState<GeocodedResult | null>(null);

  const [newUserTransport, setNewUserTransport] = useState<TransportMode>("metro");
  const [newUserMood, setNewUserMood] = useState<MoodCategory>("coffee");
  const [newUserBudgetMin, setNewUserBudgetMin] = useState(200);
  const [newUserBudgetMax, setNewUserBudgetMax] = useState(1000);

  // Per-user geocoding state
  const [searchSuggestions, setSearchSuggestions] = useState<Record<string, GeocodedResult[]>>({});
  const [isSearching, setIsSearching] = useState<Record<string, boolean>>({});

  const handleLoadTemplate = async (key: "trio" | "five_friends") => {
    const template = MOCK_USERS_TEMPLATES[key];
    if (!template) return;

    if (roomId) {
      try {
        // Drop existing participants and add template ones
        // First delete all
        for (const u of users) {
          await fetch(`/api/rooms/${roomId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "remove_participant", data: { id: u.id } })
          });
        }
        // Then add new ones
        for (const user of template) {
          await fetch(`/api/rooms/${roomId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "add_participant", data: user })
          });
        }
      } catch (err) {
        console.error("Failed to load template into shared room:", err);
      }
    } else {
      onUpdateUsers([...template]);
    }
  };

  const handleSearchAddLoc = async () => {
    if (!addLocQuery.trim()) return;
    const res = await geocodeAddress(addLocQuery);
    setAddSuggestions(res);
  };

  const handleSelectAddSuggestion = (suggestion: GeocodedResult) => {
    setSelectedAddLoc(suggestion);
    setAddLocQuery(suggestion.name);
    setAddSuggestions([]);
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !selectedAddLoc) return;

    const newUser = {
      name: newUserName.trim(),
      locationName: selectedAddLoc.name,
      lat: selectedAddLoc.lat,
      lng: selectedAddLoc.lng,
      budgetMin: Number(newUserBudgetMin),
      dropoff: undefined,
      budgetMax: Number(newUserBudgetMax),
      transportMode: newUserTransport,
      mood: newUserMood,
      weight: 1.0,
      isExcluded: false,
    };

    if (roomId) {
      try {
        await fetch(`/api/rooms/${roomId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "add_participant", data: newUser })
        });
      } catch (err) {
        console.error("Failed to sync new user to DB:", err);
      }
    } else {
      onUpdateUsers([
        ...users,
        {
          id: "u-" + Date.now(),
          name: newUser.name,
          locationName: newUser.locationName,
          coords: { lat: newUser.lat, lng: newUser.lng },
          budgetMin: newUser.budgetMin,
          budgetMax: newUser.budgetMax,
          transportMode: newUser.transportMode,
          mood: newUser.mood,
          weight: newUser.weight,
          isExcluded: newUser.isExcluded,
        },
      ]);
    }

    setNewUserName("");
    setAddLocQuery("");
    setSelectedAddLoc(null);
    setShowAddForm(false);
  };

  const handleRemoveUser = async (id: string) => {
    if (roomId) {
      try {
        await fetch(`/api/rooms/${roomId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "remove_participant", data: { id } })
        });
      } catch (err) {
        console.error("Failed to delete user from DB:", err);
      }
    } else {
      onUpdateUsers(users.filter((u) => u.id !== id));
    }
  };

  const mapUserToServerFormat = (u: User) => ({
    id: u.id,
    name: u.name,
    locationName: u.locationName,
    lat: u.coords.lat,
    lng: u.coords.lng,
    budgetMin: u.budgetMin,
    budgetMax: u.budgetMax,
    transportMode: u.transportMode,
    mood: u.mood,
    weight: u.weight !== undefined ? u.weight : 1.0,
    isExcluded: u.isExcluded || false,
  });

  const handleUserPropertyChange = async (
    userId: string,
    property: keyof User,
    value: any
  ) => {
    // 1. Immediately update local client state so slider/UI reacts fluidly with zero latency
    const updated = users.map((u) => {
      if (u.id === userId) {
        return { ...u, [property]: value };
      }
      return u;
    });
    onUpdateUsers(updated);

    // 2. If Room session is active, debounce DB persist fetches
    if (roomId) {
      const user = updated.find((u) => u.id === userId);
      if (!user) return;

      const timerKey = `${userId}-${property}`;
      if (debounceTimers.current[timerKey]) {
        clearTimeout(debounceTimers.current[timerKey]);
      }

      debounceTimers.current[timerKey] = setTimeout(async () => {
        try {
          await fetch(`/api/rooms/${roomId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "update_participant", data: mapUserToServerFormat(user) })
          });
        } catch (err) {
          console.error("Failed to sync user changes to DB:", err);
        }
      }, 400); // 400ms debounce window
    }
  };

  const handleGeocodeSearch = async (userId: string, query: string) => {
    if (!query.trim()) return;
    setIsSearching(prev => ({ ...prev, [userId]: true }));
    const res = await geocodeAddress(query);
    setSearchSuggestions(prev => ({ ...prev, [userId]: res }));
    setIsSearching(prev => ({ ...prev, [userId]: false }));
  };

  const handleSelectSuggestion = async (userId: string, suggestion: GeocodedResult) => {
    const user = users.find((u) => u.id === userId);
    if (!user) return;

    const updatedUser = {
      ...user,
      locationName: suggestion.name,
      coords: { lat: suggestion.lat, lng: suggestion.lng }
    };

    if (roomId) {
      try {
        await fetch(`/api/rooms/${roomId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "update_participant", data: mapUserToServerFormat(updatedUser) })
        });
      } catch (err) {
        console.error("Failed to geocode participant update:", err);
      }
    } else {
      const updated = users.map((u) => {
        if (u.id === userId) {
          return {
            ...u,
            locationName: suggestion.name,
            coords: { lat: suggestion.lat, lng: suggestion.lng },
          };
        }
        return u;
      });
      onUpdateUsers(updated);
    }

    setSearchSuggestions(prev => ({ ...prev, [userId]: [] }));
  };

  return (
    <div className="flex flex-col gap-4 text-card-foreground">
      {/* Templates Selector */}
      <div className="flex gap-2">
        <button
          onClick={() => handleLoadTemplate("trio")}
          className="flex-1 py-1.5 border border-border rounded bg-muted/40 hover:bg-muted text-[10px] font-mono font-bold tracking-wider uppercase transition-all"
        >
          Load Trio
        </button>
        <button
          onClick={() => handleLoadTemplate("five_friends")}
          className="flex-1 py-1.5 border border-border rounded bg-muted/40 hover:bg-muted text-[10px] font-mono font-bold tracking-wider uppercase transition-all"
        >
          Load 5 Friends
        </button>
      </div>

      {/* Main setups panel */}
      <div className="flex flex-col gap-3.5 border-t border-border/80 pt-4">
        <div className="flex justify-between items-center">
          <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase tracking-wider">
            FRIENDS LIST ({users.length})
          </span>
          {!showAddForm && (
            <button
              onClick={() => setShowAddForm(true)}
              className="flex items-center gap-1 text-[9px] font-mono font-bold text-highlight hover:underline"
            >
              <Plus className="w-3 h-3" />
              ADD MEMBER
            </button>
          )}
        </div>

        {/* Add user form */}
        {showAddForm && (
          <form
            onSubmit={handleAddUser}
            className="border border-highlight/40 bg-highlight/2 dark:bg-highlight/1 rounded-lg p-4 flex flex-col gap-3.5"
          >
            <div className="flex flex-col gap-1">
              <span className="text-[8px] font-mono text-muted-foreground uppercase font-bold">
                Name
              </span>
              <input
                type="text"
                required
                placeholder="e.g. Rahul"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                className="w-full bg-card border border-border px-3 py-1.5 rounded text-xs text-foreground focus:outline-none focus:border-highlight"
              />
            </div>

            <div className="flex flex-col gap-1 relative">
              <span className="text-[8px] font-mono text-muted-foreground uppercase font-bold">
                Starting Location
              </span>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  placeholder="e.g. Powai"
                  value={addLocQuery}
                  onChange={(e) => setAddLocQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSearchAddLoc();
                    }
                  }}
                  className="w-full bg-card border border-border px-3 py-1.5 rounded text-xs text-foreground focus:outline-none focus:border-highlight"
                />
                <button
                  type="button"
                  onClick={handleSearchAddLoc}
                  className="px-3 bg-primary text-primary-foreground text-xs font-mono font-bold rounded hover:bg-primary/95 shrink-0"
                >
                  SEARCH
                </button>
              </div>

              {addSuggestions.length > 0 && (
                <div className="absolute top-14 left-0 right-0 z-30 border border-border bg-card shadow-lg rounded max-h-32 overflow-y-auto">
                  {addSuggestions.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectAddSuggestion(s)}
                      className="w-full text-left px-2.5 py-1.5 hover:bg-muted text-[10px] text-foreground truncate border-b border-border/40"
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1">
                <span className="text-[8px] font-mono text-muted-foreground uppercase font-bold">
                  Mode
                </span>
                <select
                  value={newUserTransport}
                  onChange={(e) => setNewUserTransport(e.target.value as TransportMode)}
                  className="w-full px-2.5 py-1.5 bg-card border border-border rounded text-xs text-foreground focus:outline-none"
                >
                  <option value="metro">Metro</option>
                  <option value="car">Car</option>
                  <option value="bike">Bike</option>
                  <option value="public_transport">Public</option>
                  <option value="walking">Walking</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[8px] font-mono text-muted-foreground uppercase font-bold">
                  Activity
                </span>
                <select
                  value={newUserMood}
                  onChange={(e) => setNewUserMood(e.target.value as MoodCategory)}
                  className="w-full px-2.5 py-1.5 bg-card border border-border rounded text-xs text-foreground focus:outline-none"
                >
                  <option value="coffee">Coffee</option>
                  <option value="dinner">Dinner</option>
                  <option value="drinks">Drinks</option>
                  <option value="work">Work Session</option>
                  <option value="date">Date</option>
                  <option value="adventure">Adventure</option>
                  <option value="shopping">Shopping</option>
                </select>
              </div>

              <div className="flex flex-col gap-1 col-span-2">
                <span className="text-[8px] font-mono text-muted-foreground uppercase font-bold">
                  Budget Boundaries
                </span>
                <div className="flex gap-2 items-center">
                  <input
                    type="number"
                    min="100"
                    max="5000"
                    step="100"
                    value={newUserBudgetMin}
                    onChange={(e) => setNewUserBudgetMin(Number(e.target.value))}
                    className="w-full px-2 py-1.5 bg-muted/40 border border-border rounded text-xs text-foreground"
                    placeholder="Min"
                  />
                  <span className="text-muted-foreground text-xs">-</span>
                  <input
                    type="number"
                    min="100"
                    max="5000"
                    step="100"
                    value={newUserBudgetMax}
                    onChange={(e) => setNewUserBudgetMax(Number(e.target.value))}
                    className="w-full px-2 py-1.5 bg-muted/40 border border-border rounded text-xs text-foreground"
                    placeholder="Max"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 justify-end mt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 border border-border rounded text-[10px] font-mono text-foreground hover:bg-muted font-bold"
              >
                CANCEL
              </button>
              <button
                type="submit"
                disabled={!selectedAddLoc}
                className="px-3 py-1.5 bg-highlight text-white rounded text-[10px] font-mono font-bold hover:bg-highlight/90 disabled:opacity-50"
              >
                SAVE MEMBER
              </button>
            </div>
          </form>
        )}

        {/* List of active friends cards */}
        {users.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 border border-dashed border-border rounded-lg text-center bg-card">
            <Settings2 className="w-8 h-8 text-muted-foreground stroke-1.5 animate-spin" />
            <p className="text-xs text-muted-foreground font-mono mt-2 uppercase font-bold tracking-wider">
              No friends in meetup
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {users.map((user) => (
              <div
                key={user.id}
                className={`relative bg-card border p-4 rounded-lg flex flex-col gap-3.5 shadow-xs hover:border-muted-foreground/45 transition-all duration-200 text-card-foreground group ${
                  user.isExcluded ? "border-amber-500/35 bg-amber-500/2 dark:bg-amber-500/1" : "border-border"
                }`}
              >
                {/* Delete button */}
                <button
                  onClick={() => handleRemoveUser(user.id)}
                  className="absolute top-3.5 right-3.5 p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all md:opacity-0 group-hover:opacity-100"
                  title="Remove friend"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                {/* Name & Outlier Indicator */}
                <div className="flex items-center justify-between pr-6">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded bg-highlight/10 flex items-center justify-center border border-highlight/20 text-highlight text-xs font-mono font-bold">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-xs font-bold tracking-tight text-foreground">
                      {user.name}
                    </span>
                  </div>

                  {user.isExcluded && (
                    <span className="px-1.5 py-0.5 bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 rounded text-[7px] font-mono font-bold uppercase tracking-wider select-none">
                      Outlier Excluded
                    </span>
                  )}
                </div>

                {/* Properties adjustment grid */}
                <div className="grid grid-cols-2 gap-3.5 text-xs border-t border-border/60 pt-3">
                  
                  {/* Location Autocomplete Input */}
                  <div className="flex flex-col gap-1 relative col-span-2">
                    <span className="text-[8px] font-mono text-muted-foreground uppercase font-bold">
                      Location Name
                    </span>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="Search address..."
                        defaultValue={user.locationName}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleGeocodeSearch(user.id, (e.target as HTMLInputElement).value);
                          }
                        }}
                        className="w-full bg-muted/45 border border-border px-2 py-1 rounded text-[11px] text-foreground focus:outline-none focus:border-highlight truncate"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          const inputNode = e.currentTarget.previousSibling as HTMLInputElement;
                          handleGeocodeSearch(user.id, inputNode.value);
                        }}
                        className="px-2.5 py-1 bg-primary text-primary-foreground text-[9px] font-mono font-bold rounded hover:bg-primary/90"
                      >
                        {isSearching[user.id] ? "..." : "FIND"}
                      </button>
                    </div>

                    {/* Suggestions list */}
                    {searchSuggestions[user.id] && searchSuggestions[user.id].length > 0 && (
                      <div className="absolute top-12 left-0 right-0 z-30 border border-border bg-card shadow-lg rounded max-h-32 overflow-y-auto">
                        {searchSuggestions[user.id].map((s, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSelectSuggestion(user.id, s)}
                            className="w-full text-left px-2.5 py-1.5 hover:bg-muted text-[10px] text-foreground truncate border-b border-border/40"
                          >
                            {s.name}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Proximity walking distance label */}
                    {(() => {
                      const closestStation = findClosestStation(user.coords);
                      const stationDist = calculateDistance(user.coords, closestStation.coords) * 1.15;
                      if (stationDist >= 25) return null;

                      return (
                        <span className="text-[8px] text-muted-foreground font-mono leading-none mt-1 select-none flex items-center gap-0.5">
                          <MapPin className="w-2 h-2 text-highlight" />
                          Walk {stationDist.toFixed(1)}km to {closestStation.name.split(" ")[0]}
                        </span>
                      );
                    })()}
                  </div>

                  {/* Commute Mode Selector */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[8px] font-mono text-muted-foreground uppercase font-bold">
                      Commute Mode
                    </span>
                    <select
                      value={user.transportMode}
                      onChange={(e) =>
                        handleUserPropertyChange(user.id, "transportMode", e.target.value)
                      }
                      className="bg-transparent text-foreground border-none font-medium focus:outline-none p-0 w-full capitalize"
                    >
                      <option value="metro" className="text-foreground bg-card">Metro</option>
                      <option value="car" className="text-foreground bg-card">Car</option>
                      <option value="bike" className="text-foreground bg-card">Bike</option>
                      <option value="public_transport" className="text-foreground bg-card">Public</option>
                      <option value="walking" className="text-foreground bg-card">Walking</option>
                    </select>
                  </div>

                  {/* Vibe Selector */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[8px] font-mono text-muted-foreground uppercase font-bold">
                      Preferred Activity
                    </span>
                    <select
                      value={user.mood}
                      onChange={(e) =>
                        handleUserPropertyChange(user.id, "mood", e.target.value)
                      }
                      className="bg-transparent text-foreground border-none font-medium focus:outline-none p-0 w-full capitalize"
                    >
                      <option value="coffee" className="text-foreground bg-card">Coffee</option>
                      <option value="dinner" className="text-foreground bg-card">Dinner</option>
                      <option value="drinks" className="text-foreground bg-card">Drinks</option>
                      <option value="work" className="text-foreground bg-card">Work Session</option>
                      <option value="date" className="text-foreground bg-card">Date</option>
                      <option value="adventure" className="text-foreground bg-card">Adventure</option>
                      <option value="shopping" className="text-foreground bg-card">Shopping</option>
                    </select>
                  </div>

                  {/* Budget Slider */}
                  <div className="flex flex-col gap-1.5 col-span-2">
                    <div className="flex justify-between items-center text-[8px] font-mono text-muted-foreground uppercase font-bold">
                      <span>Budget Limit</span>
                      <span className="text-foreground font-semibold">
                        ₹{user.budgetMin} – ₹{user.budgetMax}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="100"
                      max="3000"
                      step="100"
                      value={user.budgetMax}
                      onChange={(e) => {
                        const maxVal = Number(e.target.value);
                        const minVal = Math.min(user.budgetMin, maxVal - 100);
                        handleUserPropertyChange(user.id, "budgetMax", maxVal);
                        if (minVal !== user.budgetMin) {
                          handleUserPropertyChange(user.id, "budgetMin", minVal);
                        }
                      }}
                      className="w-full h-1 bg-border rounded-lg appearance-none cursor-pointer accent-highlight"
                    />
                  </div>

                  {/* Travel Weight Slider */}
                  <div className="flex flex-col gap-1.5 col-span-2 border-t border-border/60 pt-2.5">
                    <div className="flex justify-between items-center text-[8px] font-mono text-muted-foreground uppercase font-bold">
                      <span>Travel Weight / Priority</span>
                      <span className="text-foreground font-semibold">
                        {Math.round((user.weight !== undefined ? user.weight : 1.0) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1.0"
                      step="0.1"
                      value={user.weight !== undefined ? user.weight : 1.0}
                      onChange={(e) => {
                        handleUserPropertyChange(user.id, "weight", parseFloat(e.target.value));
                      }}
                      className="w-full h-1 bg-border rounded-lg appearance-none cursor-pointer accent-highlight"
                    />
                  </div>

                  {/* Outlier Exclusion Toggle */}
                  <div className="flex items-center gap-2 col-span-2 pt-1">
                    <input
                      type="checkbox"
                      id={`exclude-${user.id}`}
                      checked={user.isExcluded || false}
                      onChange={(e) => {
                        handleUserPropertyChange(user.id, "isExcluded", e.target.checked);
                      }}
                      className="w-3.5 h-3.5 border border-border rounded accent-highlight focus:ring-0 cursor-pointer"
                    />
                    <label
                      htmlFor={`exclude-${user.id}`}
                      className="text-[9px] font-mono font-bold uppercase text-muted-foreground cursor-pointer select-none hover:text-foreground transition-colors"
                    >
                      Exclude from optimal midpoint
                    </label>
                  </div>

                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
