import { describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin } from "./harness";

describe("Hosted form limit", () => {
  it("never lets concurrent creates or duplicates exceed the owner quota", async () => {
    const h = await createHarness("pilot-form-limit", {
      EDGEFORM_MODE: "hosted", CREATOR_EMAILS: "creator@example.com",
    });
    const cookie = await loginAsAdmin(h, "creator@example.com");
    const create = (title: string) => h.fetch("/api/forms", {
      cookie, method: "POST", body: JSON.stringify({ title }),
    });
    const { body: { form } } = await create("Seed");
    for (let i = 1; i < 24; i++) expect((await create(`Form ${i}`)).status).toBe(201);

    // Five creates race for the last free slot. Exactly one may succeed.
    const racing = await Promise.all(Array.from({ length: 5 }, (_, i) => create(`Race ${i}`)));
    expect(racing.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    expect((await h.fetch("/api/forms", { cookie })).body.forms).toHaveLength(25);

    const duplicate = await h.fetch(`/api/forms/${form.id}/duplicate`, { cookie, method: "POST" });
    expect(duplicate.status).toBe(409);
    expect((await h.fetch("/api/forms", { cookie })).body.forms).toHaveLength(25);
  });
});
