import { PILOT } from "@/shared/pilot";
import { BUNDLED_TEMPLATES } from "@/shared/templates";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../../common/types/app-env";
import { adminGuard } from "../../common/guards/admin.guard";
import { NotFoundException } from "../../common/exceptions/http.exception";
import { parseJsonBody } from "../../common/pipes/zod-validation.pipe";
import { FormsRepository } from "../forms/forms.repository";
import { FormsService } from "../forms/forms.service";
import { PortableService } from "./portable.service";

export function createPortableController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use("*", adminGuard(true));

  const getService = (c: { env: AppEnv["Bindings"]; get: (k: "db") => AppEnv["Variables"]["db"] }) =>
    new PortableService(
      new FormsService(new FormsRepository(c.get("db")), c.env.EDGEFORM_MODE === "hosted" ? PILOT.formsPerCreator : undefined)
    );

  router.get("/templates", (c) =>
    c.json({
      templates: [...BUNDLED_TEMPLATES].map(([id, doc]) => ({
        id,
        title: doc.form.title,
        description: doc.form.description,
        fieldCount: doc.form.fields.length,
      })),
    })
  );

  router.get("/templates/:id", (c) => {
    const doc = BUNDLED_TEMPLATES.get(c.req.param("id"));
    if (!doc) throw new NotFoundException("Template not found.");
    return c.json(doc);
  });

  router.get("/forms/:id/export", async (c) => {
    const user = c.get("user")!;
    const doc = await getService(c).exportForm(user.id, c.req.param("id"));
    return c.json(doc);
  });

  /** `?dryRun=true` returns only the compatibility report; an incompatible document answers 422. */
  router.post("/import", async (c) => {
    const user = c.get("user")!;
    const body = await parseJsonBody(c, z.unknown());
    const dryRun = c.req.query("dryRun") === "true";
    const result = await getService(c).importDocument(user.id, body, dryRun);
    if (!result.report.compatible) return c.json(result, 422);
    return c.json(result, dryRun ? 200 : 201);
  });

  return router;
}
