import { and, eq, inArray, like, sql } from "drizzle-orm";
import type { Database, UserRow } from "../../database";
import { fileUploads, forms, sessions, users } from "../../database";
import { UPLOAD_OBJECT_PREFIX } from "../uploads/uploads.repository";

export class AuthRepository {
  constructor(private readonly db: Database) {}

  /**
   * Deletes the user. Sessions, forms and everything under those forms (fields,
   * responses, uploads, funnel and delivery rows) cascade. Returns null when no
   * user matched; otherwise the R2 keys of the uploads that were removed.
   */
  async deleteAccount(userId: string): Promise<string[] | null> {
    const ownedFormIds = this.db.select({ id: forms.id }).from(forms).where(eq(forms.ownerId, userId));
    // Capture object keys in the same batch as the cascading delete, as FormsRepository.deleteForm does.
    const [objects, removed] = await this.db.batch([
      this.db
        .select({ key: fileUploads.storageKey })
        .from(fileUploads)
        .where(and(
          inArray(fileUploads.formId, ownedFormIds),
          like(fileUploads.storageKey, `${UPLOAD_OBJECT_PREFIX}%`)
        )),
      this.db.delete(users).where(eq(users.id, userId)).returning({ id: users.id }),
    ]);
    if (removed.length === 0) return null;
    return objects.map(({ key }) => key);
  }

  async findUserByGoogleSub(googleSub: string): Promise<UserRow | null> {
    const rows = await this.db
      .select()
      .from(users)
      .where(eq(users.googleSub, googleSub))
      .limit(1);
    return rows[0] ?? null;
  }

  async findUserByEmail(email: string): Promise<UserRow | null> {
    const rows = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);
    return rows[0] ?? null;
  }

  async upsertOAuthUser(input: {
    googleSub: string | null;
    email: string;
    name: string;
    avatarUrl: string | null;
    role: UserRow["role"];
  }): Promise<UserRow> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const now = Date.now();

    const existing =
      (input.googleSub
        ? await this.findUserByGoogleSub(input.googleSub)
        : null) ?? (await this.findUserByEmail(normalizedEmail));

    if (existing) {
      const updated = await this.db
        .update(users)
        .set({
          googleSub: input.googleSub ?? existing.googleSub,
          email: normalizedEmail,
          name: input.name,
          avatarUrl: input.avatarUrl ?? existing.avatarUrl,
          role: input.role,
          updatedAt: now,
        })
        .where(eq(users.id, existing.id))
        .returning();
      return updated[0]!;
    }

    const inserted = await this.db
      .insert(users)
      .values({
        id: crypto.randomUUID(),
        googleSub: input.googleSub,
        email: normalizedEmail,
        name: input.name,
        avatarUrl: input.avatarUrl,
        role: input.role,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return inserted[0]!;
  }

  async createSession(input: {
    sessionIdHash: string;
    userId: string;
    expiresAt: number;
  }): Promise<void> {
    await this.db.insert(sessions).values({
      id: input.sessionIdHash,
      userId: input.userId,
      expiresAt: input.expiresAt,
      createdAt: Date.now(),
    });
  }

  async deleteSession(sessionIdHash: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.id, sessionIdHash));
  }

  async countUsers(): Promise<number> {
    const rows = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(users);
    return Number(rows[0]?.count ?? 0);
  }
}
