import type { ReactNode } from "react";
import { ArrowUpRightIcon } from "lucide-react";
import type { ModelName } from "@/features/organ/atlas";
import { OrganPicture } from "./decor";
import { SiteLink } from "./site-link";
import { Words } from "./words";

/** The violet window at the end of a page. A model floats in it. */
export function CallToAction({ title, text, href, label, model = "dna", children }: { title: string; text: string; href: string; label: string; model?: ModelName; children?: ReactNode }) {
  return (
    <section className="rests px-2 py-3 sm:px-3">
      <div className="window violet">
        <span aria-hidden="true" className="orb orb-sky drift start-[42%] top-[-30%] -z-10 hidden w-[26rem] [--shine:0.4] lg:block" />
        <span aria-hidden="true" className="orb orb-pink drift end-[-6%] bottom-[-46%] -z-10 w-[32rem] [--shine:0.16] [animation-delay:-8s] lg:[--shine:0.45]" />
        <div className="page-width relative py-20 md:py-28">
          <div className="lift pointer-events-none absolute end-[2%] top-1/2 -z-10 hidden w-[min(27rem,34vw)] [--lift:3rem] md:block">
            <OrganPicture model={model} size="poster" className="bob w-full -translate-y-1/2" />
          </div>
          <div className="md:max-w-[62%]">
            <h2 data-reveal="words" className="display text-[2.6rem] text-white! md:text-7xl">
              <Words text={title} />
            </h2>
            <p data-reveal="" className="mt-5 max-w-xl text-lg leading-8 text-white">{text}</p>
            <div data-reveal="" className="mt-9 flex flex-wrap gap-3">
              <SiteLink href={href} className="group/go inline-flex min-h-14 items-center gap-4 rounded-full bg-white py-2 ps-7 pe-2 text-lg font-medium text-ink-950 shadow-[0_1.5rem_3rem_-1.25rem_rgb(10_8_60/0.7)] outline-none transition-colors hover:bg-brand-100 focus-visible:ring-4 focus-visible:ring-white/70">
                {label}
                <span className="grid size-10 place-items-center rounded-full bg-ink-950 text-white transition-transform duration-500 ease-out group-hover/go:rotate-45 rtl:group-hover/go:-rotate-45">
                  <ArrowUpRightIcon className="size-5 rtl:-scale-x-100" aria-hidden="true" />
                </span>
              </SiteLink>
              {children}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
