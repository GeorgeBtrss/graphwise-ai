import { describe, expect, it } from "vitest";
import { chatRequestSchema } from "./chat.js";

describe("chatRequestSchema", () => {
  it("rejects an empty message", () => {
    const result = chatRequestSchema.safeParse({ message: "" });
    expect(result.success).toBe(false);
  });
});
