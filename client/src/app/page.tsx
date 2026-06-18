"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type ChatMessage = {
  id: string;
  username: string;
  message: string;
};

type ConnectionStatus = "idle" | "connecting" | "connected" | "disconnected" | "error";

function isSystemMessage(username: string) {
  return username === "System";
}

export default function Home() {
  const [username, setUsername] = useState("");
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const [activeUser, setActiveUser] = useState<string | null>(null);

  const streamRef = useRef<EventSource | null>(null);
  const leavingRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    return () => {
      streamRef.current?.close();
    };
  }, []);

  async function disconnect() {
    const user = activeUser;
    leavingRef.current = true;

    if (user) {
      await fetch("/api/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user }),
      }).catch(() => undefined);
    }

    streamRef.current?.close();
    streamRef.current = null;
    setStatus("disconnected");
    setActiveUser(null);
  }

  async function connect(name: string) {
    await disconnect();
    setMessages([]);
    setStatus("connecting");

    const stream = new EventSource(
      `/api/stream?username=${encodeURIComponent(name)}`,
    );
    streamRef.current = stream;

    stream.onopen = () => {
      setActiveUser(name);
      setStatus("connected");
    };

    stream.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as {
          username: string;
          message: string;
        };
        setMessages((current) => [
          ...current,
          {
            id: `${Date.now()}-${Math.random()}`,
            username: payload.username,
            message: payload.message,
          },
        ]);
      } catch {
        // Ignore malformed payloads.
      }
    };

    stream.onerror = () => {
      if (leavingRef.current) {
        leavingRef.current = false;
        return;
      }
      setStatus((current) =>
        current === "connected" ? "disconnected" : "error",
      );
      setActiveUser(null);
      streamRef.current = null;
    };
  }

  function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = username.trim();
    if (!trimmed) {
      return;
    }
    void connect(trimmed);
  }

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!activeUser || !trimmed || status !== "connected") {
      return;
    }

    const response = await fetch("/api/message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: activeUser, message: trimmed }),
    });

    if (!response.ok) {
      setStatus("error");
      return;
    }

    setDraft("");
  }

  const isConnected = status === "connected";

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#1e293b,_#020617_55%)] text-slate-100">
      <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 py-8 sm:px-6">
        <header className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-300/80">
              Tonic Chat
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Real-time room
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300 sm:text-base">
              Browser UI with a Next.js backend proxy to the Rust tonic gRPC
              server.
            </p>
          </div>
          <div className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200">
            Status:{" "}
            <span className="font-medium capitalize text-cyan-200">{status}</span>
          </div>
        </header>

        {!isConnected ? (
          <section className="mx-auto mt-16 w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl shadow-cyan-950/30 backdrop-blur">
            <h2 className="text-xl font-semibold text-white">Join the chat</h2>
            <p className="mt-2 text-sm text-slate-300">
              Pick a username to connect through{" "}
              <code className="text-cyan-200">/api/stream</code>
            </p>
            <form onSubmit={handleJoin} className="mt-6 space-y-4">
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Alice"
                className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none transition focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/20"
                autoComplete="username"
              />
              <button
                type="submit"
                disabled={status === "connecting"}
                className="w-full rounded-2xl bg-cyan-400 px-4 py-3 font-medium text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {status === "connecting" ? "Connecting..." : "Enter chat"}
              </button>
            </form>
            {status === "error" && (
              <p className="mt-4 text-sm text-rose-300">
                Could not connect. Make sure the Rust gRPC server is running on
                port 50051.
              </p>
            )}
          </section>
        ) : (
          <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border border-white/10 bg-slate-950/70 shadow-2xl shadow-cyan-950/20 backdrop-blur">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <p className="text-sm text-slate-400">Signed in as</p>
                <p className="text-lg font-medium text-white">{activeUser}</p>
              </div>
              <button
                type="button"
                onClick={() => void disconnect()}
                className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:border-rose-300/40 hover:text-rose-200"
              >
                Leave
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5">
              {messages.length === 0 ? (
                <p className="text-center text-sm text-slate-400">
                  No messages yet. Say hello to the room.
                </p>
              ) : (
                messages.map((message) => {
                  const system = isSystemMessage(message.username);
                  const own = message.username === activeUser;

                  return (
                    <div
                      key={message.id}
                      className={`flex ${own && !system ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                          system
                            ? "border border-amber-300/20 bg-amber-300/10 text-amber-100"
                            : own
                              ? "bg-cyan-400 text-slate-950"
                              : "border border-white/10 bg-white/5 text-slate-100"
                        }`}
                      >
                        {!system && (
                          <p className="mb-1 text-xs font-semibold uppercase tracking-wide opacity-70">
                            {message.username}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words text-sm sm:text-base">
                          {message.message}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="flex gap-3 border-t border-white/10 px-5 py-4"
            >
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Type a message..."
                className="flex-1 rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none transition focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/20"
              />
              <button
                type="submit"
                className="rounded-2xl bg-cyan-400 px-5 py-3 font-medium text-slate-950 transition hover:bg-cyan-300"
              >
                Send
              </button>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
