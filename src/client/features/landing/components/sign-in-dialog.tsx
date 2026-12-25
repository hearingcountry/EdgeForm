import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import type { AuthMeResponse } from "@/shared/types";
import { ApiClientError } from "@/client/lib/api";
import { useDevLogin } from "@/client/features/auth/hooks/useAuth";
import { GoogleSignInButton } from "@/client/features/auth/components/google-sign-in-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/client/components/ui/dialog";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import { Badge } from "@/client/components/ui/badge";
import { Separator } from "@/client/components/ui/separator";

interface SignInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  auth: AuthMeResponse | undefined;
}

export function SignInDialog({ open, onOpenChange, auth }: SignInDialogProps) {
  const navigate = useNavigate();
  const devLogin = useDevLogin();
  const [email, setEmail] = React.useState("admin@example.com");
  const [name, setName] = React.useState("EdgeForm Admin");

  const handleDevSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { user } = await devLogin.mutateAsync({ email, name });
      toast.success(`Signed in as ${user.email}`);
      onOpenChange(false);
      if (user.role === "admin" || user.role === "creator") {
        await navigate({ to: "/dashboard" });
      }
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Could not sign in"
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Sign in to EdgeForm</DialogTitle>
          <DialogDescription>
            {auth?.hosted ? "Hosted beta is invitation-only. Use the Google account that received access." : "Use an invited Google account to manage forms on this installation."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {auth?.googleOAuthConfigured ? (
            <GoogleSignInButton className="w-full" size="lg" />
          ) : (
            <div className="rounded-lg border border-border bg-muted/45 p-3.5 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">
                Google OAuth is not configured yet
              </p>
              <p className="mt-1">
                Set <code className="font-mono">GOOGLE_CLIENT_ID</code> and{" "}
                <code className="font-mono">GOOGLE_CLIENT_SECRET</code> in{" "}
                <code className="font-mono">.dev.vars</code> or run{" "}
                <code className="font-mono">pnpm run setup</code>.
              </p>
            </div>
          )}

          {auth?.devAuthEnabled && (
            <>
              <div className="relative flex items-center py-1">
                <Separator className="flex-1" />
                <span className="px-2.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                  Local Dev Bypass
                </span>
                <Separator className="flex-1" />
              </div>

              <form onSubmit={handleDevSubmit} className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-foreground">
                    Quick local sign-in
                  </span>
                  <Badge variant="warning" className="text-[10px]">
                    DEV ONLY
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => {
                      setEmail("admin@example.com");
                      setName("EdgeForm Admin");
                    }}
                  >
                    Use Admin preset
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => {
                      setEmail("respondent@example.com");
                      setName("Demo Respondent");
                    }}
                  >
                    Use Respondent preset
                  </Button>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="signin-dev-email">Email</Label>
                    <Input
                      id="signin-dev-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="signin-dev-name">Display name</Label>
                    <Input
                      id="signin-dev-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={devLogin.isPending}
                >
                  {devLogin.isPending ? "Signing in..." : "Sign in locally"}
                </Button>
              </form>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
