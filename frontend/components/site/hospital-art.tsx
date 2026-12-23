import { cn } from "@/lib/utils";

const SCHEMES = [
  { sky: "#e4eef1", wall: "#ffffff", side: "#cfe0e5", glass: "#2a4a6b", accent: "#0e7c7b", ground: "#cfe1d8", tree: "#3e8e6b" },
  { sky: "#e8f1ec", wall: "#fdfefd", side: "#cbded3", glass: "#0b6665", accent: "#17324f", ground: "#d3e2d6", tree: "#2c6b4f" },
  { sky: "#e6ecf4", wall: "#ffffff", side: "#c9d6e5", glass: "#17324f", accent: "#0e7c7b", ground: "#d0dfe0", tree: "#3e8e6b" },
  { sky: "#edf1ee", wall: "#ffffff", side: "#d6dfdc", glass: "#385a78", accent: "#3e8e6b", ground: "#d7e2d9", tree: "#0b6665" },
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

/** A drawing that stands in until the hospital uploads a photo. It never pretends to be the real building. */
export function HospitalArt({ seed, className }: { seed: string; className?: string }) {
  const next = random(seed);
  const c = SCHEMES[Math.floor(next() * SCHEMES.length)];
  const base = 222;
  const width = 170 + Math.round(next() * 50);
  const height = 116 + Math.round(next() * 34);
  const left = 128 + Math.round(next() * 40);
  const wingWidth = 74 + Math.round(next() * 34);
  const wingHeight = 62 + Math.round(next() * 26);
  const wingLeft = next() > 0.5 ? left - wingWidth + 1 : left + width - 1;
  const strips = next() > 0.45;
  const columns = Math.floor((width - 24) / 22);
  const floors = Math.floor((height - 34) / 21);
  const windows: { x: number; y: number; lit: boolean }[] = [];
  for (let f = 0; f < floors; f++) for (let i = 0; i < columns; i++) windows.push({ x: left + 14 + i * 22, y: base - height + 16 + f * 21, lit: next() > 0.82 });
  const door = left + width / 2;
  const trees = Array.from({ length: 6 }, (_, i) => ({ x: 24 + i * 84 + next() * 26, r: 11 + next() * 9 })).filter((t) => Math.abs(t.x - door) > 48);

  return (
    <svg viewBox="0 0 480 270" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={cn("h-full w-full", className)}>
      <rect width="480" height="270" fill={c.sky} />
      <path d={`M0 ${base - 28} Q 120 ${base - 66 - next() * 24} 250 ${base - 34} T 480 ${base - 44} V270 H0Z`} fill={c.side} opacity=".45" />
      <rect y={base} width="480" height="60" fill={c.ground} />
      <g>
        <rect x={wingLeft} y={base - wingHeight} width={wingWidth} height={wingHeight} fill={c.side} />
        {Array.from({ length: Math.floor((wingHeight - 14) / 18) }, (_, f) => (
          <rect key={f} x={wingLeft + 10} y={base - wingHeight + 11 + f * 18} width={wingWidth - 20} height="7" rx="1" fill={c.glass} opacity=".55" />
        ))}
      </g>
      <rect x={left} y={base - height} width={width} height={height} fill={c.wall} />
      <rect x={left} y={base - height} width={width} height="5" fill={c.accent} />
      {strips
        ? Array.from({ length: floors }, (_, f) => (
            <g key={f}>
              <rect x={left + 14} y={base - height + 16 + f * 21} width={width - 28} height="11" rx="1.5" fill={c.glass} opacity=".82" />
              {Array.from({ length: columns - 1 }, (_, i) => (
                <rect key={i} x={left + 33 + i * 22} y={base - height + 16 + f * 21} width="1.5" height="11" fill={c.wall} />
              ))}
            </g>
          ))
        : windows.map((w, i) => <rect key={i} x={w.x} y={w.y} width="13" height="12" rx="1.5" fill={w.lit ? c.accent : c.glass} opacity={w.lit ? 0.5 : 0.82} />)}
      <rect x={left + width / 2 - 24} y={base - 22} width="48" height="22" fill={c.glass} />
      <rect x={left + width / 2 - 34} y={base - 27} width="68" height="5" rx="1" fill={c.accent} />
      <path d={`M${left + width / 2} ${base - 22} v22`} stroke={c.wall} strokeWidth="1.5" />
      {trees.map((t, i) => (
        <g key={i} fill={c.tree}>
          <rect x={t.x - 1} y={base - t.r + 4} width="2" height={t.r + 3} opacity=".75" />
          <ellipse cx={t.x} cy={base - t.r - 5} rx={t.r * 0.78} ry={t.r} opacity=".72" />
        </g>
      ))}
      <path d={`M0 ${base + 24} H480`} stroke={c.wall} strokeWidth="2" strokeDasharray="16 12" opacity=".8" />
    </svg>
  );
}

export function HospitalPicture({ slug, imageId, alt, className }: { slug: string; imageId: string | null; alt?: string; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden bg-mist", className)}>
      {imageId ? (
        // Uploaded photos are already resized by the backend
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/v1/public/hospital-images/${imageId}`} alt={alt ?? ""} loading="lazy" className="absolute inset-0 size-full object-cover" />
      ) : (
        <HospitalArt seed={slug} className="absolute inset-0" />
      )}
    </div>
  );
}
