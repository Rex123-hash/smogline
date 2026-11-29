import { describe, expect, it } from "vitest";
import { GEO_OPTIONS, geoProblem, roundedPlace } from "@/lib/geo";

describe("geolocation helpers", () => {
  it("names each browser error so the message can say what to do", () => {
    expect(geoProblem(1)).toBe("denied");
    expect(geoProblem(2)).toBe("unavailable");
    expect(geoProblem(3)).toBe("timeout");
    expect(geoProblem(99)).toBe("unavailable");
  });

  it("rounds a position to about 1 km before it is used", () => {
    expect(roundedPlace("My location", 28.66789, 77.45123)).toEqual({ name: "My location", lat: 28.67, lon: 77.45 });
  });

  it("asks for a coarse, cached position with a 15 s limit", () => {
    expect(GEO_OPTIONS).toEqual({ enableHighAccuracy: false, maximumAge: 600_000, timeout: 15_000 });
  });
});
