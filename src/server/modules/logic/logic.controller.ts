import { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { adminGuard } from "../../common/guards/admin.guard";
import { parseJsonBody } from "../../common/pipes/zod-validation.pipe";
import { LogicRepository } from "./logic.repository";
import { LogicService, evaluateLogicSchema } from "./logic.service";

/**
 * Conditional logic module. Exposes the field-source list and a stateless
 * evaluator used by the builder inspector and the player runtime.
 */
export function createLogicController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use("*", adminGuard(true));

  const getService = (c: { get: (k: "db") => AppEnv["Variables"]["db"] }) =>
    new LogicService(new LogicRepository(c.get("db")));

  router.get("/fields/:formId/options", async (c) => {
    const user = c.get("user")!;
    const result = await getService(c).listFieldOptions(
      user.id,
      c.req.param("formId")
    );
    return c.json(result);
  });

  router.post("/evaluate", async (c) => {
    const user = c.get("user")!;
    const body = await parseJsonBody(c, evaluateLogicSchema);
    const result = await getService(c).evaluate(user.id, body);
    return c.json(result);
  });

  return router;
}
