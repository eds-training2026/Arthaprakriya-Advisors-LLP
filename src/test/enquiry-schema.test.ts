import { describe, expect, it } from "vitest";

import { enquirySchema } from "@/lib/enquiry-schema";

describe("advisor enquiry rules", () => {
  it("accepts a name and phone number with everything else left empty", () => {
    const result = enquirySchema.safeParse({ name: "Asha Rao", phone: "+91 98765 43210", email: "", interest: "", message: "" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBeUndefined();
  });

  it("rejects an enquiry without a name", () => {
    expect(enquirySchema.safeParse({ name: " ", phone: "+91 98765 43210" }).success).toBe(false);
  });

  it("rejects an enquiry without a valid phone number", () => {
    expect(enquirySchema.safeParse({ name: "Asha Rao", phone: "abc" }).success).toBe(false);
    expect(enquirySchema.safeParse({ name: "Asha Rao", phone: "" }).success).toBe(false);
  });

  it("rejects a malformed email but allows a correct one", () => {
    expect(enquirySchema.safeParse({ name: "Asha Rao", phone: "9876543210", email: "not-an-email" }).success).toBe(false);
    expect(enquirySchema.safeParse({ name: "Asha Rao", phone: "9876543210", email: "asha@example.com" }).success).toBe(true);
  });
});
