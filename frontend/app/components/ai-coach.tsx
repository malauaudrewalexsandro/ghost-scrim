"use client";
import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import AiFace, { type Mood } from "./ai-face";
import { useCurrentCoachView } from "./coach-view";
import { clearRows, createRow, listRows, usePreference } from "./store";

type Lang = "id" | "en";
/** `local` messages are written by us: they cost no tokens and are not sent to the model. */
type Message = { role: "user" | "assistant"; content: string; mood?: Mood; local?: boolean };

// Menu guides are fixed text, so moving between menus uses no tokens.
const GUIDES: Record<string, Record<Lang, string>> = {
  "/utility-map": {
    id: "Ini Utility Map, coach. Pilih lawan dan map, lalu geser waktu ronde buat lihat dari mana mereka biasa pakai skill. Klik titiknya buat lihat ronde buktinya.",
    en: "This is Utility Map, coach. Pick an opponent and a map, then move the round timer to see where they cast from. Click a point to see the rounds behind it.",
  },
  "/tells": {
    id: "Ini Tells, coach. Di sini kelihatan tanda awal serangan tim dan site mana yang biasanya menyusul.",
    en: "This is Tells, coach. It shows a team's early attack signals and which site usually follows.",
  },
  "/self-scout": {
    id: "Ini Self-Scout, coach. Kita cek kebiasaan tim sendiri yang gampang dibaca lawan, plus cara memvariasikannya.",
    en: "This is Self-Scout, coach. We check our own habits that opponents can read, and how to vary them.",
  },
  "/operator": {
    id: "Ini Operator & Economy, coach. Lihat siapa pegang Operator, posisinya, dan di jenis buy apa.",
    en: "This is Operator & Economy, coach. See who holds the Operator, where, and in which buy rounds.",
  },
  "/players": {
    id: "Ini Player Tendency, coach. Pilih satu pemain buat lihat kebiasaan skill, Operator, dan trade kill-nya.",
    en: "This is Player Tendency, coach. Pick one player to see their ability, Operator and trade habits.",
  },
  "/game-plan": {
    id: "Ini Game Plan, coach. Poin yang lo simpan dari menu lain terkumpul di sini, bisa diedit lalu dicetak.",
    en: "This is Game Plan, coach. Points you saved in other menus land here to edit and print.",
  },
  "/round-lab": {
    id: "Ini Round Lab, coach. Klik map buat taruh maksimal lima pemain kita, nanti kelihatan mana yang dekat skill defender.",
    en: "This is Round Lab, coach. Click the map to place up to five of our players and see who is near defender utility.",
  },
  "/guess": {
    id: "Ini Guess the Enemy, coach. Tebak site dari skill yang muncul, lalu adu skor sama AI.",
    en: "This is Guess the Enemy, coach. Guess the site from the abilities shown and race the AI's score.",
  },
};

const TEXT = {
  id: {
    explain: "Jelasin menu", clear: "Hapus chat", hello: "Halo coach, mau dibantu apa?", small: "Hati-hati coach, sampelnya kecil.",
    placeholder: "Tanya coach Ghost...", send: "Kirim", thinking: "Bentar coach, gue cek datanya...",
    quick: [
      ["Analisis", "Analisis data yang lagi gue buka. Apa pola paling penting?"],
      ["Saran", "Kasih saran taktik konkret buat tim kita dari data ini."],
      ["What if", "What if mereka lagi eco atau force buy? Apa bedanya dibanding full buy?"],
    ],
  },
  en: {
    explain: "Explain menu", clear: "Clear chat", hello: "Hi coach, how can I help?", small: "Careful coach, this is a small sample.",
    placeholder: "Ask coach Ghost...", send: "Send", thinking: "One moment coach, checking the data...",
    quick: [
      ["Analyze", "Analyze the data I have open. What is the most important pattern?"],
      ["Advice", "Give our team concrete tactical advice from this data."],
      ["What if", "What if they are on an eco or force buy? How does it differ from a full buy?"],
    ],
  },
};

export default function AiCoach() {
  const pathname = usePathname();
  const view = useCurrentCoachView();
  const [open, setOpen] = useState(false);
  const [savedLang, setLang] = usePreference("coach_lang");
  const lang: Lang = savedLang === "en" ? "en" : "id";
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState(0);
  const log = useRef<HTMLDivElement>(null);
  const text = TEXT[lang];
  const last = messages.at(-1);
  const talking = last?.role === "assistant" && typed < last.content.length;

  function add(message: Message) {
    setTyped(0);
    setMessages((list) => [...list, message]);
  }

  // Earlier chats come back after a reload.
  useEffect(() => {
    let live = true;
    listRows<Message>("coach-messages")
      .then((rows) => {
        const saved = rows.slice(-30).map(({ role, content }) => ({ role, content }));
        if (live) setMessages((list) => [...saved, ...list]);
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  function clearChat() {
    setTyped(0);
    setMessages([{ role: "assistant", content: text.hello, local: true }]);
    void clearRows("coach-messages").catch(() => {});
  }

  // A new menu (or language) replaces the previous guide instead of piling up.
  useEffect(() => {
    const content = GUIDES[pathname]?.[lang] ?? TEXT[lang].hello;
    setTyped(0);
    setMessages((list) => [...(list.at(-1)?.local ? list.slice(0, -1) : list), { role: "assistant", content, local: true }]);
  }, [pathname, lang]);

  useEffect(() => {
    if (!talking) return;
    const timer = window.setTimeout(() => setTyped((n) => n + 3), 30);
    return () => window.clearTimeout(timer);
  }, [talking, typed]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [open, busy, messages, typed]);

  async function ask(question: string) {
    if (busy || !question.trim()) return;
    const asked: Message = { role: "user", content: question.trim() };
    const history = [...messages, asked]
      .filter((m) => !m.local)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
    add(asked);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menu: pathname,
          lang,
          messages: history,
          team: view.team || null,
          map: view.map || null,
          patch: view.patch || null,
          screen: (view.screen ?? []).slice(0, 20).map((line) => line.slice(0, 300)),
        }),
      });
      const body = (await response.json()) as { reply?: string; mood?: Mood; detail?: unknown };
      if (!response.ok || !body.reply) {
        throw new Error(typeof body.detail === "string" ? body.detail : "The coach could not answer.");
      }
      add({ role: "assistant", content: body.reply, mood: body.mood });
      // One after the other, so the question is stored before its answer. A database error must not hide the reply.
      const reply = body.reply.slice(0, 4000);
      void createRow("coach-messages", { menu: pathname, role: "user", content: asked.content })
        .then(() => createRow("coach-messages", { menu: pathname, role: "assistant", content: reply, mood: body.mood ?? null }))
        .catch(() => {});
    } catch (error) {
      // Errors are local so they are not sent back to the model as its own words.
      add({ role: "assistant", content: error instanceof Error ? error.message : "The coach could not answer.", mood: "kaget", local: true });
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void ask(input);
  }

  const mood: Mood = busy ? "mikir" : (last?.mood ?? (view.alert ? "kaget" : "santai"));
  const position = "fixed bottom-24 right-3 z-30 print:hidden lg:bottom-4 lg:right-4";

  if (!open) {
    return (
      <button type="button" aria-label="Open AI coach" onClick={() => setOpen(true)}
        className={`${position} w-24 overflow-hidden rounded-2xl border-[3px] border-[#22b14c] shadow-xl`}>
        <AiFace mood={mood} talking={talking} />
      </button>
    );
  }

  return (
    <section aria-label="AI coach" className={`${position} glass flex max-h-[calc(100vh-7rem)] w-[min(340px,calc(100vw-24px))] flex-col gap-2 rounded-3xl !bg-ink/95 p-3`}>
      <div className="flex items-center justify-between gap-2">
        <p className="heading">Coach Ghost</p>
        <div className="flex items-center gap-2">
          <button type="button" className="chip !px-3 !py-1 text-xs" onClick={() => setLang(lang === "id" ? "en" : "id")} aria-label="Change language">
            {lang.toUpperCase()}
          </button>
          <button type="button" aria-label="Close AI coach" className="text-muted hover:text-bone" onClick={() => setOpen(false)}>
            <X size={18} />
          </button>
        </div>
      </div>
      <div className="mx-auto w-full max-w-[220px] shrink-0 overflow-hidden rounded-2xl border-[3px] border-[#22b14c]">
        <AiFace mood={mood} talking={talking} />
      </div>
      {view.team && <p className="text-center text-xs text-muted">{view.team} · {view.map}</p>}
      <div ref={log} className="min-h-20 flex-1 space-y-2 overflow-y-auto" role="log">
        {messages.map((m, i) => (
          <p key={i} className={`whitespace-pre-wrap rounded-2xl border border-line px-3 py-2 text-sm ${m.role === "user" ? "ml-8 bg-raise" : "mr-4 bg-panel"}`}>
            {i === messages.length - 1 && m.role === "assistant" ? m.content.slice(0, typed) : m.content}
          </p>
        ))}
        {view.alert && !busy && <p className="text-xs text-heat">{text.small}</p>}
        {busy && <p className="text-sm text-muted">{text.thinking}</p>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className="chip !px-3 !py-1 text-xs" disabled={busy}
          onClick={() => add({ role: "assistant", content: GUIDES[pathname]?.[lang] ?? text.hello, local: true })}>
          {text.explain}
        </button>
        <button type="button" className="chip !px-3 !py-1 text-xs" disabled={busy} onClick={clearChat}>
          {text.clear}
        </button>
        {text.quick.map(([label, question]) => (
          <button key={label} type="button" className="chip !px-3 !py-1 text-xs" disabled={busy} onClick={() => void ask(question)}>
            {label}
          </button>
        ))}
      </div>
      <form className="flex gap-2" onSubmit={submit}>
        <input className="field" value={input} maxLength={1000} placeholder={text.placeholder} aria-label={text.placeholder}
          onChange={(e) => setInput(e.target.value)} />
        <button type="submit" className="chip" disabled={busy || !input.trim()}>{text.send}</button>
      </form>
    </section>
  );
}
