import { cn } from "@/lib/utils";

/** Times of the day. All of them use the colours of the website. */
const SCHEMES = [
  { sky: ["#8fa2ff", "#d8c9ff", "#ffe1ee"], glow: "#fff3f8", hills: ["#b9b4f3", "#9b97ea", "#7f7bdc"], wall: ["#ffffff", "#dfe0fb"], side: "#c3c5f2", glass: "#5d64d6", lit: "#ffd9a8", tree: "#5f5cc0", ground: ["#a7a6ec", "#7f7ddb"] },
  { sky: ["#74b5ff", "#bcd6ff", "#eef4ff"], glow: "#ffffff", hills: ["#b4cdf8", "#93b1ef", "#7594e2"], wall: ["#ffffff", "#e1ebfc"], side: "#c4d5f4", glass: "#4a7bdc", lit: "#fff0c9", tree: "#4e74c9", ground: ["#a3bdf2", "#7c9ae4"] },
  { sky: ["#5a4bd4", "#a970dd", "#ffb3cf"], glow: "#ffd9e6", hills: ["#9a6fd6", "#7a55c4", "#5b3fae"], wall: ["#f7ecff", "#d3bff2"], side: "#b295e0", glass: "#5236ac", lit: "#ffd08a", tree: "#46308f", ground: ["#7a55c4", "#533aa3"] },
  { sky: ["#0f1240", "#2c2f8c", "#7d6fe0"], glow: "#b9b4ff", hills: ["#4a49ac", "#343489", "#232462"], wall: ["#a9aef0", "#6d72cf"], side: "#5257b4", glass: "#232766", lit: "#ffdc9b", tree: "#1b1c52", ground: ["#34358c", "#1e1f59"] },
];

/** Repeatable random numbers, so a hospital always gets the same picture. */
function random(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
const round = (n: number) => Math.round(n * 10) / 10;

/** A drawing that stands in until the hospital uploads a photo. It never pretends to be the real building. */
export function HospitalArt({ seed, aside, className }: { seed: string; aside?: boolean; className?: string }) {
  const next = random(seed);
  const scheme = Math.floor(next() * SCHEMES.length);
  const c = SCHEMES[scheme];
  const id = `art-${seed.replace(/[^a-z0-9]/gi, "")}`;
  const base = 224;
  const width = 164 + Math.round(next() * 46);
  const height = 112 + Math.round(next() * 40);
  const place = 134 + Math.round(next() * 44);
  const left = aside ? 452 - width : place;
  const wingWidth = 78 + Math.round(next() * 34);
  const wingHeight = 58 + Math.round(next() * 26);
  const wingLeft = next() > 0.5 || aside ? left - wingWidth + 10 : left + width - 10;
  const columns = Math.floor((width - 26) / 20);
  const floors = Math.floor((height - 34) / 19);
  const windows = Array.from({ length: floors * columns }, (_, i) => ({ x: left + 15 + (i % columns) * 20, y: base - height + 17 + Math.floor(i / columns) * 19, lit: next() > (scheme === 3 ? 0.45 : 0.76) }));
  const sun = { x: round(aside ? 150 + next() * 80 : 70 + next() * 340), y: round((aside ? 84 : 46) + next() * (aside ? 8 : 40)), r: round((aside ? 13 : 20) + next() * (aside ? 5 : 12)) };
  const door = left + width / 2;
  const hill = (top: number, swing: number) => `M0 ${round(base - top)} C 90 ${round(base - top - swing * next())} 170 ${round(base - top + 14)} 262 ${round(base - top - swing * 0.4)} S 400 ${round(base - top - swing * next())} 480 ${round(base - top + 6)} V270 H0Z`;
  const hills = [hill(64, 60), hill(40, 40), hill(20, 22)];
  const trees = Array.from({ length: 7 }, (_, i) => ({ x: round(14 + i * 72 + next() * 26), r: round(12 + next() * 13) })).filter((t) => Math.abs(t.x - door) > 44);

  return (
    <svg viewBox="0 0 480 270" preserveAspectRatio={aside ? "xMaxYMax slice" : "xMidYMid slice"} aria-hidden="true" className={cn("h-full w-full", className)}>
      <defs>
        <linearGradient id={`${id}-sky`} x2="0" y2="1">
          <stop stopColor={c.sky[0]} />
          <stop offset=".55" stopColor={c.sky[1]} />
          <stop offset=".95" stopColor={c.sky[2]} />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop stopColor={c.glow} />
          <stop offset=".2" stopColor={c.glow} stopOpacity=".75" />
          <stop offset="1" stopColor={c.glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-wall`} x2="1" y2="1">
          <stop stopColor={c.wall[0]} />
          <stop offset="1" stopColor={c.wall[1]} />
        </linearGradient>
        <linearGradient id={`${id}-ground`} x2="0" y2="1">
          <stop stopColor={c.ground[0]} />
          <stop offset="1" stopColor={c.ground[1]} />
        </linearGradient>
      </defs>
      <rect width="480" height="270" fill={`url(#${id}-sky)`} />
      <circle cx={sun.x} cy={sun.y} r={sun.r * 5} fill={`url(#${id}-glow)`} opacity=".8" />
      <circle cx={sun.x} cy={sun.y} r={sun.r} fill={c.glow} opacity=".9" />
      <path d={hills[0]} fill={c.hills[0]} opacity=".55" />
      <path d={hills[1]} fill={c.hills[1]} opacity=".6" />
      <rect x={wingLeft} y={base - wingHeight} width={wingWidth} height={wingHeight + 4} rx="7" fill={c.side} />
      {Array.from({ length: Math.floor((wingHeight - 14) / 16) }, (_, f) => (
        <rect key={f} x={wingLeft + 13} y={base - wingHeight + 12 + f * 16} width={wingWidth - 26} height="6.5" rx="3.2" fill={c.glass} opacity=".5" />
      ))}
      <rect x={left} y={base - height} width={width} height={height + 4} rx="11" fill={`url(#${id}-wall)`} />
      {windows.map((w, i) => (
        <rect key={i} x={w.x} y={w.y} width="12.5" height="10.5" rx="3" fill={w.lit ? c.lit : c.glass} opacity={w.lit ? 0.95 : 0.55} />
      ))}
      <path d={`M${door - 23} ${base + 3} v-15 a11 11 0 0 1 11 -11 h24 a11 11 0 0 1 11 11 v15z`} fill={c.glass} />
      <path d={`M${door - 1} ${base - 20} v23`} stroke={c.wall[0]} strokeWidth="1.5" opacity=".7" />
      <path d={hills[2]} fill={c.hills[2]} opacity=".32" />
      <rect y={base} width="480" height="60" fill={`url(#${id}-ground)`} />
      {trees.map((t, i) => (
        <g key={i} fill={c.tree}>
          <rect x={t.x - 1.2} y={round(base - t.r + 2)} width="2.4" height={round(t.r + 6)} rx="1.2" opacity=".8" />
          <circle cx={t.x} cy={round(base - t.r - 2)} r={t.r} opacity=".72" />
          <circle cx={round(t.x - t.r * 0.3)} cy={round(base - t.r * 1.3 - 2)} r={round(t.r * 0.5)} fill="#fff" opacity=".16" />
        </g>
      ))}
      <ellipse cx={door} cy={base + 24} rx="150" ry="9" fill="#fff" opacity=".16" />
    </svg>
  );
}

/** `aside` leaves room for a card on the left. */
export function HospitalPicture({ slug, imageId, alt, aside, className }: { slug: string; imageId: string | null; alt?: string; aside?: boolean; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden bg-mist", className)}>
      {imageId ? (
        // Uploaded photos are already resized by the backend
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/v1/public/hospital-images/${imageId}`} alt={alt ?? ""} loading="lazy" className="absolute inset-0 size-full object-cover" />
      ) : (
        <HospitalArt seed={slug} aside={aside} className="absolute inset-0" />
      )}
    </div>
  );
}
