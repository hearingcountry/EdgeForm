import { createDatabase } from "./database";
import { UploadsRepository } from "./modules/uploads/uploads.repository";
import type { WorkerBindings } from "./common/types/app-env";
import { createAppModule } from "./app.module";

const app = createAppModule();

export type { AppType } from "./app.module";
export { app };

export default {
  async scheduled(_event: ScheduledController, env: WorkerBindings) {
    await new UploadsRepository(createDatabase(env.DB)).sweep(env.UPLOADS);
  },
  fetch(request: Request, env: WorkerBindings, ctx: ExecutionContext) {
    return app.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<WorkerBindings>;
