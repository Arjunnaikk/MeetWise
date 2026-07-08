import { NextResponse } from "next/server";
import { prisma } from "../../../../utils/db";
import { roomEvents } from "../../../../utils/events";

// GET helper to fetch complete room state
async function getRoomState(roomId: string) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: {
      participants: true,
      votes: true,
    },
  });
  return room;
}

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  const roomId = params.id.toUpperCase();

  try {
    const roomState = await getRoomState(roomId);
    if (!roomState) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }
    return NextResponse.json(roomState);
  } catch (error: any) {
    console.error("Fetch room state error:", error);
    return NextResponse.json({ error: error.message || "Failed to load room" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  const roomId = params.id.toUpperCase();
  const body = await request.json();
  const { action, data } = body;

  try {
    const room = await prisma.room.findUnique({ where: { id: roomId } });
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    if (action === "add_participant") {
      await prisma.participant.create({
        data: {
          roomId,
          name: data.name,
          locationName: data.locationName,
          lat: data.lat,
          lng: data.lng,
          budgetMin: data.budgetMin || 200,
          budgetMax: data.budgetMax || 1000,
          transportMode: data.transportMode || "metro",
          mood: data.mood || "coffee",
          weight: data.weight !== undefined ? data.weight : 1.0,
          isExcluded: data.isExcluded || false,
        },
      });
    } else if (action === "remove_participant") {
      await prisma.participant.delete({
        where: { id: data.id },
      });
    } else if (action === "update_participant") {
      await prisma.participant.update({
        where: { id: data.id },
        data: {
          name: data.name,
          locationName: data.locationName,
          lat: data.lat,
          lng: data.lng,
          budgetMin: data.budgetMin,
          budgetMax: data.budgetMax,
          transportMode: data.transportMode,
          mood: data.mood,
          weight: data.weight !== undefined ? data.weight : 1.0,
          isExcluded: data.isExcluded !== undefined ? data.isExcluded : false,
        },
      });
    } else if (action === "toggle_vote") {
      const existing = await prisma.vote.findUnique({
        where: {
          roomId_participantName_venueId: {
            roomId,
            participantName: data.participantName,
            venueId: data.venueId,
          },
        },
      });

      if (existing) {
        await prisma.vote.delete({
          where: { id: existing.id },
        });
      } else {
        await prisma.vote.create({
          data: {
            roomId,
            participantName: data.participantName,
            venueId: data.venueId,
          },
        });
      }
    } else if (action === "update_ai_filters") {
      await prisma.room.update({
        where: { id: roomId },
        data: {
          aiCategory: data.category || "all",
          aiMaxBudget: data.maxBudget || null,
          aiFeatures: JSON.stringify(data.features || []),
        },
      });
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    // Load fresh, complete room state
    const freshState = await getRoomState(roomId);
    
    // Broadcast updated state to all SSE connections
    if (freshState) {
      roomEvents.emit(`update-${roomId}`, freshState);
    }

    return NextResponse.json(freshState);
  } catch (error: any) {
    console.error("Room action error:", error);
    return NextResponse.json({ error: error.message || "Failed to update room" }, { status: 500 });
  }
}
