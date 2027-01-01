"use client";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

/** The answers come from the database in English. */
export function FaqList({ items }: { items: { question: string; answer: string }[] }) {
  return (
    <Accordion type="multiple" lang="en" className="space-y-3">
      {items.map((item) => (
        <AccordionItem key={item.question} value={item.question} className="sheet rounded-3xl border-0 px-6 not-last:border-b-0 sm:px-8">
          <AccordionTrigger className="items-center py-5.5 text-lg leading-snug font-medium text-ink-950 hover:text-brand-700 hover:no-underline">{item.question}</AccordionTrigger>
          <AccordionContent className="max-w-[68ch] pb-7 text-base leading-7 text-ink-800">{item.answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
