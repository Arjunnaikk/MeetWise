import { NextResponse } from "next/server";
import { prisma } from "../../../utils/db";

export async function POST() {
  try {
    // Generate a clean 6-character alphanumeric room ID
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();

    // Create the room with default filters
    const room = await prisma.room.create({
      data: {
        id: roomId,
        aiCategory: "all",
        aiMaxBudget: null,
        aiFeatures: "[]",
      },
    });

    // Populate room with default sample users (trio template)
    await prisma.participant.createMany({
      data: [
        {
          roomId,
          name: "Arjun",
          locationName: "Andheri West",
          lat: 19.1136,
          lng: 72.8697,
          budgetMin: 200,
          budgetMax: 1000,
          transportMode: "metro",
          mood: "coffee",
          weight: 1.0,
          isExcluded: false,
        },
        {
          roomId,
          name: "Priya",
          locationName: "Bandra",
          lat: 19.0596,
          lng: 72.8295,
          budgetMin: 500,
          budgetMax: 2000,
          transportMode: "car",
          mood: "coffee",
          weight: 1.0,
          isExcluded: false,
        },
        {
          roomId,
          name: "Rahul",
          locationName: "Vashi (Navi Mumbai)",
          lat: 19.0745,
          lng: 73.0039,
          budgetMin: 300,
          budgetMax: 800,
          transportMode: "public_transport",
          mood: "coffee",
          weight: 1.0,
          isExcluded: false,
        },
      ],
    });

    return NextResponse.json({ roomId });
  } catch (error: any) {
    console.error("Create room error:", error);
    return NextResponse.json({ error: error.message || "Failed to create room" }, { status: 500 });
  }
}
