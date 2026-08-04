"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Bot, Loader2, Send, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ProgressSteps } from "@/components/progress-steps";
import { getStoredAppId } from "@/hooks/use-application";
import { api, ApiError } from "@/lib/api";

interface Msg {
  role: "assistant" | "user";
  text: string;
}

const FIELD_LABELS: Record<string, string> = {
  new_address: "New address",
  new_pincode: "PIN code",
  current_address: "Current address",
  mobile: "Mobile number",
  email: "Email",
  name: "Full name",
};

export default function ChatPage() {
  const router = useRouter();
  const [appId, setAppId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [missing, setMissing] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Kick off the conversation.
  useEffect(() => {
    const id = getStoredAppId();
    if (!id) {
      router.replace("/");
      return;
    }
    setAppId(id);
    api
      .startChat(id)
      .then((res) => {
        setMessages([{ role: "assistant", text: res.reply }]);
        setMissing(res.missing);
        setDone(res.done);
      })
      .catch(() => setError("Could not start the assistant. Is the backend running?"));
  }, [router]);

  // Auto-scroll on new messages.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  async function send() {
    const text = input.trim();
    if (!text || !appId || sending) return;
    setInput("");
    setError(null);
    setMessages((m) => [...m, { role: "user", text }]);
    setSending(true);
    try {
      const res = await api.sendMessage(appId, text);
      setMessages((m) => [...m, { role: "assistant", text: res.reply }]);
      setMissing(res.missing);
      setDone(res.done);
    } catch (e) {
      const msg =
        e instanceof ApiError && typeof e.detail === "string"
          ? e.detail
          : "Something went wrong sending your message.";
      setError(msg);
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <ProgressSteps current="chat" />

      <div className="mb-6">
        <h1 className="text-2xl font-bold">Assistant</h1>
        <p className="text-muted-foreground">
          I&apos;ll ask only for the details still missing from your form.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ---- Chat window ---- */}
        <Card className="lg:col-span-2">
          <CardContent className="flex h-[520px] flex-col p-0">
            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex gap-3 ${
                    m.role === "user" ? "flex-row-reverse" : ""
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      m.role === "assistant"
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-secondary-foreground"
                    }`}
                  >
                    {m.role === "assistant" ? (
                      <Bot className="h-4 w-4" />
                    ) : (
                      <User className="h-4 w-4" />
                    )}
                  </div>
                  <div
                    className={`max-w-[78%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm ${
                      m.role === "assistant"
                        ? "bg-secondary text-secondary-foreground"
                        : "bg-primary text-primary-foreground"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> thinking…
                </div>
              )}
            </div>

            {/* ---- Composer ---- */}
            <div className="border-t p-3">
              {error && (
                <p className="mb-2 text-xs text-destructive">{error}</p>
              )}
              <div className="flex items-end gap-2">
                <Textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  placeholder="Type your answer… (Enter to send, Shift+Enter for newline)"
                  className="min-h-[44px] resize-none"
                  disabled={done}
                />
                <Button onClick={send} disabled={sending || done || !input.trim()}>
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ---- Sidebar: remaining fields ---- */}
        <div className="space-y-4">
          <Card>
            <CardContent className="p-5">
              <h3 className="mb-3 text-sm font-semibold">Still needed</h3>
              {missing.length === 0 ? (
                <p className="text-sm text-emerald-600">
                  All required fields collected 🎉
                </p>
              ) : (
                <ul className="space-y-2">
                  {missing.map((f) => (
                    <li
                      key={f}
                      className="flex items-center gap-2 text-sm text-muted-foreground"
                    >
                      <span className="h-2 w-2 rounded-full bg-amber-400" />
                      {FIELD_LABELS[f] ?? f}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Button
            className="w-full"
            variant={done ? "default" : "outline"}
            onClick={() => router.push("/review")}
          >
            Continue to review <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
