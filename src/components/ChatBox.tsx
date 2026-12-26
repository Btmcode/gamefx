"use client";

import { useEffect, useRef, useState } from "react";
import type { MessageRow } from "@/lib/db";

export default function ChatBox({
  orderId,
  currentUserId,
  initialMessages,
  readOnly,
}: {
  orderId: string;
  currentUserId: string;
  initialMessages: MessageRow[];
  readOnly: boolean;
}) {
  const [messages, setMessages] = useState<MessageRow[]>(initialMessages);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (readOnly) return;
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${orderId}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.messages)) setMessages(data.messages);
        }
      } catch {
        /* ignore */
      }
    }, 8000);
    return () => clearInterval(t);
  }, [orderId, readOnly]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Mesaj gönderilemedi.");
      } else {
        setMessages((m) => [...m, data]);
        setText("");
      }
    } catch {
      setError("Ağ hatası oluştu.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-edge bg-panel p-5">
      <h3 className="mb-3 font-bold">Mesajlaşma</h3>
      <div ref={boxRef} className="max-h-80 space-y-2 overflow-y-auto pr-1">
        {messages.length === 0 && <p className="text-sm text-muted">Henüz mesaj yok. İlk mesajı yazın.</p>}
        {messages.map((m) => {
          const mine = m.senderId === currentUserId;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                  mine ? "bg-brand text-bg" : "bg-bg text-slate-100 border border-edge"
                }`}
              >
                <div className={`text-[11px] font-semibold ${mine ? "text-bg/70" : "text-brand"}`}>
                  {m.senderName} · {mounted ? new Date(m.createdAt).toLocaleString("tr-TR") : "—"}
                </div>
                {m.body}
              </div>
            </div>
          );
        })}
      </div>
      {readOnly ? (
        <p className="mt-3 text-xs text-muted">İptal edilmiş siparişte mesajlaşma kapalıdır.</p>
      ) : (
        <form onSubmit={send} className="mt-3 flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Mesajınız..."
            className="flex-1 rounded-lg border border-edge bg-bg px-3 py-2 text-white placeholder:text-muted focus:border-brand focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-brand px-4 py-2 font-bold text-bg transition hover:brightness-110 disabled:opacity-50"
          >
            Gönder
          </button>
        </form>
      )}
      {error && <p className="mt-2 text-sm text-down">{error}</p>}
    </div>
  );
}
