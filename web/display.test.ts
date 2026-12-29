import { test, expect } from "vitest";
import { place, passageGroups } from "./display";
test("never invent document page numbers", () => {
  expect(place({ paragraph: 5 })).toBe("Excerpt");
  expect(place({ page: 2 })).toBe("Page 2");
});
test("supports zero and fractional timestamps", () => {
  expect(place({ start: 0 })).toBe("0:00");
  expect(place({ start: 872.8 })).toBe("14:32");
});

test("keeps cited indexes visible without duplicating or renumbering passages", () => {
  expect(
    passageGroups("Source [3], again [3], also [2] and invalid [8]", 4),
  ).toEqual({ primary: [1, 2], extra: [0, 3], cited: true });
});
test("an excerpt without a citation never gets a cited label", () => {
  expect(passageGroups("Related passage", 3)).toEqual({
    primary: [0],
    extra: [1, 2],
    cited: false,
  });
  expect(passageGroups("", 0).primary).toEqual([]);
});
