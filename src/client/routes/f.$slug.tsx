import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { api, ApiClientError } from "@/client/lib/api";
import { FormPlayer } from "@/client/features/player/components/form-player";
import { Skeleton } from "@/client/components/ui/skeleton";
import { Button } from "@/client/components/ui/button";

export const Route = createFileRoute("/f/$slug")({
  component: PublicFormPage,
});

function PublicFormPage() {
  const { slug } = Route.useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["public-form", slug],
    queryFn: () => api.player.getBySlug(slug),
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-xl space-y-4">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-11 w-32 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    const message =
      error instanceof ApiClientError
        ? error.message
        : "This form could not be loaded.";
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <div className="space-y-2">
          <p className="font-mono text-xs text-muted-foreground">404</p>
          <h1 className="font-[var(--font-display)] text-2xl font-semibold tracking-tight">
            Form unavailable
          </h1>
          <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          render={<Link to="/" />}
          nativeButton={false}
        >
          Back to EdgeForm
        </Button>
      </div>
    );
  }

  return (
    <FormPlayer
      form={data.form}
      respondent={data.respondent}
      alreadySubmitted={data.alreadySubmitted}
      onRefresh={() => void refetch()}
    />
  );
}
