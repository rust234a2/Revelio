import { describe, expect, it } from "vitest";

describe("test scaffold", () => {
  it("runs in the configured jsdom environment", () => {
    expect(document.createElement("main")).toBeInstanceOf(HTMLElement);
  });
});
