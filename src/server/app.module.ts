import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import type { AppEnv } from "./common/types/app-env";
import { exceptionFilter } from "./common/exceptions/exception.filter";
import { DatabaseModule } from "./database/database.module";
import { optionalAuthGuard } from "./common/guards/optional-auth.guard";
import { AuthModule } from "./modules/auth/auth.module";
import { FormsModule } from "./modules/forms/forms.module";
import { SubmissionsModule } from "./modules/submissions/submissions.module";
import { PlayerModule } from "./modules/player/player.module";
import { FunnelModule } from "./modules/funnel/funnel.module";
import { LogicModule } from "./modules/logic/logic.module";
import { AiModule } from "./modules/ai/ai.module";
import { UploadsModule } from "./modules/uploads/uploads.module";
import { AutomationModule } from "./modules/automation/automation.module";
import { PortableModule } from "./modules/portable/portable.module";
import { ReportsModule } from "./modules/reports/reports.module";
import { PilotModule } from "./modules/pilot/pilot.module";
import { HealthModule } from "./modules/health/health.module";
import { NotFoundException } from "./common/exceptions/http.exception";

/**
 * Root NestJS-inspired AppModule composing feature modules under `/api`.
 */
export function createAppModule() {
  const api = new Hono<AppEnv>().basePath("/api");

  api.use("*", async (c, next) => {
    const requestId = c.req.header("cf-ray") ?? crypto.randomUUID();
    c.set("requestId", requestId);
    c.header("X-Request-Id", requestId);
    await next();
  });

  api.use(
    "*",
    secureHeaders({
      xFrameOptions: "DENY",
      xContentTypeOptions: "nosniff",
      referrerPolicy: "strict-origin-when-cross-origin",
    })
  );

  api.use("*", async (c, next) => {
    if (c.env.ENVIRONMENT !== "development" && (c.env.APP_SECRET?.trim().length ?? 0) < 32) {
      return c.json({ error: { code: "SETUP_REQUIRED", message: "Workspace setup is incomplete." } }, 503);
    }
    await next();
  });
  api.use("*", DatabaseModule.middleware());
  api.use("*", optionalAuthGuard());

  api.route(HealthModule.basePath, HealthModule.register());
  api.route(AuthModule.basePath, AuthModule.register());
  api.route(FormsModule.basePath, FormsModule.register());
  api.route(SubmissionsModule.basePath, SubmissionsModule.register());
  api.route(FunnelModule.basePath, FunnelModule.register());
  api.route(PlayerModule.basePath, PlayerModule.register());
  api.route(LogicModule.basePath, LogicModule.register());
  api.route(AiModule.basePath, AiModule.register());
  api.route(UploadsModule.basePath, UploadsModule.register());
  api.route(AutomationModule.basePath, AutomationModule.register());
  api.route(PortableModule.basePath, PortableModule.register());
  api.route(ReportsModule.basePath, ReportsModule.register());
  api.route(PilotModule.basePath, PilotModule.register());

  api.notFound(() => {
    throw new NotFoundException("API endpoint not found.");
  });

  api.onError(exceptionFilter);

  return api;
}

export type AppType = ReturnType<typeof createAppModule>;
