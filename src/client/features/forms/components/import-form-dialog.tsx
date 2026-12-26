import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  portableApi,
  type CompatibilityReport,
} from "@/client/lib/api-portable";
import {
  useImportPortableDocument,
  usePortableTemplates,
} from "@/client/features/forms/hooks/usePortable";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/client/components/ui/dialog";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";

interface ImportFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Three steps in one dialog: pick a source, review the compatibility report, import as a draft. */
export function ImportFormDialog({ open, onOpenChange }: ImportFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
        <ImportSteps onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** Mounted only while the dialog is open, so its state resets on every open. */
function ImportSteps({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const templates = usePortableTemplates(true);
  const importDoc = useImportPortableDocument();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [source, setSource] = React.useState<{ label: string; doc: unknown } | null>(null);
  const [report, setReport] = React.useState<CompatibilityReport | null>(null);

  const errorMessage = (err: unknown, fallback: string) =>
    err instanceof Error && err.message ? err.message : fallback;

  const check = async (label: string, load: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      const doc = await load();
      const result = await importDoc.mutateAsync({ doc, dryRun: true });
      setSource({ label, doc });
      setReport(result.report);
    } catch (err) {
      setError(errorMessage(err, "Gagal memeriksa desain."));
    } finally {
      setBusy(false);
    }
  };

  const runImport = async () => {
    if (!source) return;
    setBusy(true);
    setError(null);
    try {
      const result = await importDoc.mutateAsync({ doc: source.doc, dryRun: false });
      if (!result.form) {
        setReport(result.report);
        return;
      }
      toast.success(`Draft "${result.form.title}" dibuat dari desain`);
      onDone();
      await navigate({ to: "/builder/$formId", params: { formId: result.form.id } });
    } catch (err) {
      setError(errorMessage(err, "Gagal mengimpor desain."));
    } finally {
      setBusy(false);
    }
  };

  if (!source || !report) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Impor desain form</DialogTitle>
          <DialogDescription>
            Buat draft baru dari template bawaan atau berkas ekspor EdgeForm.
            Jawaban responden tidak ikut.
          </DialogDescription>
        </DialogHeader>

        <section className="grid gap-2">
          <h3 className="text-sm font-medium">Template bawaan</h3>
          {templates.isError && (
            <p role="alert" className="text-xs text-destructive">
              Template gagal dimuat.
            </p>
          )}
          {templates.data?.templates.map((template) => (
            <Button
              key={template.id}
              variant="outline"
              disabled={busy}
              className="h-auto justify-start py-3 text-left whitespace-normal"
              onClick={() =>
                void check(template.title, () => portableApi.template(template.id))
              }
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-medium">{template.title}</span>
                <span className="text-xs font-normal text-muted-foreground">
                  {template.description}
                </span>
              </span>
              <Badge variant="outline">{template.fieldCount} pertanyaan</Badge>
            </Button>
          ))}
        </section>

        <div className="grid gap-2">
          <Label htmlFor="import-file">Berkas JSON</Label>
          <Input
            id="import-file"
            type="file"
            accept="application/json,.json"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void check(file.name, async () => {
                try {
                  return JSON.parse(await file.text()) as unknown;
                } catch {
                  throw new Error("Berkas bukan JSON yang valid.");
                }
              });
            }}
          />
        </div>

        {busy && (
          <p role="status" className="text-sm text-muted-foreground">
            Memeriksa kompatibilitas…
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </>
    );
  }

  const errorCount = report.issues.filter((issue) => issue.severity === "error").length;
  const warningCount = report.issues.length - errorCount;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Tinjau desain</DialogTitle>
        <DialogDescription>
          Sumber: <span className="font-medium text-foreground">{source.label}</span>
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-wrap items-center gap-2">
        {report.compatible ? (
          <Badge variant="success">Kompatibel</Badge>
        ) : (
          <Badge variant="destructive">Tidak kompatibel</Badge>
        )}
        <span className="text-xs text-muted-foreground">
          {errorCount} error · {warningCount} peringatan
        </span>
      </div>

      {!report.compatible && (
        <p role="alert" className="text-sm text-destructive">
          Perbaiki error berikut di berkas sebelum mengimpor.
        </p>
      )}
      {report.issues.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Tidak ada masalah. Desain siap diimpor.
        </p>
      )}

      <ul className="grid gap-2">
        {report.issues.map((issue, index) => (
          <li
            key={`${issue.code}-${issue.path}-${index}`}
            className="rounded-lg border border-border p-3 text-sm"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={issue.severity === "error" ? "destructive" : "warning"}>
                {issue.severity === "error" ? "Error" : "Peringatan"}
              </Badge>
              <code className="break-all text-xs text-muted-foreground">{issue.path}</code>
            </div>
            <p className="mt-1.5">{issue.message}</p>
          </li>
        ))}
      </ul>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <DialogFooter>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            setSource(null);
            setReport(null);
            setError(null);
          }}
        >
          Kembali
        </Button>
        <Button disabled={busy || !report.compatible} onClick={() => void runImport()}>
          {busy ? "Mengimpor…" : "Impor sebagai draft"}
        </Button>
      </DialogFooter>
    </>
  );
}
