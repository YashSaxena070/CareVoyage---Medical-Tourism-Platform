"use client";

import { SearchIcon } from "lucide-react";
import { useState } from "react";
import { FaqList } from "@/components/site/faq-list";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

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
      <InputGroup className="max-w-md">
        <InputGroupAddon>
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput type="search" aria-label={label} placeholder={label} value={text} onChange={(e) => setText(e.target.value)} />
      </InputGroup>
      {note && <p className="mt-4 text-sm text-slate">{note}</p>}
      <div aria-live="polite" className="mt-10 space-y-12">
        {found.length === 0 && <p className="text-slate">{none}</p>}
        {found.map((g) => (
          <section key={g.title} className="grid gap-x-10 gap-y-4 lg:grid-cols-[0.5fr_1.5fr]">
            <h2 className="display text-2xl">{g.title}</h2>
            <FaqList items={g.items} />
          </section>
        ))}
      </div>
    </>
  );
}
