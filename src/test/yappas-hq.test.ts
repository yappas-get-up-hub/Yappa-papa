import { describe, expect, it } from "vitest";

import {
  YAPPAS_HQ_COVER_KEY,
  YAPPAS_HQ_RESTAURANT_ID,
  yappasHqCheckInId,
  yappasHqRestaurantFields,
} from "@/lib/yappas-hq";

describe("Yappas HQ Firestore seed shape", () => {
  it("uses a stable restaurant id and manual create fields", () => {
    expect(YAPPAS_HQ_RESTAURANT_ID).toBe("yappashq");
    const fields = yappasHqRestaurantFields("uid-1");
    expect(fields.source).toBe("manual");
    expect(fields.createdBy).toBe("uid-1");
    expect(fields.coverPhoto).toBe(YAPPAS_HQ_COVER_KEY);
    expect(fields.name).toBe("Yappas Headquarters");
    expect(fields.location.latitude).toBeCloseTo(38.8734);
    expect(fields.location.longitude).toBeCloseTo(-77.2269);
  });

  it("scopes the check-in id to the signed-in user", () => {
    expect(yappasHqCheckInId("abc")).toBe("yappashq_abc");
  });
});
