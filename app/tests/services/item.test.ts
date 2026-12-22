import axios from "axios";
import { describe, expect, it, vi } from "vitest";

import { getItem } from "@/services/item";

describe("getItem", () => {
  it("sends the keys unchanged, so that numbers keep their decimals", async () => {
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: {} });

    await getItem("users", { id: "1.5", name: "2.5" });

    expect(post).toHaveBeenCalledWith("/tables/users/items/get", { id: "1.5", name: "2.5" });
  });
});
