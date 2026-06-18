import { createChatClient } from "@/lib/grpc";

export const runtime = "nodejs";

type MessageBody = {
  username?: string;
  message?: string;
};

export async function POST(request: Request) {
  let body: MessageBody;

  try {
    body = (await request.json()) as MessageBody;
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const username = body.username?.trim();
  const message = body.message?.trim();

  if (!username || !message) {
    return Response.json(
      { error: "username and message are required" },
      { status: 400 },
    );
  }

  const client = await createChatClient();

  try {
    await new Promise<void>((resolve, reject) => {
      client.sendMessage({ username, message }, (error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  } catch (error) {
    const messageText =
      error instanceof Error ? error.message : "failed to send message";
    return Response.json({ error: messageText }, { status: 502 });
  }

  return Response.json({ ok: true });
}
