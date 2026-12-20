import { describe, expect, it } from "vitest";
import { checkVisionMedia, resolveMime, MAX_IMAGE_BYTES } from "./vision-media";

describe("vision media validation", () => {
  it("accepts images and audio", () => {
    expect(checkVisionMedia("image/png", 100)).toMatchObject({ ok: true, kind: "image" });
    expect(checkVisionMedia("audio/mp4", 100)).toMatchObject({ ok: true, kind: "audio" });
  });
  it("rejects video of any type", () => {
    for (const m of ["video/mp4", "VIDEO/webm", "video/quicktime"]) expect(checkVisionMedia(m, 1).ok).toBe(false);
  });
  it("rejects unsupported and oversize files", () => {
    expect(checkVisionMedia("image/heic", 1).ok).toBe(false);
    expect(checkVisionMedia("application/pdf", 1).ok).toBe(false);
    expect(checkVisionMedia("image/jpeg", MAX_IMAGE_BYTES + 1).ok).toBe(false);
  });
  it("derives MIME from extension when the picker gives none", () => {
    expect(resolveMime(null, "file:///a/b.PNG?x=1")).toBe("image/png");
    expect(resolveMime("application/octet-stream", "voice.m4a")).toBe("audio/mp4");
    expect(resolveMime("image/webp", "x")).toBe("image/webp");
  });
});
