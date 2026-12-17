import { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { adminGuard } from "../../common/guards/admin.guard";
import { parseJsonBody } from "../../common/pipes/zod-validation.pipe";
import { FormsRepository } from "./forms.repository";
import { FormsService } from "./forms.service";
import {
  createFormSchema,
  replaceFieldsSchema,
  updateFormSchema,
} from "@/shared/schemas/form.schema";

export function createFormsController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use("*", adminGuard());

  const getService = (c: { get: (k: "db") => AppEnv["Variables"]["db"] }) =>
    new FormsService(new FormsRepository(c.get("db")));

  router.get("/", async (c) => {
    const user = c.get("user")!;
    const result = await getService(c).listOwnerForms(user.id);
    return c.json(result);
  });

  router.post("/", async (c) => {
    const user = c.get("user")!;
    const body = await parseJsonBody(c, createFormSchema);
    const form = await getService(c).createForm(user.id, body);
    return c.json({ form }, 201);
  });

  router.get("/:id", async (c) => {
    const user = c.get("user")!;
    const form = await getService(c).getOwnerFormDetail(
      user.id,
      c.req.param("id")
    );
    return c.json({ form });
  });

  router.patch("/:id", async (c) => {
    const user = c.get("user")!;
    const body = await parseJsonBody(c, updateFormSchema);
    const form = await getService(c).updateForm(
      user.id,
      c.req.param("id"),
      body
    );
    return c.json({ form });
  });

  router.put("/:id/fields", async (c) => {
    const user = c.get("user")!;
    const body = await parseJsonBody(c, replaceFieldsSchema);
    const form = await getService(c).replaceFields(
      user.id,
      c.req.param("id"),
      body
    );
    return c.json({ form });
  });

  router.post("/:id/duplicate", async (c) => {
    const user = c.get("user")!;
    const form = await getService(c).duplicateForm(user.id, c.req.param("id"));
    return c.json({ form }, 201);
  });

  router.delete("/:id", async (c) => {
    const user = c.get("user")!;
    await getService(c).deleteForm(user.id, c.req.param("id"));
    return c.json({ ok: true });
  });

  return router;
}
