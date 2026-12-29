import { test, expect } from "vitest";
import { place } from "./display";
test("never invent document page numbers", () => {
  expect(place({ paragraph: 5 })).toBe("Excerpt");
  expect(place({ page: 2 })).toBe("Page 2");
});
test("supports zero and fractional timestamps", () => {
  expect(place({ start: 0 })).toBe("0:00");
  expect(place({ start: 872.8 })).toBe("14:32");
});
