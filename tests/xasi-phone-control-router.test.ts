import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  launchInstalledApp: vi.fn(),
  searchYouTube: vi.fn(),
  setTorch: vi.fn(),
  openAirplaneModeSettings: vi.fn(),
}));

vi.mock("../lib/xasi/phone-control/android-actions", () => actions);

import { handleXasiPhoneVoiceCommand } from "../lib/xasi/phone-control/voice-command-router";

describe("XASI phone voice command router", () => {
  beforeEach(() => vi.clearAllMocks());

  it("opens WhatsApp from a Tamil voice command", async () => {
    expect(await handleXasiPhoneVoiceCommand("வாட்ஸ்அப் திற")).toMatchObject({ handled: true });
    expect(actions.launchInstalledApp).toHaveBeenCalledWith("com.whatsapp");
  });

  it("opens YouTube from an English voice command", async () => {
    expect(await handleXasiPhoneVoiceCommand("open YouTube")).toMatchObject({ handled: true });
    expect(actions.launchInstalledApp).toHaveBeenCalledWith("com.google.android.youtube");
  });

  it("routes YouTube search text", async () => {
    expect(await handleXasiPhoneVoiceCommand("YouTube search Tamil cooking")).toMatchObject({ handled: true });
    expect(actions.searchYouTube).toHaveBeenCalledWith("tamil cooking");
  });

  it("turns the torch on and off", async () => {
    await handleXasiPhoneVoiceCommand("torch on");
    await handleXasiPhoneVoiceCommand("டார்ச் அணை");
    expect(actions.setTorch).toHaveBeenNthCalledWith(1, true);
    expect(actions.setTorch).toHaveBeenNthCalledWith(2, false);
  });

  it("opens airplane mode settings without changing the restricted system toggle", async () => {
    expect(await handleXasiPhoneVoiceCommand("airplane mode")).toMatchObject({ handled: true });
    expect(actions.openAirplaneModeSettings).toHaveBeenCalledOnce();
  });

  it("leaves unrelated speech to the assistant conversation handler", async () => {
    expect(await handleXasiPhoneVoiceCommand("இன்று வானிலை எப்படி")).toEqual({ handled: false });
  });
});
