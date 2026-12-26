import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { portableApi } from "@/client/lib/api-portable";
import type { FormSummary } from "@/shared/types";

export function usePortableTemplates(enabled: boolean) {
  return useQuery({
    queryKey: ["portable", "templates"] as const,
    queryFn: () => portableApi.templates(),
    enabled,
  });
}

/** Downloads the export as `<form-title>.edgeform.json`; the slug keeps the filename safe. */
export function useExportFormDesign() {
  return useMutation({
    mutationFn: async (form: FormSummary) => {
      const doc = await portableApi.exportForm(form.id);
      const slug = doc.form.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" })
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `${slug || "form"}.edgeform.json`;
      link.click();
      URL.revokeObjectURL(url);
    },
  });
}

/** `dryRun` only checks compatibility; a real import creates a draft and refreshes the list. */
export function useImportPortableDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ doc, dryRun }: { doc: unknown; dryRun: boolean }) =>
      portableApi.importDocument(doc, dryRun),
    onSuccess: async (_, vars) => {
      if (!vars.dryRun) {
        await queryClient.invalidateQueries({ queryKey: ["forms", "list"] });
      }
    },
  });
}
