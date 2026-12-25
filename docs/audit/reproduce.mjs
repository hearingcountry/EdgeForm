// Local observations only. No network or production data.
import { createHarness } from "../../tests/integration/harness.ts";
import { createDatabase } from "../../src/server/database/index.ts";
import { FormsRepository } from "../../src/server/modules/forms/forms.repository.ts";
import { computeFunnelAnalytics } from "../../src/server/modules/funnel/funnel.service.ts";
import { useBuilderStore } from "../../src/client/features/builder/store/useBuilderStore.ts";

const current = useBuilderStore.getState;
current().hydrate({ id: "demo", title: "A", fields: [] });
current().updateMeta({ title: "B" });
const pending = current().form;
current().updateMeta({ title: "C" });
current().markSaved(pending, pending);
console.log("Late save (expected C, true):", current().form.title, current().metaDirty);

const events = ["opened", "started", "abandoned", "submitted"].map((event, i) => ({
  sessionKey: "one", event, fieldId: i === 1 || i === 2 ? "q" : null, createdAt: i + 1,
}));
const { completed, abandoned } = computeFunnelAnalytics([{ id: "q", label: "Q" }], events);
console.log("Final outcomes (expected 1, 0):", completed, abandoned);

const harness = await createHarness("audit");
try {
  const { db } = harness;
  await db.exec("INSERT INTO users(id,email,name,created_at,updated_at) VALUES('one','demo@example.org','Demo',1,1)");
  const prepare = db.prepare.bind(db);
  const counts = [];
  db.prepare = (query) => {
    const statement = prepare(query);
    const bind = statement.bind.bind(statement);
    statement.bind = (...args) => {
      counts.push(args.length);
      return bind(...args);
    };
    return statement;
  };
  const repo = new FormsRepository(createDatabase(db));
  for (let n = 1; n <= 101; n++) {
    await prepare(`INSERT INTO forms(id,owner_id,slug,title,theme_json,settings_json,created_at,updated_at)
      VALUES(?,'one',?,'Demo','{}','{}',1,1)`).bind(String(n), "demo-" + n).run();
    if (![1, 25, 99, 100, 101].includes(n)) continue;
    counts.length = 0;
    const rows = await repo.listByOwner("one");
    console.log("Forms:", n, "rows:", rows.length, "bound values per statement:", counts.join(", "));
  }
} finally {
  harness.close();
}
