"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Send,
  Trash2,
  Upload,
  UserCog,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { apiClient, EmailTemplate, GmailStatus, GoogleFormConfig, SessionUser, TeamUser, WorkspaceSetting } from "@/lib/client";
import { formatDateTime, PageHeader } from "@/components/shared";

export function SettingsView({
  user,
  onUserChange,
}: {
  user: SessionUser;
  onUserChange: (user: SessionUser) => void;
}) {
  const [name, setName] = useState(user.name);
  const [nameBusy, setNameBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [ws, setWs] = useState<WorkspaceSetting | null>(null);
  const [wsBusy, setWsBusy] = useState(false);
  const [logoVersion, setLogoVersion] = useState(1);
  const [logoBusy, setLogoBusy] = useState(false);
  const [manualBusy, setManualBusy] = useState(false);

  const [gmail, setGmail] = useState<GmailStatus | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [oauthClientId, setOauthClientId] = useState("");
  const [oauthClientSecret, setOauthClientSecret] = useState("");
  const [oauthRedirectUri, setOauthRedirectUri] = useState("");
  const [oauthBusy, setOauthBusy] = useState(false);

  const [googleForms, setGoogleForms] = useState<GoogleFormConfig[]>([]);
  const [gfOpen, setGfOpen] = useState(false);
  const [editingGf, setEditingGf] = useState<GoogleFormConfig | null>(null);
  const [gfForm, setGfForm] = useState({
    name: "",
    purpose: "INFO_FORM" as "INFO_FORM" | "APTITUDE_TEST",
    roleTag: "",
    formUrl: "",
    description: "",
    active: true,
  });
  const [gfBusy, setGfBusy] = useState(false);

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [editingTpl, setEditingTpl] = useState<EmailTemplate | null>(null);
  const [tplBusy, setTplBusy] = useState(false);

  const [teamUsers, setTeamUsers] = useState<TeamUser[]>([]);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPass, setNewUserPass] = useState("");
  const [teamBusy, setTeamBusy] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [setting, gStatus, tpls, gfs, us] = await Promise.all([
        apiClient.getSettings(),
        apiClient.gmailStatus(),
        apiClient.listEmailTemplates(),
        apiClient.listGoogleForms(),
        apiClient.listUsers(),
      ]);
      setWs(setting);
      setGmail(gStatus);
      setOauthClientId(setting.googleClientId || gStatus.clientId || "");
      setOauthRedirectUri(setting.googleRedirectUri || gStatus.redirectUri || "");
      setTemplates(tpls);
      setGoogleForms(gfs);
      setTeamUsers(us);
    } catch {
      // handled per section
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function saveGoogleOAuth(e: FormEvent) {
    e.preventDefault();
    if (!oauthClientId.trim()) {
      toast.error("Google Client ID is required");
      return;
    }
    if (!oauthClientSecret.trim() && !ws?.hasGoogleClientSecret && !gmail?.hasClientSecret) {
      toast.error("Google Client Secret is required");
      return;
    }
    setOauthBusy(true);
    try {
      const payload: Partial<WorkspaceSetting> = {
        googleClientId: oauthClientId.trim(),
        googleRedirectUri: oauthRedirectUri.trim() || `${origin}/api/gmail/callback`,
      };
      if (oauthClientSecret.trim()) {
        payload.googleClientSecret = oauthClientSecret.trim();
      }
      await apiClient.updateSettings(payload);
      setOauthClientSecret("");
      toast.success("Google OAuth credentials saved. You can now click Connect Gmail.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save Google OAuth credentials");
    } finally {
      setOauthBusy(false);
    }
  }

  async function saveWorkspace(e: FormEvent) {
    e.preventDefault();
    if (!ws) return;
    setWsBusy(true);
    try {
      const updated = await apiClient.updateSettings(ws);
      setWs(updated);
      toast.success("Channel & workspace settings saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings");
    } finally {
      setWsBusy(false);
    }
  }

  async function handleLogoUpload(file: File | undefined) {
    if (!file) return;
    setLogoBusy(true);
    try {
      await apiClient.uploadLogo(file);
      setLogoVersion((v) => v + 1);
      toast.success("Official Enertech logo uploaded");
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Logo upload failed");
    } finally {
      setLogoBusy(false);
    }
  }

  async function handleGmailSync() {
    setSyncBusy(true);
    try {
      const res = await apiClient.syncGmail();
      toast.success(`Scanned ${res.scanned} emails (${res.websiteSenderEmail}) — imported ${res.imported} new applicant(s)`);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gmail sync failed");
    } finally {
      setSyncBusy(false);
    }
  }

  async function saveGoogleForm(e: FormEvent) {
    e.preventDefault();
    if (!gfForm.name.trim() || !gfForm.formUrl.trim()) {
      toast.error("Form name and URL are required");
      return;
    }
    setGfBusy(true);
    try {
      if (editingGf) {
        await apiClient.updateGoogleForm({ id: editingGf.id, ...gfForm });
        toast.success("Google Form updated");
      } else {
        await apiClient.createGoogleForm(gfForm);
        toast.success("Google Form added to Channel");
      }
      setGfOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save Google Form");
    } finally {
      setGfBusy(false);
    }
  }

  async function saveTemplate(e: FormEvent) {
    e.preventDefault();
    if (!editingTpl) return;
    setTplBusy(true);
    try {
      await apiClient.updateEmailTemplate({
        id: editingTpl.id,
        name: editingTpl.name,
        subject: editingTpl.subject,
        body: editingTpl.body,
      });
      toast.success("Email template saved");
      setEditingTpl(null);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save template");
    } finally {
      setTplBusy(false);
    }
  }

  async function handleProfileSave(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast.error("Name cannot be empty");
    setNameBusy(true);
    try {
      const updated = await apiClient.updateProfile(name.trim());
      onUserChange(updated);
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update profile");
    } finally {
      setNameBusy(false);
    }
  }

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    if (newPassword.length < 6) return setPasswordError("New password must be at least 6 characters");
    if (newPassword !== confirmPassword) return setPasswordError("New passwords do not match");
    setPasswordBusy(true);
    try {
      await apiClient.changePassword(currentPassword, newPassword);
      toast.success("Password changed");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Could not change password");
    } finally {
      setPasswordBusy(false);
    }
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const appsScriptSnippet = `function onFormSubmit(e) {
  var responses = e.response.getItemResponses();
  var answers = [];
  var candidateEmail = e.response.getRespondentEmail() || "";
  var candidateName = "";
  var candidatePhone = "";
  var resumeUrl = "";

  for (var i = 0; i < responses.length; i++) {
    var item = responses[i].getItem();
    var title = item.getTitle();
    var itemType = item.getType();
    var raw = responses[i].getResponse();
    var val = "";

    // Capture Google Form File Upload (PDF, Image, Doc, etc.) as Google Drive links
    if (itemType === FormApp.ItemType.FILE_UPLOAD && Array.isArray(raw) && raw.length > 0) {
      var urls = raw.map(function(fileId) { return "https://drive.google.com/open?id=" + fileId; });
      val = urls.join(", ");
      var lowerTitle = title.toLowerCase();
      if (!resumeUrl || lowerTitle.indexOf("resume") !== -1 || lowerTitle.indexOf("cv") !== -1) {
        resumeUrl = urls[0];
      }
    } else if (Array.isArray(raw)) {
      val = raw.map(function(cell) {
        return Array.isArray(cell) ? cell.join(", ") : String(cell || "");
      }).filter(Boolean).join(" | ");
    } else {
      val = String(raw || "");
    }

    answers.push({ question: title, answer: val });
    var lower = title.toLowerCase();
    if (!candidateEmail && lower.indexOf("email") !== -1) candidateEmail = val;
    if (!candidateName && lower.indexOf("name") !== -1) candidateName = val;
    if (!candidatePhone && (lower.indexOf("phone") !== -1 || lower.indexOf("mobile") !== -1 || lower.indexOf("whatsapp") !== -1)) candidatePhone = val;
  }

  var resp = UrlFetchApp.fetch("${origin}/api/webhooks/google-form", {
    method: "post",
    contentType: "application/json",
    muteHttpExceptions: true,
    headers: { "x-webhook-secret": "${ws?.webhookSecret || ""}" },
    payload: JSON.stringify({
      formType: "INFO_FORM", // Change to "APTITUDE_TEST" for Aptitude Test Google Forms
      formTitle: FormApp.getActiveForm().getTitle(),
      candidateEmail: candidateEmail,
      candidateName: candidateName,
      candidatePhone: candidatePhone,
      resumeUrl: resumeUrl,
      answers: answers
    })
  });
  Logger.log("Enertech Sync (" + resp.getResponseCode() + "): " + resp.getContentText());
}`;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings & Channels"
        description="Configure your Google OAuth Gmail channel, website intake (sales@enertechups.com), Braninmine vacancy dispatch, Google Forms, and Enertech branding."
      />

      <Tabs defaultValue="channels">
        <TabsList className="flex-wrap">
          <TabsTrigger value="channels">Channels (Gmail · Braninmine · Google Forms)</TabsTrigger>
          <TabsTrigger value="webhook">Google Form Auto-Sync Script</TabsTrigger>
          <TabsTrigger value="branding">Branding &amp; HR Manual</TabsTrigger>
          <TabsTrigger value="templates">Email Templates</TabsTrigger>
          <TabsTrigger value="account">My Account</TabsTrigger>
        </TabsList>

        {/* CHANNELS HUB */}
        <TabsContent value="channels" className="mt-4 space-y-5">
          {/* 1. Google OAuth & Website Intake Channel */}
          <div className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Radio className="h-5 w-5 text-primary" />
                <div>
                  <h2 className="font-semibold">1. Email &amp; Google OAuth Channel</h2>
                  <p className="text-xs text-muted-foreground">
                    Connect HR Gmail (`hr@enertechups.com` / `recruitment@enertechups.com`) to receive website applications from `sales@enertechups.com` and auto-fire vacancy, Intro form, Test &amp; offer emails.
                  </p>
                </div>
              </div>
              {gmail?.connected ? (
                <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Connected: {gmail.account?.email}
                </Badge>
              ) : (
                <Badge variant="secondary">Not Connected</Badge>
              )}
            </div>

            <form onSubmit={saveGoogleOAuth} className="rounded-lg border bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-800">
                  Google Cloud OAuth2 Credentials
                </div>
                {gmail?.configured ? (
                  <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">OAuth Credentials Saved</Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
                    Credentials Needed
                  </Badge>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Google Client ID (`GOOGLE_CLIENT_ID`)</Label>
                  <Input
                    value={oauthClientId}
                    onChange={(e) => setOauthClientId(e.target.value)}
                    placeholder="xxxxxxxx.apps.googleusercontent.com"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Google Client Secret (`GOOGLE_CLIENT_SECRET`)</Label>
                  <Input
                    type="password"
                    value={oauthClientSecret}
                    onChange={(e) => setOauthClientSecret(e.target.value)}
                    placeholder={
                      ws?.hasGoogleClientSecret || gmail?.hasClientSecret
                        ? "Saved securely (leave blank to keep existing)"
                        : "GOCSPX-..."
                    }
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs">Authorized Redirect URI (`GOOGLE_REDIRECT_URI`)</Label>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                      onClick={() => {
                        const uri = oauthRedirectUri.trim() || `${origin}/api/gmail/callback`;
                        navigator.clipboard.writeText(uri);
                        toast.success("Redirect URI copied for Google Cloud Console");
                      }}
                    >
                      <Copy className="h-3 w-3" /> Copy URI
                    </button>
                  </div>
                  <Input
                    value={oauthRedirectUri}
                    onChange={(e) => setOauthRedirectUri(e.target.value)}
                    placeholder={`${origin}/api/gmail/callback`}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Add this exact URI in Google Cloud Console → APIs &amp; Services → Credentials → Authorized redirect URIs.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" size="sm" variant="outline" disabled={oauthBusy}>
                  {oauthBusy ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-2 h-3.5 w-3.5" />}
                  Save Google OAuth Credentials
                </Button>
              </div>
            </form>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={!gmail?.configured}
                onClick={() => {
                  window.location.assign(new URL("/api/gmail/auth", window.location.origin));
                }}
              >
                <Mail className="mr-2 h-4 w-4" />
                {gmail?.connected ? "Switch / Reconnect Google OAuth" : "Connect Gmail via Google OAuth"}
              </Button>
              {gmail?.connected && (
                <>
                  <Button variant="outline" onClick={handleGmailSync} disabled={syncBusy}>
                    {syncBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                    Sync Website Applications Now
                  </Button>
                  <Button
                    variant="ghost"
                    className="text-red-600"
                    onClick={async () => {
                      await apiClient.disconnectGmail();
                      toast.success("Gmail disconnected");
                      loadAll();
                    }}
                  >
                    <Trash2 className="mr-2 h-4 w-4" /> Disconnect
                  </Button>
                </>
              )}
            </div>

            {gmail?.account?.lastSyncAt && (
              <p className="text-xs text-muted-foreground">
                Last sync: {formatDateTime(gmail.account.lastSyncAt)} ({gmail.account.lastSyncCount} imported)
              </p>
            )}
          </div>

          {/* 2. Website Intake Sender & Vacancy Dispatch (Braninmine + Internal CC) */}
          {ws && (
            <form onSubmit={saveWorkspace} className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5">
                <Send className="h-5 w-5 text-primary" />
                <div>
                  <h2 className="font-semibold">2. Website Intake &amp; Vacancy Dispatch Channel</h2>
                  <p className="text-xs text-muted-foreground">
                    Configure which sender delivers website applications and default To/CC addresses (e.g. Braninmine + internal teams) fired automatically when HR submits a vacancy.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Website Career Application Sender Email</Label>
                  <Input
                    value={ws.websiteSenderEmail}
                    onChange={(e) => setWs({ ...ws, websiteSenderEmail: e.target.value })}
                    placeholder="sales@enertechups.com"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Gmail sync reads incoming emails from this sender and extracts candidate Name, Email, Phone, Role &amp; PDF Resume.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>Default Vacancy Dispatch &quot;To&quot; (e.g. Braninmine Email)</Label>
                  <Input
                    value={ws.vacancyNotifyTo}
                    onChange={(e) => setWs({ ...ws, vacancyNotifyTo: e.target.value })}
                    placeholder="team@braninmine.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Default Vacancy &quot;CC&quot; (Internal Teams, comma-separated)</Label>
                  <Input
                    value={ws.vacancyNotifyCc}
                    onChange={(e) => setWs({ ...ws, vacancyNotifyCc: e.target.value })}
                    placeholder="hr@enertechups.com, management@enertechups.com"
                  />
                </div>
              </div>

              <Button type="submit" disabled={wsBusy}>
                {wsBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Save Channel Recipients
              </Button>
            </form>
          )}

          {/* 3. Google Forms Channel (Intro + Resume & Role Aptitude Tests) */}
          <div className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="h-5 w-5 text-primary" />
                <div>
                  <h2 className="font-semibold">3. Google Forms Channel (Intro &amp; Aptitude Tests)</h2>
                  <p className="text-xs text-muted-foreground">
                    Add or modify your Intro + PDF Resume form and Role Aptitude Test forms anytime. These populate the candidate approval dropdowns.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setEditingGf(null);
                  setGfForm({ name: "", purpose: "APTITUDE_TEST", roleTag: "", formUrl: "", description: "", active: true });
                  setGfOpen(true);
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" /> Add Google Form
              </Button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {googleForms.map((g) => (
                <div key={g.id} className="rounded-lg border p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={g.purpose === "INFO_FORM" ? "default" : "secondary"} className="text-[10px]">
                          {g.purpose === "INFO_FORM" ? "Intro + Resume" : "Aptitude Test"}
                        </Badge>
                        {!g.active && <Badge variant="outline" className="text-[10px]">Inactive</Badge>}
                      </div>
                      <p className="mt-1 font-medium text-sm">{g.name}</p>
                      {g.roleTag && <p className="text-xs text-muted-foreground">Role: {g.roleTag}</p>}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() => {
                          setEditingGf(g);
                          setGfForm({
                            name: g.name,
                            purpose: g.purpose,
                            roleTag: g.roleTag,
                            formUrl: g.formUrl,
                            description: g.description,
                            active: g.active,
                          });
                          setGfOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-red-600"
                        onClick={async () => {
                          await apiClient.deleteGoogleForm(g.id);
                          toast.success("Google Form removed");
                          loadAll();
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded bg-muted/40 px-2.5 py-1.5 text-xs">
                    <span className="truncate flex-1 font-mono">{g.formUrl}</span>
                    <a href={g.formUrl} target="_blank" rel="noopener noreferrer" className="text-primary">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {gmail && gmail.recentLogs.length > 0 && (
            <div className="rounded-xl border bg-card p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-semibold">Recent Email Channel Activity</h3>
              <div className="space-y-2">
                {gmail.recentLogs.map((log) => (
                  <div key={log.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium truncate">
                        [{log.direction}] {log.subject}
                      </p>
                      <p className="text-muted-foreground truncate">
                        To: {log.toEmail} {log.ccEmail ? `(CC: ${log.ccEmail})` : ""} {log.candidate ? `· ${log.candidate.name}` : ""}
                      </p>
                    </div>
                    <Badge variant={log.status === "FAILED" ? "destructive" : "outline"}>{log.status}</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* Google Form Auto-Sync Webhook */}
        <TabsContent value="webhook" className="mt-4 space-y-4">
          <div className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Code2 className="h-5 w-5 text-primary" />
              <div>
                <h2 className="font-semibold">Google Form Auto-Sync (Intro PDF Resume &amp; Aptitude Tests)</h2>
                <p className="text-xs text-muted-foreground">
                  Paste this into Google Forms → Extensions → Apps Script and add an <strong>On form submit</strong> trigger. For Intro Form use <code>formType: &quot;INFO_FORM&quot;</code>; for Aptitude Test Google Forms use <code>formType: &quot;APTITUDE_TEST&quot;</code>.
                </p>
              </div>
            </div>

            {ws && (
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[220px] space-y-1.5">
                  <Label>Webhook Secret</Label>
                  <Input value={ws.webhookSecret} onChange={(e) => setWs({ ...ws, webhookSecret: e.target.value })} />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    await apiClient.updateSettings({ webhookSecret: ws.webhookSecret });
                    toast.success("Webhook secret saved");
                  }}
                >
                  Save Secret
                </Button>
              </div>
            )}

            <div className="relative">
              <pre className="max-h-96 overflow-auto rounded-xl border bg-slate-950 p-4 text-xs text-slate-100">
                {appsScriptSnippet}
              </pre>
              <Button
                size="sm"
                variant="secondary"
                className="absolute right-3 top-3"
                onClick={() => {
                  navigator.clipboard.writeText(appsScriptSnippet);
                  toast.success("Apps Script copied");
                }}
              >
                <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy Script
              </Button>
            </div>
          </div>
        </TabsContent>

        {/* Enertech Branding */}
        <TabsContent value="branding" className="mt-4 space-y-4">
          <div className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              <h2 className="font-semibold">Official Enertech Logo &amp; Letterhead</h2>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-muted/30 p-4">
              <img
                src={`/api/settings/logo?v=${logoVersion}`}
                alt="EnerTech Logo"
                className="h-16 w-auto max-w-[240px] rounded-lg border bg-white px-3 py-1.5 object-contain"
              />
              <div className="space-y-2">
                <p className="text-sm font-medium">Upload Official Enertech Logo (PNG / SVG / JPG)</p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">
                    {logoBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    Choose Logo File
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.svg,.webp"
                      className="hidden"
                      onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                    />
                  </label>
                  {ws?.logoKey && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await apiClient.resetLogo();
                        setLogoVersion((v) => v + 1);
                        toast.success("Reverted to default emblem");
                        loadAll();
                      }}
                    >
                      Reset
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Official One-Time HR Policy Manual PDF */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-muted/30 p-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold">Official HR Policy Manual (PDF · One-Time Upload)</p>
                <p className="text-xs text-muted-foreground">
                  {ws?.hrManualKey
                    ? `Active Manual: ${ws.hrManualName || "Enertech HR Manual.pdf"} — Shareable with candidates via single-use acknowledgement links.`
                    : "Upload the Enertech HR Manual PDF once, then share single-use reading + agreement links from any candidate profile."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {ws?.hrManualKey && (
                  <Button asChild size="sm" variant="outline">
                    <a href="/api/settings/manual" target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Preview PDF
                    </a>
                  </Button>
                )}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">
                  {manualBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  {ws?.hrManualKey ? "Replace HR Manual PDF" : "Upload HR Manual PDF"}
                  <input
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setManualBusy(true);
                      try {
                        await apiClient.uploadHrManual(f);
                        toast.success("HR Policy Manual uploaded");
                        loadAll();
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : "Upload failed");
                      } finally {
                        setManualBusy(false);
                      }
                    }}
                  />
                </label>
                {ws?.hrManualKey && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-red-600"
                    onClick={async () => {
                      await apiClient.deleteHrManual();
                      toast.success("HR Manual removed");
                      loadAll();
                    }}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>

            {ws && (
              <form onSubmit={saveWorkspace} className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Company Name</Label>
                  <Input value={ws.companyName} onChange={(e) => setWs({ ...ws, companyName: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Website</Label>
                  <Input value={ws.website} onChange={(e) => setWs({ ...ws, website: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>HR Email</Label>
                  <Input value={ws.hrEmail} onChange={(e) => setWs({ ...ws, hrEmail: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Recruitment Email</Label>
                  <Input value={ws.recruitmentEmail} onChange={(e) => setWs({ ...ws, recruitmentEmail: e.target.value })} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Letterhead Address</Label>
                  <Input value={ws.address} onChange={(e) => setWs({ ...ws, address: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Offer Signatory Name</Label>
                  <Input value={ws.signatoryName} onChange={(e) => setWs({ ...ws, signatoryName: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Signatory Title</Label>
                  <Input value={ws.signatoryTitle} onChange={(e) => setWs({ ...ws, signatoryTitle: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" disabled={wsBusy}>
                    {wsBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Save Branding &amp; Letterhead
                  </Button>
                </div>
              </form>
            )}
          </div>
        </TabsContent>

        {/* Email Templates */}
        <TabsContent value="templates" className="mt-4 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {templates.map((t) => (
              <div key={t.id} className="rounded-xl border bg-card p-4 shadow-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <Badge variant="outline" className="mb-1">{t.category}</Badge>
                    <h3 className="font-semibold text-sm">{t.name}</h3>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setEditingTpl({ ...t })}>
                    Edit
                  </Button>
                </div>
                <p className="text-xs font-medium text-muted-foreground truncate">{t.subject}</p>
              </div>
            ))}
          </div>

          {editingTpl && (
            <form onSubmit={saveTemplate} className="rounded-xl border bg-card p-5 shadow-sm space-y-3">
              <h3 className="font-semibold">Editing: {editingTpl.name}</h3>
              <div className="space-y-1.5">
                <Label>Subject</Label>
                <Input value={editingTpl.subject} onChange={(e) => setEditingTpl({ ...editingTpl, subject: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Body</Label>
                <Textarea rows={7} value={editingTpl.body} onChange={(e) => setEditingTpl({ ...editingTpl, body: e.target.value })} />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={tplBusy}>
                  {tplBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save Template
                </Button>
                <Button type="button" variant="outline" onClick={() => setEditingTpl(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </TabsContent>

        {/* Account */}
        <TabsContent value="account" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <form onSubmit={handleProfileSave} className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <UserCog className="h-4 w-4 text-primary" />
                <h2 className="font-semibold">Profile</h2>
              </div>
              <div className="space-y-2">
                <Label htmlFor="settings-name">Display name</Label>
                <Input id="settings-name" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="settings-email">Email</Label>
                <Input id="settings-email" value={user.email} disabled />
              </div>
              <Button type="submit" disabled={nameBusy}>
                {nameBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save profile
              </Button>
            </form>

            <form onSubmit={handlePasswordChange} className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-primary" />
                <h2 className="font-semibold">Change Password</h2>
              </div>
              <div className="space-y-2">
                <Label htmlFor="current-password">Current password</Label>
                <Input id="current-password" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-password">New password</Label>
                <Input id="new-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm new password</Label>
                <Input id="confirm-password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
              </div>
              {passwordError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {passwordError}
                </div>
              )}
              <Button type="submit" disabled={passwordBusy}>
                {passwordBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Change password
              </Button>
            </form>
          </div>

          <div className="mt-4 rounded-xl border bg-card p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <h2 className="font-semibold">HR Team Accounts ({teamUsers.length})</h2>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setTeamBusy(true);
                try {
                  await apiClient.createUser({
                    name: newUserName.trim(),
                    email: newUserEmail.trim(),
                    password: newUserPass,
                  });
                  toast.success("HR team member added");
                  setNewUserName("");
                  setNewUserEmail("");
                  setNewUserPass("");
                  loadAll();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Could not add user");
                } finally {
                  setTeamBusy(false);
                }
              }}
              className="grid gap-3 sm:grid-cols-4"
            >
              <Input
                placeholder="Full Name"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                required
              />
              <Input
                type="email"
                placeholder="teammate@enertechups.com"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                required
              />
              <Input
                type="password"
                placeholder="Password (min 6 chars)"
                value={newUserPass}
                onChange={(e) => setNewUserPass(e.target.value)}
                minLength={6}
                required
              />
              <Button type="submit" disabled={teamBusy}>
                {teamBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                Add HR User
              </Button>
            </form>

            <div className="space-y-2">
              {teamUsers.map((u) => (
                <div key={u.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                  <div>
                    <span className="font-medium">{u.name}</span>{" "}
                    <span className="text-xs text-muted-foreground">({u.email})</span>
                    {u.id === user.id && <Badge variant="outline" className="ml-2 text-[10px]">You</Badge>}
                  </div>
                  {u.id !== user.id && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-red-600"
                      onClick={async () => {
                        await apiClient.deleteUser(u.id);
                        toast.success("Account removed");
                        loadAll();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Google Form Dialog */}
      <Dialog open={gfOpen} onOpenChange={setGfOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingGf ? "Edit Google Form" : "Add Google Form to Channel"}</DialogTitle>
            <DialogDescription>Configure your Intro + PDF Resume form or a role-specific Aptitude Test form.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveGoogleForm} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Form Name *</Label>
              <Input required value={gfForm.name} onChange={(e) => setGfForm((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Service Engineer Aptitude Test" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Form Type</Label>
                <Select value={gfForm.purpose} onValueChange={(v) => setGfForm((p) => ({ ...p, purpose: v as "INFO_FORM" | "APTITUDE_TEST" }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INFO_FORM">Intro + PDF Resume Form</SelectItem>
                    <SelectItem value="APTITUDE_TEST">Role Aptitude Test</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Role Tag</Label>
                <Input value={gfForm.roleTag} onChange={(e) => setGfForm((p) => ({ ...p, roleTag: e.target.value }))} placeholder="e.g. Service Engineer" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Google Form URL *</Label>
              <Input required value={gfForm.formUrl} onChange={(e) => setGfForm((p) => ({ ...p, formUrl: e.target.value }))} placeholder="https://docs.google.com/forms/..." />
            </div>
            <div className="space-y-1.5">
              <Label>Notes / Description</Label>
              <Textarea rows={2} value={gfForm.description} onChange={(e) => setGfForm((p) => ({ ...p, description: e.target.value }))} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={gfForm.active} onChange={(e) => setGfForm((p) => ({ ...p, active: e.target.checked }))} />
              <span>Active in candidate approval dropdowns</span>
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setGfOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={gfBusy}>
                {gfBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save Google Form
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
