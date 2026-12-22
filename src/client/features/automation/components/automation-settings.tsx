import * as React from "react";
import { toast } from "sonner";
import {
  DEFAULT_EMAIL_CONFIG,
  DEFAULT_WEBHOOK_CONFIG,
  type EmailConfig,
  type WebhookConfig,
  type WebhookEvent,
} from "@/shared/types";
import { ApiClientError } from "@/client/lib/api";
import {
  useAutomationConfig,
  useSaveEmailConfig,
  useSaveWebhookConfig,
  useTestWebhook,
} from "../hooks/useAutomation";
import { DeliveryLog } from "./delivery-log";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import { Switch } from "@/client/components/ui/switch";
import { Textarea } from "@/client/components/ui/textarea";
import { Separator } from "@/client/components/ui/separator";
import { Skeleton } from "@/client/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/client/components/ui/tabs";

interface AutomationSettingsProps {
  formId: string;
}

const WEBHOOK_EVENT_OPTIONS: Array<{ value: WebhookEvent; label: string }> = [
  { value: "submission.created", label: "Saat ada respons baru" },
  { value: "funnel.completed", label: "Saat responden menyelesaikan form" },
];

/**
 * Owner-facing automation panel: outbound webhook + email notification config
 * and the delivery log. Inserted into the builder's Settings area by the
 * orchestrator.
 */
export function AutomationSettings({ formId }: AutomationSettingsProps) {
  const { data, isLoading } = useAutomationConfig(formId);
  const saveWebhook = useSaveWebhookConfig(formId);
  const saveEmail = useSaveEmailConfig(formId);
  const testWebhook = useTestWebhook(formId);

  const [webhook, setWebhook] = React.useState<WebhookConfig>(
    DEFAULT_WEBHOOK_CONFIG
  );
  const [email, setEmail] = React.useState<EmailConfig>(DEFAULT_EMAIL_CONFIG);
  const [webhookHydrated, setWebhookHydrated] = React.useState(false);
  const [emailHydrated, setEmailHydrated] = React.useState(false);

  React.useEffect(() => {
    if (data && !webhookHydrated) {
      setWebhook(data.webhook);
      setWebhookHydrated(true);
    }
    if (data && !emailHydrated) {
      setEmail(data.email);
      setEmailHydrated(true);
    }
  }, [data, webhookHydrated, emailHydrated]);

  const handleSaveWebhook = async () => {
    try {
      await saveWebhook.mutateAsync(webhook);
      toast.success("Konfigurasi webhook disimpan");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Gagal menyimpan webhook"
      );
    }
  };

  const handleSaveEmail = async () => {
    try {
      await saveEmail.mutateAsync(email);
      toast.success("Konfigurasi email disimpan");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Gagal menyimpan email"
      );
    }
  };

  const handleTestWebhook = async () => {
    try {
      const result = await testWebhook.mutateAsync();
      if (result.ok) {
        toast.success(`Webhook berhasil (HTTP ${result.statusCode ?? 200})`);
      } else {
        toast.error(result.error ?? "Webhook gagal");
      }
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Gagal menguji webhook"
      );
    }
  };

  const toggleWebhookEvent = (event: WebhookEvent, checked: boolean) => {
    setWebhook((prev) => ({
      ...prev,
      events: checked
        ? Array.from(new Set([...prev.events, event]))
        : prev.events.filter((e) => e !== event),
    }));
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Otomasi</h3>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          Kirim data respons keluar secara otomatis lewat webhook HTTP atau
          notifikasi email setiap kali ada pengiriman baru.
        </p>
      </div>

      <Tabs defaultValue="webhook" className="w-full">
        <TabsList className="w-full">
          <TabsTrigger value="webhook">Webhook</TabsTrigger>
          <TabsTrigger value="email">Email</TabsTrigger>
          <TabsTrigger value="log">Log</TabsTrigger>
        </TabsList>

        {/* Webhook config */}
        <TabsContent value="webhook" className="space-y-4 pt-2">
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <Label htmlFor="webhook-enabled">Aktifkan webhook</Label>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Kirim payload JSON ke URL Anda saat ada respons baru.
              </p>
            </div>
            <Switch
              id="webhook-enabled"
              checked={webhook.enabled}
              onCheckedChange={(checked) =>
                setWebhook((prev) => ({ ...prev, enabled: checked }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="webhook-url">URL endpoint</Label>
            <Input
              id="webhook-url"
              type="url"
              placeholder="https://contoh.com/hooks/edgeform"
              value={webhook.url}
              onChange={(e) =>
                setWebhook((prev) => ({ ...prev, url: e.target.value }))
              }
            />
          </div>

          <div className="space-y-2">
            <Label>Event yang dikirim</Label>
            <p className="text-[11px] text-muted-foreground">
              EdgeForm mengirim satu webhook untuk tiap event yang dipilih
              setelah respons tersimpan.
            </p>
            {WEBHOOK_EVENT_OPTIONS.map((option) => {
              const checked = webhook.events.includes(option.value);
              return (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-border px-3 py-2"
                >
                  <span className="text-xs text-foreground">{option.label}</span>
                  <Switch
                    checked={checked}
                    onCheckedChange={(next) =>
                      toggleWebhookEvent(option.value, next)
                    }
                  />
                </label>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="webhook-secret">Secret penandatangan (opsional)</Label>
            <Input
              id="webhook-secret"
              type="password"
              placeholder="Digunakan untuk header X-EdgeForm-Signature"
              value={webhook.secret}
              onChange={(e) =>
                setWebhook((prev) => ({ ...prev, secret: e.target.value }))
              }
            />
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Payload ditandatangani dengan HMAC-SHA256 sehingga penerima bisa
              memverifikasi keasliannya.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="webhook-timeout">Timeout (milidetik)</Label>
            <Input
              id="webhook-timeout"
              type="number"
              min={1000}
              max={30000}
              value={webhook.timeoutMs}
              onChange={(e) =>
                setWebhook((prev) => ({
                  ...prev,
                  timeoutMs: Number(e.target.value) || 8000,
                }))
              }
            />
          </div>

          <Separator />

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              disabled={saveWebhook.isPending}
              onClick={() => void handleSaveWebhook()}
            >
              {saveWebhook.isPending ? "Menyimpan..." : "Simpan webhook"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={testWebhook.isPending || !webhook.url}
              onClick={() => void handleTestWebhook()}
            >
              {testWebhook.isPending ? "Menguji..." : "Kirim uji coba"}
            </Button>
          </div>
        </TabsContent>

        {/* Email config */}
        <TabsContent value="email" className="space-y-4 pt-2">
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <Label htmlFor="email-enabled">Aktifkan notifikasi email</Label>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Kirim email ke pemilik form saat ada respons baru.
              </p>
            </div>
            <Switch
              id="email-enabled"
              checked={email.enabled}
              onCheckedChange={(checked) =>
                setEmail((prev) => ({ ...prev, enabled: checked }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email-recipient">Email penerima</Label>
            <Input
              id="email-recipient"
              type="email"
              placeholder="owner@contoh.com"
              value={email.recipientEmail}
              onChange={(e) =>
                setEmail((prev) => ({ ...prev, recipientEmail: e.target.value }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email-provider">Penyedia</Label>
            <Select
              value={email.provider}
              onValueChange={(val) =>
                val &&
                setEmail((prev) => ({
                  ...prev,
                  provider: val as EmailConfig["provider"],
                }))
              }
            >
              <SelectTrigger size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="resend">Resend (perlu API key)</SelectItem>
                <SelectItem value="mailto">Mailto (tautan siap kirim)</SelectItem>
                <SelectItem value="webhook">Webhook (POST ke URL)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {email.provider === "webhook" && (
            <div className="space-y-1.5">
              <Label htmlFor="email-webhook-url">URL webhook email</Label>
              <Input
                id="email-webhook-url"
                type="url"
                placeholder="https://contoh.com/hooks/email"
                value={email.url ?? ""}
                onChange={(e) =>
                  setEmail((prev) => ({ ...prev, url: e.target.value }))
                }
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email-subject">Subjek</Label>
            <Input
              id="email-subject"
              placeholder="Respons baru untuk {formTitle}"
              value={email.subject}
              onChange={(e) =>
                setEmail((prev) => ({ ...prev, subject: e.target.value }))
              }
            />
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Placeholder: <code className="font-mono">{"{formTitle}"}</code>,{" "}
              <code className="font-mono">{"{respondentEmail}"}</code>,{" "}
              <code className="font-mono">{"{submissionId}"}</code>.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email-body">Isi email</Label>
            <Textarea
              id="email-body"
              placeholder="Tulis pesan pembuka..."
              value={email.body}
              onChange={(e) =>
                setEmail((prev) => ({ ...prev, body: e.target.value }))
              }
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <Label htmlFor="email-include-answers">Sertakan jawaban</Label>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Lampirkan ringkasan label dan nilai tiap pertanyaan.
              </p>
            </div>
            <Switch
              id="email-include-answers"
              checked={email.includeAnswers}
              onCheckedChange={(checked) =>
                setEmail((prev) => ({ ...prev, includeAnswers: checked }))
              }
            />
          </div>

          <Separator />

          <Button
            size="sm"
            disabled={saveEmail.isPending}
            onClick={() => void handleSaveEmail()}
          >
            {saveEmail.isPending ? "Menyimpan..." : "Simpan email"}
          </Button>
        </TabsContent>

        {/* Delivery log */}
        <TabsContent value="log" className="pt-2">
          <DeliveryLog formId={formId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
