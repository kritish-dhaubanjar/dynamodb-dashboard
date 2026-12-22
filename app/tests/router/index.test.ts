import { describe, expect, it } from "vitest";

import router from "@/router";

describe("router", () => {
  it("loads every page on demand", () => {
    const routes = router.getRoutes();

    expect(routes.length).toBeGreaterThan(0);
    // The component of a page that was loaded up front is an object.
    routes.forEach(({ components }) => expect(components?.default).toBeTypeOf("function"));
  });
});
