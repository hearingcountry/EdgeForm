import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { AppEnv } from "../../common/types/app-env";
import { AuthRepository } from "./auth.repository";
import { AuthService } from "./auth.service";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
} from "../../common/guards/optional-auth.guard";
import {
  ForbiddenException,
  UnauthorizedException,
} from "../../common/exceptions/http.exception";
import { sanitizeReturnPath } from "../../common/utils/crypto.util";
import { parseJsonBody } from "../../common/pipes/zod-validation.pipe";
import { deleteUploadObjects } from "../uploads/uploads.service";
import { deleteAccountSchema, devLoginSchema } from "@/shared/schemas/auth.schema";

const OAUTH_STATE_COOKIE = "edgeform_oauth_state";
const OAUTH_VERIFIER_COOKIE = "edgeform_oauth_verifier";
const OAUTH_REDIRECT_COOKIE = "edgeform_oauth_redirect";

function isSecureRequest(url: string): boolean {
  return url.startsWith("https://");
}

export function createAuthController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  const getService = (c: { get: (k: "db") => AppEnv["Variables"]["db"]; env: AppEnv["Bindings"] }) =>
    new AuthService(new AuthRepository(c.get("db")), c.env);

  router.get("/me", (c) => {
    const service = getService(c);
    return c.json({
      user: c.get("user"),
      hosted: c.env.EDGEFORM_MODE === "hosted",
      devAuthEnabled: service.isDevAuthEnabled(),
      googleOAuthConfigured: service.isGoogleOAuthConfigured(),
    });
  });

  router.get("/google", (c) => {
    const service = getService(c);
    const url = new URL(c.req.url);
    const secure = isSecureRequest(c.req.url);
    const returnTo = sanitizeReturnPath(c.req.query("redirect"), "/dashboard");

    const { url: authUrl, state, codeVerifier } =
      service.createGoogleAuthorization(url.origin);

    const cookieOpts = {
      httpOnly: true,
      sameSite: "Lax" as const,
      secure,
      path: "/",
      maxAge: 600,
    };

    setCookie(c, OAUTH_STATE_COOKIE, state, cookieOpts);
    setCookie(c, OAUTH_VERIFIER_COOKIE, codeVerifier, cookieOpts);
    setCookie(c, OAUTH_REDIRECT_COOKIE, returnTo, cookieOpts);

    return c.redirect(authUrl, 302);
  });

  router.get("/google/callback", async (c) => {
    const service = getService(c);
    const url = new URL(c.req.url);
    const secure = isSecureRequest(c.req.url);

    const code = c.req.query("code");
    const state = c.req.query("state");
    const oauthError = c.req.query("error");

    const storedState = getCookie(c, OAUTH_STATE_COOKIE);
    const codeVerifier = getCookie(c, OAUTH_VERIFIER_COOKIE);
    const returnTo = sanitizeReturnPath(
      getCookie(c, OAUTH_REDIRECT_COOKIE),
      "/dashboard"
    );

    deleteCookie(c, OAUTH_STATE_COOKIE, { path: "/" });
    deleteCookie(c, OAUTH_VERIFIER_COOKIE, { path: "/" });
    deleteCookie(c, OAUTH_REDIRECT_COOKIE, { path: "/" });

    if (oauthError || !code || !state) {
      const target = new URL(returnTo, url.origin);
      target.searchParams.set("auth_error", oauthError || "cancelled");
      return c.redirect(target.pathname + target.search, 302);
    }

    const { rawSessionToken, user } = await service.completeGoogleCallback({
      requestOrigin: url.origin,
      code,
      state,
      storedState,
      codeVerifier,
    });

    setCookie(c, SESSION_COOKIE_NAME, rawSessionToken, {
      httpOnly: true,
      sameSite: "Lax",
      secure,
      path: "/",
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });

    // Respondents returning to root/dashboard land cleanly on the requested form or home
    const destination =
      returnTo === "/dashboard" && user.role === "respondent" ? "/" : returnTo;

    return c.redirect(destination, 302);
  });

  router.post("/dev-login", async (c) => {
    const service = getService(c);
    const body = await parseJsonBody(c, devLoginSchema);
    const { rawSessionToken, user } = await service.devLogin(body);

    setCookie(c, SESSION_COOKIE_NAME, rawSessionToken, {
      httpOnly: true,
      sameSite: "Lax",
      secure: isSecureRequest(c.req.url),
      path: "/",
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });

    return c.json({ user });
  });

  router.post("/logout", async (c) => {
    const service = getService(c);
    const session = c.get("session");
    await service.logout(session?.id ?? null);
    deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
    return c.json({ ok: true });
  });

  // Deletes the account and every form it owns. Only the owner or an admin may call it.
  router.delete("/users/:id", async (c) => {
    const user = c.get("user");
    if (!user) throw new UnauthorizedException("Please sign in to continue.");
    const userId = c.req.param("id");
    if (user.id !== userId && user.role !== "admin") {
      throw new ForbiddenException("Only the account owner or an administrator can delete this account.");
    }
    await parseJsonBody(c, deleteAccountSchema);
    const keys = await getService(c).deleteAccount(userId);
    if (c.env.UPLOADS && keys.length > 0) {
      await deleteUploadObjects(c.env.UPLOADS, keys, userId);
    }
    if (user.id === userId) deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
    return c.json({ ok: true });
  });

  return router;
}
