"use client";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

/** The answers come from the database in English. */
export function FaqList({ items }: { items: { question: string; answer: string }[] }) {
  return (
    <Accordion type="multiple" lang="en" className="border-y border-line">
      {items.map((item) => (
        <AccordionItem key={item.question} value={item.question}>
          <AccordionTrigger className="py-5 text-base font-semibold text-navy-950 hover:text-teal-700 hover:no-underline">{item.question}</AccordionTrigger>
          <AccordionContent className="max-w-[68ch] pb-6 text-base leading-7 text-navy-800">{item.answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
