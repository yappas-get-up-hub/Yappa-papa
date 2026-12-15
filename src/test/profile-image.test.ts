import { describe, expect, it } from "vitest";

import {
  centeredCrop,
  clampCrop,
  cropSourceRect,
  MAX_PROFILE_ZOOM,
  zoomCrop,
} from "@/lib/profile-image";

const landscape = { width: 2000, height: 1000 };
const FRAME = 200;

describe("profile photo repositioning", () => {
  it("starts centered with the short side filling the frame", () => {
    expect(centeredCrop(landscape, FRAME)).toEqual({ zoom: 1, x: -100, y: 0 });
    expect(cropSourceRect(centeredCrop(landscape, FRAME), landscape, FRAME)).toEqual({
      x: 500,
      y: 0,
      side: 1000,
    });
  });

  it("keeps the image covering the frame when dragged too far", () => {
    expect(clampCrop({ zoom: 1, x: 50, y: 30 }, landscape, FRAME)).toEqual({ zoom: 1, x: 0, y: 0 });
    expect(clampCrop({ zoom: 1, x: -999, y: -999 }, landscape, FRAME)).toEqual({
      zoom: 1,
      x: -200,
      y: 0,
    });
  });

  it("limits zoom and keeps the frame's center fixed when zooming", () => {
    const zoomed = zoomCrop(centeredCrop(landscape, FRAME), 2, landscape, FRAME);
    expect(zoomed).toEqual({ zoom: 2, x: -300, y: -100 });
    // Same center of the image (1000, 500) stays in the middle of the frame.
    const source = cropSourceRect(zoomed, landscape, FRAME);
    expect(source.x + source.side / 2).toBe(1000);
    expect(source.y + source.side / 2).toBe(500);
    expect(clampCrop({ zoom: 99, x: 0, y: 0 }, landscape, FRAME).zoom).toBe(MAX_PROFILE_ZOOM);
    expect(clampCrop({ zoom: 0.2, x: 0, y: 0 }, landscape, FRAME).zoom).toBe(1);
  });
});
