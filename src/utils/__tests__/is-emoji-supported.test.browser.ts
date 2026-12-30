import { describe, expect, it, vi } from "vitest";
import { isEmojiSupported } from "../is-emoji-supported";

describe("isEmojiSupported", () => {
  it("should return false when in a non-browser environment", () => {
    const originalCreateElement = document.createElement;

    document.createElement =
      undefined as unknown as typeof document.createElement;

    expect(isEmojiSupported("😊")).toBe(false);

    document.createElement = originalCreateElement;
  });

  it("should return true when an emoji is supported", () => {
    expect(isEmojiSupported("😊")).toBe(true);
    expect(isEmojiSupported("➖")).toBe(true);
    expect(isEmojiSupported("〰️")).toBe(true);
    expect(isEmojiSupported("™️")).toBe(true);
  });

  it("should return false when nothing is drawn on the canvas", () => {
    expect(isEmojiSupported("")).toBe(false);
    expect(isEmojiSupported(" ")).toBe(false);
    expect(isEmojiSupported("\u200B")).toBe(false);
  });

  it("should return false when a font draws a blank .notdef glyph", () => {
    const getImageDataSpy = vi
      .spyOn(CanvasRenderingContext2D.prototype, "getImageData")
      .mockImplementation((_sx, _sy, sw, sh) => new ImageData(sw, sh));

    try {
      expect(isEmojiSupported("🫫")).toBe(false);
    } finally {
      getImageDataSpy.mockRestore();
    }
  });

  it("should return false when an emoji is not supported", () => {
    expect(isEmojiSupported("😊😊")).toBe(false);
    expect(isEmojiSupported("�")).toBe(false);
  });
});
