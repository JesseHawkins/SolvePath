import { describe, expect, it } from "vitest";
import { leftovers } from "./clip-clean.ts";

describe("leftovers", () => {
  it("accepts a clip with only a picture and format tags", () => {
    expect(
      leftovers({
        format: { tags: { major_brand: "isom", encoder: "Lavf" } },
        streams: [{ codec_type: "video", tags: { language: "und", DURATION: "00:00:15" } }],
      }),
    ).toEqual([]);
  });

  it("finds a place, a time, a phone model, and sound", () => {
    const found = leftovers({
      format: { tags: { "com.apple.quicktime.location.ISO6709": "x", creation_time: "x" } },
      streams: [
        { codec_type: "video", tags: { "com.apple.quicktime.model": "x" } },
        { codec_type: "audio" },
      ],
    });
    expect(found).toEqual([
      'tag "com.apple.quicktime.location.ISO6709"',
      'tag "creation_time"',
      'tag "com.apple.quicktime.model"',
      'track "audio"',
    ]);
  });
});
