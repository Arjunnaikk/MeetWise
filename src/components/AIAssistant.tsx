"use client";

import { useState } from "react";
import { Send, Terminal, Cpu, RefreshCw } from "lucide-react";
import { MoodCategory } from "../data/mockData";

export interface AIFilters {
  category: MoodCategory | "all";
  maxBudget?: number;
  features: string[];
}

interface AIAssistantProps {
  onApplyFilters: (filters: AIFilters) => void;
  onResetFilters: () => void;
}

interface Message {
  id: string;
  sender: "user" | "ai";
  text: string;
}

export default function AIAssistant({ onApplyFilters, onResetFilters }: AIAssistantProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "init",
      sender: "ai",
      text: "Hello. Tell me what kind of venue you are looking for (e.g. 'We want somewhere quiet and good for talking, budget around 600' or 'A lively pub with music under 1500'). I will parse your preferences and apply them.",
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [activeFilters, setActiveFilters] = useState<AIFilters | null>(null);

  const samplePrompts = [
    "Somewhere quiet to talk, budget under 600, coffee",
    "Lively bar with music, under 1800",
    "Quiet workspace with high speed wifi",
    "Romantic date spot with good view",
  ];

  const parseQuery = (query: string): AIFilters => {
    const q = query.toLowerCase();
    
    // 1. Parse Category
    let category: MoodCategory | "all" = "all";
    if (q.includes("coffee") || q.includes("cafe") || q.includes("tea")) {
      category = "coffee";
    } else if (q.includes("dinner") || q.includes("food") || q.includes("eat") || q.includes("restaurant")) {
      category = "dinner";
    } else if (q.includes("drink") || q.includes("bar") || q.includes("pub") || q.includes("brewery") || q.includes("beer") || q.includes("cocktail")) {
      category = "drinks";
    } else if (q.includes("work") || q.includes("study") || q.includes("office") || q.includes("laptop")) {
      category = "work";
    } else if (q.includes("date") || q.includes("romantic") || q.includes("candle")) {
      category = "date";
    } else if (q.includes("adventure") || q.includes("game") || q.includes("play") || q.includes("escape")) {
      category = "adventure";
    } else if (q.includes("shop") || q.includes("mall") || q.includes("store")) {
      category = "shopping";
    }

    // 2. Parse Budget (e.g., "under 600", "budget 1500")
    let maxBudget: number | undefined;
    const budgetMatch = q.match(/(?:under|below|around|limit|budget|max|₹)\s?(\d+)/);
    if (budgetMatch && budgetMatch[1]) {
      const val = parseInt(budgetMatch[1], 10);
      if (val > 100 && val < 5000) {
        maxBudget = val;
      }
    }

    // 3. Parse features
    const features: string[] = [];
    if (q.includes("quiet") || q.includes("silent") || q.includes("talk")) {
      features.push("quiet");
    }
    if (q.includes("wifi") || q.includes("internet")) {
      features.push("wifi");
    }
    if (q.includes("view") || q.includes("rooftop") || q.includes("scenic")) {
      features.push("good view");
    }
    if (q.includes("lively") || q.includes("crowd") || q.includes("energetic")) {
      features.push("lively");
    }
    if (q.includes("music") || q.includes("dj") || q.includes("song")) {
      features.push("music");
    }
    if (q.includes("outdoor") || q.includes("terrace") || q.includes("garden")) {
      features.push("outdoor");
    }

    return { category, maxBudget, features };
  };

  const handleSend = (text: string) => {
    if (!text.trim()) return;

    // User Message
    const userMsg: Message = {
      id: "msg-" + Date.now(),
      sender: "user",
      text,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setIsTyping(true);

    // Parse the query
    const filters = parseQuery(text);

    // Simulate AI delay
    setTimeout(() => {
      let aiText = "Search parameters updated: ";
      const parts: string[] = [];
      if (filters.category !== "all") parts.push(`category is [${filters.category}]`);
      if (filters.maxBudget) parts.push(`max budget limit set to [₹${filters.maxBudget}]`);
      if (filters.features.length > 0) parts.push(`requires features: [${filters.features.join(", ")}]`);

      if (parts.length > 0) {
        aiText += parts.join(", ") + ". Filtering candidate venues and recalculating fairness match scores.";
        setActiveFilters(filters);
        onApplyFilters(filters);
      } else {
        aiText = "Query received, but I could not extract clear filters for category, budget, or specific features. Showing all standard suggestions.";
      }

      setMessages((prev) => [
        ...prev,
        {
          id: "ai-" + Date.now(),
          sender: "ai",
          text: aiText,
        },
      ]);
      setIsTyping(false);
    }, 750);
  };

  const handleReset = () => {
    onResetFilters();
    setActiveFilters(null);
    setMessages((prev) => [
      ...prev,
      {
        id: "reset-" + Date.now(),
        sender: "ai",
        text: "Filters reset. Showing default optimal recommendations.",
      },
    ]);
  };

  return (
    <div className="flex flex-col border border-border bg-card rounded-lg overflow-hidden h-full max-h-[500px]">
      {/* Header */}
      <div className="flex justify-between items-center bg-muted/40 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-highlight animate-pulse" />
          <span className="text-xs font-mono font-bold text-foreground tracking-wider">
            AI OPTIMIZATION ASSISTANT
          </span>
        </div>
        {activeFilters && (
          <button
            onClick={handleReset}
            className="flex items-center gap-1 text-[9px] font-mono font-bold text-highlight hover:underline"
          >
            <RefreshCw className="w-2.5 h-2.5" />
            RESET FILTERS
          </button>
        )}
      </div>

      {/* Messages viewport */}
      <div className="flex-1 p-4 overflow-y-auto flex flex-col gap-3.5 min-h-[220px]">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`max-w-[85%] rounded p-3 text-xs leading-relaxed ${
              msg.sender === "user"
                ? "self-end bg-highlight text-white font-medium"
                : "self-start bg-muted/65 border border-border text-foreground font-mono"
            }`}
          >
            {msg.sender === "ai" && (
              <span className="block text-[8px] text-muted-foreground font-bold tracking-wider mb-1">
                SYSTEM CORE
              </span>
            )}
            {msg.text}
          </div>
        ))}
        {isTyping && (
          <div className="self-start bg-muted/65 border border-border rounded p-3 text-xs font-mono text-muted-foreground animate-pulse">
            SYSTEM CORE: Processing query parameters...
          </div>
        )}
      </div>

      {/* Sample presets */}
      {messages.length === 1 && (
        <div className="px-4 pb-3 flex flex-col gap-2">
          <span className="text-[9px] font-mono text-muted-foreground font-bold uppercase tracking-wider">
            QUICK PRESETS
          </span>
          <div className="flex flex-col gap-1.5">
            {samplePrompts.map((prompt) => (
              <button
                key={prompt}
                onClick={() => handleSend(prompt)}
                className="text-left text-[10px] font-mono text-foreground border border-border bg-card hover:bg-muted p-2 rounded truncate transition-all"
              >
                &gt; {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input container */}
      <div className="p-3 border-t border-border bg-muted/20 flex gap-2">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSend(inputValue);
          }}
          placeholder="Ask AI e.g. quiet cafe under 500..."
          className="flex-1 bg-card border border-border px-3 py-1.5 rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-highlight"
        />
        <button
          onClick={() => handleSend(inputValue)}
          className="px-3 py-1.5 bg-primary text-primary-foreground hover:bg-primary/95 rounded flex items-center justify-center transition-all"
          aria-label="Send query"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
