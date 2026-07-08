import { roomEvents } from "../../../../../utils/events";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  const roomId = params.id.toUpperCase();

  const responseStream = new TransformStream();
  const writer = responseStream.writable.getWriter();
  const encoder = new TextEncoder();

  const sendSSE = async (event: string, data: any) => {
    try {
      await writer.write(
        encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
      );
    } catch (e) {
      // Stream may already be closed
    }
  };

  // Listener to receive broadcasts
  const onUpdate = (freshState: any) => {
    sendSSE("update", freshState);
  };

  // Subscribe to room updates
  roomEvents.on(`update-${roomId}`, onUpdate);

  // Send initial signal
  sendSSE("connected", { status: "active", roomId });

  // Clean up subscription when browser closes connection
  request.signal.addEventListener("abort", () => {
    roomEvents.off(`update-${roomId}`, onUpdate);
    try {
      writer.close();
    } catch (_) {}
  });

  return new Response(responseStream.readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
    },
  });
}
