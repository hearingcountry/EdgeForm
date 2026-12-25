import { PILOT } from "@/shared/pilot";
import { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { adminGuard } from "../../common/guards/admin.guard";
import { runInBackground } from "../../common/guards/optional-auth.guard";
import { parseJsonBody } from "../../common/pipes/zod-validation.pipe";
import { logError } from "../../common/utils/logger.util";
import { FormsRepository } from "./forms.repository";
import { FormsService } from "./forms.service";
import {
  createFormSchema,
  replaceFieldsSchema,
  updateFormSchema,
} from "@/shared/schemas/form.schema";

export function createFormsController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use("*", adminGuard(true));

  const getService = (c: { env: AppEnv["Bindings"]; get: (k: "db") => AppEnv["Variables"]["db"] }) =>
    new FormsService(new FormsRepository(c.get("db")), c.env.EDGEFORM_MODE === "hosted" ? PILOT.formsPerCreator : undefined);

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
    const formId = c.req.param("id");
    const keys = await getService(c).deleteForm(user.id, formId);
    const bucket = c.env.UPLOADS;
    if (bucket && keys.length > 0) {
      runInBackground(c, deleteUploadObjects(bucket, keys, formId));
    }
    return c.json({ ok: true });
  });

  return router;
}

async function deleteUploadObjects(bucket: R2Bucket, keys: string[], formId: string) {
  for (let index = 0; index < keys.length; index += 1_000) {
    try {
      await bucket.delete(keys.slice(index, index + 1_000));
    } catch (error) {
      logError("form_upload_cleanup_failed", { formId, error: String(error) });
    }
  }
}
