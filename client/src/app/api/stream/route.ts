import * as grpc from "@grpc/grpc-js";
import { createChatClient } from "@/lib/grpc";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const username = new URL(request.url).searchParams.get("username")?.trim();
  if (!username) {
    return Response.json({ error: "username is required" }, { status: 400 });
  }

  const client = await createChatClient();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const call = client.connectToServer({ username });

      const close = () => {
        if (closed) {
          return;
        }
        closed = true;
        controller.close();
      };

      call.on("data", (message) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(message)}\n\n`),
        );
      });

      call.on("error", (error: grpc.ServiceError) => {
        if (error.code === grpc.status.CANCELLED) {
          close();
          return;
        }
        if (!closed) {
          controller.enqueue(
            encoder.encode(
              `event: error\ndata: ${JSON.stringify({ message: error.message })}\n\n`,
            ),
          );
        }
        close();
      });

      call.on("end", close);

      request.signal.addEventListener("abort", () => {
        call.cancel();
        close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
