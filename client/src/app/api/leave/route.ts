import { createChatClient } from "@/lib/grpc";

export const runtime = "nodejs";

type LeaveBody = {
  username?: string;
};

export async function POST(request: Request) {
  let body: LeaveBody;

  try {
    body = (await request.json()) as LeaveBody;
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const username = body.username?.trim();
  if (!username) {
    return Response.json({ error: "username is required" }, { status: 400 });
  }

  const client = await createChatClient();

  try {
    await new Promise<void>((resolve, reject) => {
      client.leave({ username }, (error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  } catch (error) {
    const messageText =
      error instanceof Error ? error.message : "failed to leave chat";
    return Response.json({ error: messageText }, { status: 502 });
  }

  return Response.json({ ok: true });
}
