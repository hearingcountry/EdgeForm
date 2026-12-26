import {
  Google,
  decodeIdToken,
  generateCodeVerifier,
  generateState,
  OAuth2RequestError,
} from "arctic";
import type { WorkerBindings } from "../../common/types/app-env";
import { AuthRepository } from "./auth.repository";
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from "../../common/exceptions/http.exception";
import {
  generateSecureToken,
  sha256Hex,
  timingSafeStringEqual,
} from "../../common/utils/crypto.util";
import {
  SESSION_TTL_MS,
  accessRole,
} from "../../common/guards/optional-auth.guard";
import type { DevLoginInput, User } from "@/shared/types";
import { logInfo } from "../../common/utils/logger.util";

interface GoogleIdTokenClaims {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export class AuthService {
  constructor(
    private readonly authRepo: AuthRepository,
    private readonly env: WorkerBindings
  ) {}

  isGoogleOAuthConfigured(): boolean {
    return Boolean(
      this.env.GOOGLE_CLIENT_ID?.trim() &&
        this.env.GOOGLE_CLIENT_SECRET?.trim() &&
        !this.env.GOOGLE_CLIENT_ID.startsWith("your-google-client-id")
    );
  }

  isDevAuthEnabled(): boolean {
    return (
      this.env.ENVIRONMENT === "development" &&
      this.env.DEV_AUTH_BYPASS === "true"
    );
  }

  private getGoogleClient(requestOrigin: string): Google {
    if (!this.isGoogleOAuthConfigured()) {
      throw new BadRequestException(
        "Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET."
      );
    }
    const baseUrl = (this.env.APP_BASE_URL || requestOrigin).replace(/\/$/, "");
    const redirectUri = `${baseUrl}/api/auth/google/callback`;
    return new Google(
      this.env.GOOGLE_CLIENT_ID!,
      this.env.GOOGLE_CLIENT_SECRET!,
      redirectUri
    );
  }

  createGoogleAuthorization(requestOrigin: string): {
    url: string;
    state: string;
    codeVerifier: string;
  } {
    const google = this.getGoogleClient(requestOrigin);
    const state = generateState();
    const codeVerifier = generateCodeVerifier();
    const url = google.createAuthorizationURL(state, codeVerifier, [
      "openid",
      "profile",
      "email",
    ]);
    url.searchParams.set("prompt", "select_account");
    return {
      url: url.toString(),
      state,
      codeVerifier,
    };
  }

  async completeGoogleCallback(input: {
    requestOrigin: string;
    code: string;
    state: string;
    storedState: string | undefined;
    codeVerifier: string | undefined;
  }): Promise<{ rawSessionToken: string; user: User }> {
    if (!input.storedState || !input.codeVerifier) {
      throw new BadRequestException("OAuth session expired. Please try again.");
    }

    const stateValid = await timingSafeStringEqual(
      input.state,
      input.storedState
    );
    if (!stateValid) {
      throw new BadRequestException("Invalid OAuth state parameter.");
    }

    const google = this.getGoogleClient(input.requestOrigin);
    let claims: GoogleIdTokenClaims;
    try {
      const tokens = await google.validateAuthorizationCode(
        input.code,
        input.codeVerifier
      );
      claims = decodeIdToken(tokens.idToken()) as GoogleIdTokenClaims;
    } catch (error) {
      if (error instanceof OAuth2RequestError) {
        throw new UnauthorizedException(
          `Google sign-in failed: ${error.code}`
        );
      }
      throw new UnauthorizedException("Could not verify Google sign-in.");
    }

    if (!claims.sub || !claims.email) {
      throw new UnauthorizedException(
        "Google account did not return an email address."
      );
    }
    if (claims.email_verified === false) {
      throw new ForbiddenException(
        "Your Google email address must be verified before signing in."
      );
    }

    const role = accessRole(claims.email, this.env);

    const userRow = await this.authRepo.upsertOAuthUser({
      googleSub: claims.sub,
      email: claims.email,
      name: claims.name?.trim() || claims.email.split("@")[0] || "User",
      avatarUrl: claims.picture ?? null,
      role: role === "admin" ? "admin" : "respondent",
    });

    const rawSessionToken = await this.issueSession(userRow.id);
    logInfo("user_authenticated", {
      provider: "google",
      userId: userRow.id,
      role,
    });

    return {
      rawSessionToken,
      user: {
        id: userRow.id,
        email: userRow.email,
        name: userRow.name,
        avatarUrl: userRow.avatarUrl,
        role,
        createdAt: userRow.createdAt,
      },
    };
  }

  async devLogin(
    input: DevLoginInput
  ): Promise<{ rawSessionToken: string; user: User }> {
    if (!this.isDevAuthEnabled()) {
      throw new ForbiddenException(
        "Dev login is disabled outside local development."
      );
    }

    const role = accessRole(input.email, this.env);

    const userRow = await this.authRepo.upsertOAuthUser({
      googleSub: null,
      email: input.email,
      name: input.name,
      avatarUrl: null,
      role: role === "admin" ? "admin" : "respondent",
    });

    const rawSessionToken = await this.issueSession(userRow.id);
    logInfo("user_authenticated", {
      provider: "dev_bypass",
      userId: userRow.id,
      role,
    });

    return {
      rawSessionToken,
      user: {
        id: userRow.id,
        email: userRow.email,
        name: userRow.name,
        avatarUrl: userRow.avatarUrl,
        role,
        createdAt: userRow.createdAt,
      },
    };
  }

  async logout(sessionIdHash: string | null): Promise<void> {
    if (!sessionIdHash) return;
    await this.authRepo.deleteSession(sessionIdHash);
  }

  /** Returns the R2 keys to delete; the caller owns the bucket. */
  async deleteAccount(userId: string): Promise<string[]> {
    const keys = await this.authRepo.deleteAccount(userId);
    if (!keys) throw new NotFoundException("Account not found.");
    return keys;
  }

  private async issueSession(userId: string): Promise<string> {
    const rawToken = generateSecureToken(32);
    const sessionIdHash = await sha256Hex(rawToken);
    await this.authRepo.createSession({
      sessionIdHash,
      userId,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    return rawToken;
  }
}
