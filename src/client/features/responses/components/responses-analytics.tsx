import type {
  DailySubmissionPoint,
  FieldAnalyticsItem,
} from "@/shared/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/client/components/ui/card";
import { Badge } from "@/client/components/ui/badge";

interface ResponsesAnalyticsProps {
  totalSubmissions: number;
  dailyTimeline: DailySubmissionPoint[];
  fields: FieldAnalyticsItem[];
}

function formatShortDay(isoDate: string): string {
  const [, month, day] = isoDate.split("-");
  return `${month}/${day}`;
}

export function ResponsesAnalytics({
  totalSubmissions,
  dailyTimeline,
  fields,
}: ResponsesAnalyticsProps) {
  const visualizable = fields.filter(
    (f) =>
      f.type === "single_choice" ||
      f.type === "multiple_choice" ||
      f.type === "dropdown" ||
      f.type === "rating"
  );

  const maxDaily = Math.max(1, ...dailyTimeline.map((d) => d.count));

  if (totalSubmissions === 0) {
    return (
      <Card>
        <CardContent className="py-14 text-center">
          <p className="text-sm font-medium text-foreground">
            No responses to visualize yet
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Share your form link to see response velocity, choice breakdowns,
            and rating averages appear here in real time.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* 14-Day Response Velocity Card */}
      {dailyTimeline.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm">
                  Submissions — Last 14 Days
                </CardTitle>
                <CardDescription className="text-xs tabular-nums">
                  {dailyTimeline[0]?.date} to {dailyTimeline.at(-1)?.date} (UTC days)
                </CardDescription>
              </div>
              <Badge variant="secondary" className="font-mono tabular-nums">
                {dailyTimeline.reduce((acc, d) => acc + d.count, 0)} in 14d
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <div
              className="grid h-28 items-end gap-1.5 pt-2"
              style={{
                gridTemplateColumns: `repeat(${dailyTimeline.length}, minmax(0, 1fr))`,
              }}
            >
              {dailyTimeline.map((point) => {
                const ratio = point.count / maxDaily;
                const heightPct =
                  point.count === 0 ? 6 : Math.max(14, Math.round(ratio * 100));
                return (
                  <div
                    key={point.date}
                    title={`${point.date}: ${point.count} submission${point.count === 1 ? "" : "s"}`}
                    className="group flex h-full flex-col items-center justify-end gap-1.5"
                  >
                    <div className="flex w-full flex-1 items-end">
                      <div
                        className="w-full origin-bottom rounded-t-sm transition-opacity duration-150 group-hover:opacity-100"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor:
                            point.count > 0
                              ? "var(--foreground)"
                              : "var(--muted)",
                          opacity: point.count > 0 ? 0.85 : 0.7,
                        }}
                      />
                    </div>
                    <span className="hidden font-mono text-[9px] text-muted-foreground tabular-nums sm:block">
                      {formatShortDay(point.date)}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-muted-foreground tabular-nums">
        Breakdowns cover all {totalSubmissions} responses, not only the last 14 days.
      </p>

      {visualizable.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm font-medium text-foreground">
              Text-only form responses
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Choice and rating charts appear automatically when your form
              includes Single Choice, Checkboxes, Dropdown, or Rating questions.
              Switch to the All Responses tab to inspect individual answers.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visualizable.map((item) => (
            <Card key={item.fieldId}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-sm leading-snug">
                      {item.label}
                    </CardTitle>
                    <CardDescription className="mt-0.5 text-xs tabular-nums">
                      {item.totalAnswered} of {totalSubmissions} answered (
                      {Math.round((item.totalAnswered / totalSubmissions) * 100)}
                      %)
                    </CardDescription>
                  </div>
                  {item.averageRating !== undefined && (
                    <Badge
                      variant="secondary"
                      className="font-mono tabular-nums"
                    >
                      Avg {item.averageRating.toFixed(2)}
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {item.distribution.map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-foreground">
                        {bar.label}
                      </span>
                      <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
                        {bar.count} ({bar.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full w-full origin-left rounded-full bg-foreground/85 transition-transform duration-240 ease-[var(--ease-out)]"
                        style={{
                          transform: `scaleX(${Math.min(1, Math.max(0, bar.percentage / 100))})`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
