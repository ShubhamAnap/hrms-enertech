"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiClient, EmailTemplate } from "@/lib/client";
import { interpolateTemplate, TemplateVars } from "@/lib/templates";

export function EmailComposerDialog({
  open,
  onOpenChange,
  toEmail,
  candidateId,
  defaultTemplateSlug,
  vars = {},
  offerId,
  onSent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  toEmail: string;
  candidateId?: string;
  defaultTemplateSlug?: string;
  vars?: TemplateVars;
  offerId?: string;
  onSent?: () => void;
}) {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedSlug, setSelectedSlug] = useState("custom");
  const [to, setTo] = useState(toEmail);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [gmailConnected, setGmailConnected] = useState<boolean | null>(null);

  useEffect(() => {
    if (!open) return;
    setTo(toEmail);
    Promise.all([apiClient.listEmailTemplates(), apiClient.gmailStatus()])
      .then(([tpls, status]) => {
        setTemplates(tpls);
        setGmailConnected(status.connected);
        const match = defaultTemplateSlug ? tpls.find((t) => t.slug === defaultTemplateSlug) : tpls[0];
        if (match) {
          setSelectedSlug(match.slug);
          setSubject(interpolateTemplate(match.subject, { company_name: "Enertech", hr_email: "hr@enertechups.com", ...vars }));
          setBody(interpolateTemplate(match.body, { company_name: "Enertech", hr_email: "hr@enertechups.com", ...vars }));
        }
      })
      .catch(() => {});
  }, [open, toEmail, defaultTemplateSlug]);

  function applyTemplate(slug: string) {
    setSelectedSlug(slug);
    if (slug === "custom") return;
    const tpl = templates.find((t) => t.slug === slug);
    if (!tpl) return;
    const merged: TemplateVars = { company_name: "Enertech", hr_email: "hr@enertechups.com", ...vars };
    setSubject(interpolateTemplate(tpl.subject, merged));
    setBody(interpolateTemplate(tpl.body, merged));
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!to.trim() || !subject.trim() || !body.trim()) {
      toast.error("Recipient, subject, and message are required");
      return;
    }
    setBusy(true);
    try {
      await apiClient.sendEmail({
        to: to.trim(),
        subject: subject.trim(),
        body: body.trim(),
        candidateId,
        templateSlug: selectedSlug,
        offerId,
      });
      toast.success(`Email sent to ${to.trim()}`);
      onOpenChange(false);
      onSent?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send email");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl thin-scrollbar">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" /> Send Email via Connected Gmail
          </DialogTitle>
          <DialogDescription>
            Choose an Enertech email template, customize if needed, and send directly from HR Gmail.
          </DialogDescription>
        </DialogHeader>

        {gmailConnected === false && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Gmail is not connected yet. Connect <strong>hr@enertechups.com</strong> in <strong>Settings → Gmail Integration</strong> to send live emails.
          </div>
        )}

        <form onSubmit={handleSend} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Email Template</Label>
            <Select value={selectedSlug} onValueChange={applyTemplate}>
              <SelectTrigger>
                <SelectValue placeholder="Choose template" />
              </SelectTrigger>
              <SelectContent>
                {templates.map((t) => (
                  <SelectItem key={t.slug} value={t.slug}>
                    [{t.category}] {t.name}
                  </SelectItem>
                ))}
                <SelectItem value="custom">Custom Email</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mail-to">To *</Label>
            <Input id="mail-to" type="email" value={to} onChange={(e) => setTo(e.target.value)} required />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mail-sub">Subject *</Label>
            <Input id="mail-sub" value={subject} onChange={(e) => setSubject(e.target.value)} required />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mail-body">Message *</Label>
            <Textarea id="mail-body" rows={9} value={body} onChange={(e) => setBody(e.target.value)} required />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Send Email
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
