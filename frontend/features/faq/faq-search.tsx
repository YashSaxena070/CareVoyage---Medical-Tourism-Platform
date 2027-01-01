"use client";

import { SearchIcon } from "lucide-react";
import { useState } from "react";
import { FaqList } from "@/components/site/faq-list";

interface Group {
  title: string;
  items: { question: string; answer: string }[];
}

export function FaqSearch({ groups, label, none, note }: { groups: Group[]; label: string; none: string; note?: string }) {
  const [text, setText] = useState("");
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = groups
    .map((g) => ({ ...g, items: g.items.filter((i) => words.every((w) => `${i.question} ${i.answer}`.toLowerCase().includes(w))) }))
    .filter((g) => g.items.length > 0);
  return (
    <>
      <label className="sheet flex max-w-2xl items-center gap-4 rounded-full py-2 ps-7 pe-2 shadow-float focus-within:ring-3 focus-within:ring-ring/60">
        <input type="search" aria-label={label} placeholder={label} value={text} onChange={(e) => setText(e.target.value)} className="h-14 min-w-0 flex-1 bg-transparent text-lg text-ink-950 outline-none placeholder:text-slate" />
        <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-600 text-white">
          <SearchIcon className="size-5" />
        </span>
      </label>
      {note && <p className="mt-4 text-sm text-slate">{note}</p>}
      <div aria-live="polite" className="mt-14 space-y-16">
        {found.length === 0 && <p className="text-slate">{none}</p>}
        {found.map((g) => (
          <section key={g.title} className="grid gap-x-12 gap-y-5 lg:grid-cols-[0.55fr_1.45fr]">
            <h2 className="display text-3xl lg:sticky lg:top-28 lg:self-start lg:text-4xl">{g.title}</h2>
            <FaqList items={g.items} />
          </section>
        ))}
      </div>
    </>
  );
}
