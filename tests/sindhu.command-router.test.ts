import { describe, expect, it } from "vitest";
import { matchesEmergencyPhrase, routeCommand } from "../lib/sindhu/command-parser";

describe("routeCommand", () => {
  it("routes English dialer requests without placing a call", () => {
    expect(routeCommand("call +1 (415) 555-0123")).toEqual({
      kind: "call",
      number: "+14155550123",
    });
  });

  it("normalizes Tamil numerals in dialer requests", () => {
    expect(routeCommand("அழை ௧௨௩௪௫௬௭௮௯௦", "ta")).toEqual({
      kind: "call",
      number: "1234567890",
    });
  });

  it("routes a destination to a Maps handoff", () => {
    expect(routeCommand("directions to Chennai")).toEqual({
      kind: "navigate",
      destination: "Chennai",
    });
  });

  it("routes Tamil camera and YouTube requests", () => {
    expect(routeCommand("கேமரா திற", "ta")).toEqual({ kind: "camera" });
    expect(routeCommand("YouTube search Carnatic flute", "en")).toEqual({
      kind: "youtube-search",
      query: "Carnatic flute",
    });
  });

  it("recognizes only a configured emergency phrase during an active session", () => {
    expect(matchesEmergencyPhrase("சிந்து பாதுகாப்பு சொல்", "சிந்து பாதுகாப்பு சொல்")).toBe(true);
    expect(matchesEmergencyPhrase("help", "sindhu safety phrase")).toBe(false);
    expect(matchesEmergencyPhrase("anything", "no")).toBe(false);
  });

  it("keeps ordinary questions on the AI path", () => {
    expect(routeCommand("Explain quantum entanglement", "en")).toEqual({
      kind: "assistant-question",
      text: "Explain quantum entanglement",
    });
  });
});
