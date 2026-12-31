import { describe, expect, test } from "bun:test";
import {
  isAllowedInitialUrl,
  isAllowedRedirectUrl,
  parseAllowedImageType,
  safeFallback,
} from "../src/modules/feeds/media-guard";

describe("media proxy guard", () => {
  test("initial URL allows only Letterboxd posters and Cover Art Archive release paths", () => {
    expect(isAllowedInitialUrl("https://a.ltrbxd.com/resized/film-poster/123.jpg")?.hostname).toBe("a.ltrbxd.com");
    expect(
      isAllowedInitialUrl("https://coverartarchive.org/release/76df3287-6cda-33eb-8e9a-044b5e15ffdd/front-250")
        ?.hostname,
    ).toBe("coverartarchive.org");

    // Arbitrary archive.org uploads and non-HTTPS URLs must be rejected as initial inputs.
    expect(isAllowedInitialUrl("https://archive.org/download/attacker/xss.svg")).toBeNull();
    expect(isAllowedInitialUrl("https://ia800100.us.archive.org/0/items/attacker/xss.svg")).toBeNull();
    expect(isAllowedInitialUrl("https://coverartarchive.org/arbitrary")).toBeNull();
    expect(isAllowedInitialUrl("http://a.ltrbxd.com/poster.jpg")).toBeNull();
    expect(isAllowedInitialUrl("https://evil.example/poster.jpg")).toBeNull();
  });

  test("redirect hops stay scoped to the initial provider's hosts over HTTPS", () => {
    expect(
      isAllowedRedirectUrl(
        new URL("https://archive.org/download/mbid-123/thumb250.jpg"),
        "coverartarchive.org",
      ),
    ).toBe(true);
    expect(
      isAllowedRedirectUrl(
        new URL("https://dn711103.ca.archive.org/0/items/mbid-123/thumb250.jpg"),
        "coverartarchive.org",
      ),
    ).toBe(true);
    expect(
      isAllowedRedirectUrl(new URL("https://evil.example/x.jpg"), "coverartarchive.org"),
    ).toBe(false);
    expect(
      isAllowedRedirectUrl(new URL("http://archive.org/download/mbid-123/x.jpg"), "coverartarchive.org"),
    ).toBe(false);
    expect(
      isAllowedRedirectUrl(new URL("https://archive.org/download/x.jpg"), "a.ltrbxd.com"),
    ).toBe(false);
    expect(
      isAllowedRedirectUrl(new URL("https://a.ltrbxd.com/resized/poster.jpg"), "a.ltrbxd.com"),
    ).toBe(true);
  });

  test("MIME allowlist accepts raster images only and blocks SVG/HTML", () => {
    expect(parseAllowedImageType("image/jpeg")).toBe("image/jpeg");
    expect(parseAllowedImageType("image/jpeg; charset=binary")).toBe("image/jpeg");
    expect(parseAllowedImageType("image/png")).toBe("image/png");
    expect(parseAllowedImageType("image/webp")).toBe("image/webp");
    expect(parseAllowedImageType("image/avif")).toBe("image/avif");
    expect(parseAllowedImageType("image/svg+xml")).toBeNull();
    expect(parseAllowedImageType("image/svg+xml; charset=utf-8")).toBeNull();
    expect(parseAllowedImageType("text/html")).toBeNull();
    expect(parseAllowedImageType(null)).toBeNull();
  });

  test("fallback paths allow only local /posters/ and /covers/ assets", () => {
    expect(safeFallback("/posters/club-kid.jpg")).toBe("/posters/club-kid.jpg");
    expect(safeFallback("/covers/01.jpg")).toBe("/covers/01.jpg");
    expect(safeFallback("https://evil.example/a.jpg")).toBeNull();
    expect(safeFallback("/posters/../etc/passwd")).toBeNull();
  });
});
