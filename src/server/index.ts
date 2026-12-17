import { createAppModule } from "./app.module";

const app = createAppModule();

export type { AppType } from "./app.module";
export { app };

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    return app.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
