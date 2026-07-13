# MeetWise — Collaborative Geospatial Decision Platform

MeetWise is an AI-powered collaborative planning platform that recommends the fairest meeting locations for groups by optimizing real-road commute times, budget limits, activity preferences, and individual travel priorities.

---

## Why MeetWise?

Planning meetups in group chats (like WhatsApp or Slack) is highly inefficient. Everyone has a different starting point, travel method, and budget. Finding the right midpoint manually is tedious, and almost always results in someone traveling too far or overspending. 

Unlike simple geometric midpoints that treat all users as birds flying in straight lines, MeetWise:
*   **Minimizes Maximum Commutes:** Scans real-world road networks in parallel to minimize travel time disparity across group members.
*   **Respects Travel Priorities:** Incorporates travel weight parameters so that members with higher priority (e.g. host or client) pull the midpoint closer to themselves.
*   **Filters Incompatibilities:** Matches and filters venues based on group budget boundaries and vibe preferences.
*   **Excludes Outliers:** Allows excluding outliers (e.g., someone visiting from another city) from the midpoint calculation to keep recommendations relevant for the main group, while still tracking their route.

---

## Key Features

*   **Real-Time Collaborative Room Sync:** Persists room states in a local database and streams updates instantly to all connected screens using Server-Sent Events (SSE) (no external WebSocket server required).
*   **Interactive Leaflet Map:** Renders real street networks, route polylines, and station nodes.
*   **Mumbai Metro Route Traces:** Automatically renders the **Red Line**, **Yellow Line**, **Blue Line**, or **Aqua Line** on the map when a member's commute mode is set to Metro.
*   **WhatsApp Metro Ticket Booking:** Generates location-sensitive WhatsApp ticket-booking links based on the user's nearest metro line.
*   **Cab Booking Integration:** Displays preset booking links for **Uber** (utilizing structured pickup/dropoff coordinate JSONs) and **Rapido** (SEO deep links) for each member's commute.
*   **AI Vibe Assistant:** Parses natural language group queries (e.g., *"We want somewhere quiet and good for work, budget around 800"*) and applies the filters to the group session.
*   **Resilient Geo-Caching:** Uses a 3-decimal place geo-grid coordinate rounder and a Redis cache (with in-memory fallback) for Overpass API requests to prevent IP rate-limiting blocks.

---

## Tech Stack & Architecture

*   **Framework:** Next.js (App Router, dynamic API routes, SSE streaming)
*   **Database:** SQLite via Prisma ORM (persistent room settings, participants, and votes)
*   **Map Rendering:** Leaflet (Client-side dynamic importing)
*   **Geospatial APIs:**
    *   **Nominatim:** Geocoding starting locations and search queries.
    *   **Overpass API:** Dynamic Candidate Venue Discovery around the midpoint.
    *   **OSRM (Open Source Routing Machine):** Real road geometry routing and duration matrix calculations.
*   **Caching:** Redis (`ioredis` client) with an automated global in-memory fallback map.

---

## Getting Started

### Prerequisites
*   Node.js (v18.x or higher)
*   npm (v9.x or higher)
*   *Optional:* A running Redis server for production caching.

### Installation

1.  **Clone the repository and install dependencies:**
    ```bash
    npm install
    ```

2.  **Initialize the local SQLite database:**
    Initialize the database file and generate the Prisma Client:
    ```bash
    npx prisma db push
    ```

3.  *(Optional)* **Configure Environment Variables:**
    If you want to use Redis caching for Overpass API calls, create a `.env` file in the root directory:
    ```env
    REDIS_URL=redis://localhost:6379
    ```
    *Note: If no `REDIS_URL` is set, the application will automatically fall back to a built-in in-memory cache to prevent public IP rate blocks.*

4.  **Launch the development server:**
    ```bash
    npm run dev
    ```
    Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

---

## How to Use MeetWise

### 1. The Landing Dashboard
*   Click **Create Shared Room** to initialize a synchronized database room session.
*   *Alternatively,* click **Try Local Offline App** to try the interface in single-user sandbox mode.

### 2. Group Coordination Workspace
*   **Share Room Link:** Copy the room invite link from the banner (e.g. `?room=ROOM_ID`) and share it with your group. Multiple users can join, and updates will sync in real time.
*   **Configure Participants:** Adjust starting locations, choose travel modes (Metro, Car, Bike, Walk, Public), set budget limits, set travel weights, or exclude outliers.
*   **AI Vibe Search:** Type queries in the AI Assistant (e.g. *"Somewhere with outdoor seating under 1500"*) to filter recommendations.
*   **Vote & Consensus:** Vote on recommended spots by clicking **Vote** on the venue cards. The consensus votes will update live across all connected group screens.
*   **Book Rides:** Expand any venue card leg to book an Uber or Rapido ride directly to the selected meetup spot.

---

## Verification & Compiles

To compile the project and test static builds:
```bash
npm run build
```
The project utilizes strict type safety and compiles successfully with Next.js Turbopack.
