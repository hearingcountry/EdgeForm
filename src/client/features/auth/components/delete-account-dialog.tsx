import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { User } from "@/shared/types";
import { accountApi } from "@/client/lib/api-account";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/client/components/ui/alert-dialog";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";

const DELETE_CONFIRM_TEXT = "DELETE";

interface DeleteAccountDialogProps {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeleteAccountDialog({ user, open, onOpenChange }: DeleteAccountDialogProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const deleteAccount = useMutation({
    mutationFn: () => accountApi.deleteAccount(user.id),
    onSuccess: () => queryClient.clear(),
  });

  const close = () => {
    if (deleteAccount.isPending) return;
    onOpenChange(false);
    setConfirmText("");
    setError(null);
  };

  const handleDelete = async () => {
    setError(null);
    try {
      await deleteAccount.mutateAsync();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Gagal menghapus akun. Coba lagi.");
      return;
    }
    onOpenChange(false);
    toast.success("Akun dihapus");
    await navigate({ to: "/" });
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus akun secara permanen?</AlertDialogTitle>
          <AlertDialogDescription>
            Semua form, respons, dan lampiran di akun ini akan dihapus permanen. Tindakan ini
            tidak bisa dibatalkan. Jika masih perlu desain form, ekspor dulu dari dashboard dengan
            &ldquo;Ekspor desain&rdquo;.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="delete-account-confirm">
            Ketik {DELETE_CONFIRM_TEXT} untuk konfirmasi
          </Label>
          <Input
            id="delete-account-confirm"
            value={confirmText}
            autoComplete="off"
            disabled={deleteAccount.isPending}
            onChange={(event) => setConfirmText(event.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteAccount.isPending}>Batal</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={confirmText !== DELETE_CONFIRM_TEXT || deleteAccount.isPending}
            onClick={() => void handleDelete()}
          >
            {deleteAccount.isPending ? "Menghapus..." : "Hapus akun"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
