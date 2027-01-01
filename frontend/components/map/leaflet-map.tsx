"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { GeoPoint, MapPlace } from "@/types/api";
import { PIN } from "./pins";

export type Pin = Pick<MapPlace, "kind" | "name" | "position">;

const point = ({ latitude, longitude }: GeoPoint): L.LatLngTuple => [latitude, longitude];

/** The map itself. The pins carry the numbers of the list beside it, so that the colour is not the only hint. */
export default function LeafletMap({ places, onPick, className }: { places: Pin[]; onPick?: (position: GeoPoint) => void; className?: string }) {
  const t = useMessages("common").map;
  const frame = useRef<HTMLDivElement>(null);
  const pick = useRef(onPick);
  const pins = useRef<{ map: L.Map; layer: L.LayerGroup } | null>(null);

  useEffect(() => {
    pick.current = onPick;
  });
  useEffect(() => {
    // The wheel scrolls the page. Zooming works with the buttons, a double click and two fingers
    const map = L.map(frame.current!, { scrollWheelZoom: false, zoomControl: false }).setView([22.5, 79], 4);
    L.control.zoom({ zoomInTitle: t.zoomIn, zoomOutTitle: t.zoomOut }).addTo(map);
    map.attributionControl.setPrefix(false);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
    }).addTo(map);
    map.on("click", (e) => {
      const { lat, lng } = e.latlng.wrap();
      pick.current?.({ latitude: Number(lat.toFixed(5)), longitude: Number(lng.toFixed(5)) });
    });
    pins.current = { map, layer: L.layerGroup().addTo(map) };
    return () => {
      pins.current = null;
      map.remove();
    };
  }, [t]);
  useEffect(() => {
    const { map, layer } = pins.current!;
    layer.clearLayers();
    places.forEach((p, i) => {
      // Names come from people. As text nodes they can never turn into markup
      const text = document.createElement("span");
      text.dir = "auto";
      text.textContent = p.name;
      L.marker(point(p.position), { icon: L.divIcon({ className: cn("grid! place-items-center rounded-full border-2 border-white text-sm font-semibold text-white shadow-float", PIN[p.kind]), html: String(i + 1), iconSize: [30, 30] }), title: `${t.kinds[p.kind]}: ${p.name}` })
        .bindPopup(text)
        .addTo(layer);
    });
    // A picked position must not move away under the pointer
    if (places.length > 0 && !(onPick && map.getZoom() > 4)) map.fitBounds(L.latLngBounds(places.map((p) => point(p.position))), { padding: [48, 48], maxZoom: 14 });
  }, [places, onPick, t]);

  return <div ref={frame} dir="ltr" role="region" aria-label={t.title} className={cn("isolate h-88 w-full overflow-hidden rounded-2xl", onPick && "[&_.leaflet-grab]:cursor-crosshair", className)} />;
}
