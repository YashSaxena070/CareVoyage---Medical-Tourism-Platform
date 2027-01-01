import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlaceMap } from "@/components/map/place-map";
import type { MapPlace } from "@/types/api";
import { readPosition } from "@/validations/common";
import { DICTIONARIES, show } from "../render";

const t = DICTIONARIES.en.common.map;
const places: MapPlace[] = [
  { kind: "HOSPITAL", name: "Test Hospital", detail: "1 Test Road", position: { latitude: 9.98, longitude: 76.28 }, distanceKm: null, demo: true },
  { kind: "STAY", name: "<img src=x onerror=alert(1)>", detail: null, position: { latitude: 9.99, longitude: 76.29 }, distanceKm: 1.6, demo: false },
];

describe("the map", () => {
  it("lists the places and asks the map server only after a click", async () => {
    const { user, container } = show(<PlaceMap places={places} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Test Hospital")).toBeInTheDocument();
    expect(container.innerHTML).not.toContain("tile.openstreetmap.org");
    await user.click(screen.getByRole("button", { name: t.show }));
    const map = await screen.findByRole("region", { name: t.title }, { timeout: 5000 });
    await waitFor(() => expect(map.querySelectorAll(".leaflet-marker-icon")).toHaveLength(2));
    expect(map).toHaveTextContent("OpenStreetMap contributors");
    expect(screen.getByRole("button", { name: t.zoomIn })).toBeInTheDocument();
    expect(map.querySelector("img[src=x]"), "a name is text and never markup").toBeNull();
  });
});

it.each([
  ["28.5245, 77.2066", { latitude: 28.5245, longitude: 77.2066 }],
  [" -33.9 18.4 ", { latitude: -33.9, longitude: 18.4 }],
  ["91, 10", null],
  ["10, 181", null],
  ["near the station", null],
  ["28.5", null],
])("reads the position %s", (text, expected) => expect(readPosition(text)).toEqual(expected));
