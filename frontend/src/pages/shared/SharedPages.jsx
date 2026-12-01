import { useState } from "react";
import { Megaphone, Trash2, Siren } from "lucide-react";
import api, { imgUrl } from "../../api/client";
import { useFetch, useAction } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { PageHeader, Input, Textarea, Button, Modal, EmptyState, PageLoader, ErrorBox, Badge, Checkbox, useConfirm } from "../../components/ui";
import { ImageUploader } from "../../components/hostel/HostelParts";
import { dateTime } from "../../utils/format";

export function Profile() {
  const { user, refresh } = useAuth();
  const sp = user.studentProfile || {};
  const [f, setF] = useState({ name: user.name, phone: user.phone, university: sp.university || "", department: sp.department || "", studentId: sp.studentId || "", guardianName: sp.guardianName || "", guardianPhone: sp.guardianPhone || "", emergencyContact: sp.emergencyContact || "" });
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const { run, busy } = useAction();
  const s = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const save = async () => {
    const { name, phone, ...studentProfile } = f;
    const body = user.role === "student" ? { name, phone, studentProfile } : { name, phone };
    if (await run(() => api.put("/auth/me", body), "Profile updated.")) refresh();
  };
  const changePw = async () => { if (await run(() => api.put("/auth/password", pw), "Password changed.")) setPw({ currentPassword: "", newPassword: "" }); };
  const upload = async (files) => { const fd = new FormData(); fd.append("avatar", files[0]); await api.post("/auth/me/avatar", fd); await refresh(); };
  return (
    <>
      <PageHeader title="Profile and settings" subtitle={`${user.email} · ${user.role.replace("_", " ")}`} />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card space-y-4 p-5">
          <div className="flex items-center gap-4">
            {user.avatar ? <img src={imgUrl(user.avatar)} alt="" className="h-16 w-16 rounded-full object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-full bg-navy-900 text-2xl font-bold text-white">{user.name[0]}</span>}
            <ImageUploader multiple={false} label="Change photo" onUpload={upload} />
          </div>
          <Input label="Full name" {...s("name")} /><Input label="Phone" type="tel" {...s("phone")} />
          {user.role === "student" && <>
            <Input label="University / college" {...s("university")} /><Input label="Department" {...s("department")} /><Input label="Student ID" {...s("studentId")} />
            <Input label="Guardian name" {...s("guardianName")} /><Input label="Guardian phone" type="tel" {...s("guardianPhone")} /><Input label="Emergency contact" type="tel" {...s("emergencyContact")} /></>}
          <Button busy={busy} onClick={save}>Save changes</Button>
        </div>
        <div className="card h-fit space-y-4 p-5">
          <h2 className="text-lg font-bold">Change password</h2>
          <Input label="Current password" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          <Input label="New password" type="password" autoComplete="new-password" hint="At least 8 characters with a letter and a number." value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
          <Button variant="outline" busy={busy} disabled={!pw.currentPassword || !pw.newPassword} onClick={changePw}>Update password</Button>
        </div>
      </div>
    </>
  );
}

export function Announcements() {
  const { user } = useAuth();
  const q = useFetch("/announcements");
  const confirm = useConfirm();
  const canPost = ["owner", "super_admin"].includes(user.role);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", body: "", isEmergency: false, isAd: false });
  const { run, busy } = useAction();
  const post = async () => {
    if (await run(() => api.post("/announcements", { ...f, ...(f.isAd ? {} : { isAd: undefined }) }), user.role === "owner" ? "Announcement sent to residents." : "Announcement published.")) { setOpen(false); setF({ title: "", body: "", isEmergency: false, isAd: false }); q.reload(); }
  };
  const del = async (a) => { if (await confirm({ title: "Delete announcement?", message: a.title, danger: true, confirmLabel: "Delete" }) && await run(() => api.delete(`/announcements/${a._id}`), "Deleted.")) q.reload(); };
  return (
    <>
      <PageHeader title="Announcements" subtitle={user.role === "owner" ? "Residents are notified when you post." : undefined} actions={canPost && <Button variant="accent" onClick={() => setOpen(true)}><Megaphone size={16} /> New announcement</Button>} />
      {q.loading ? <PageLoader /> : q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : q.data.announcements.length === 0 ? <EmptyState icon={Megaphone} title="No announcements" hint="New notices from your hostel and the platform appear here." /> : (
        <div className="space-y-3">{q.data.announcements.map((a) => (
          <div key={a._id} className={`card p-4 ${a.isEmergency ? "border-red-300 bg-red-50/50" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <div><p className="flex flex-wrap items-center gap-2 font-bold">{a.isEmergency && <Siren size={16} className="text-red-600" />}{a.title}{a.scope === "platform" ? <Badge tone="navy">Platform</Badge> : <Badge tone="teal">{a.hostel?.name || "Hostel"}</Badge>}{a.isAd && <Badge tone="amber">Promotion</Badge>}</p>
                <p className="mt-1 whitespace-pre-line text-sm text-navy-700">{a.body}</p><p className="mt-2 text-xs text-navy-400">{dateTime(a.createdAt)}</p></div>
              {canPost && <button onClick={() => del(a)} aria-label="Delete" className="text-navy-300 hover:text-red-600"><Trash2 size={17} /></button>}
            </div></div>))}</div>)}
      <Modal open={open} onClose={() => setOpen(false)} title="New announcement" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button variant="accent" busy={busy} onClick={post}>Publish</Button></>}>
        <div className="space-y-4"><Input label="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /><Textarea label="Message" rows={5} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
          <Checkbox label="Emergency announcement" checked={f.isEmergency} onChange={(v) => setF({ ...f, isEmergency: v })} />
          {user.role === "super_admin" && <Checkbox label="Promotion / advertisement" checked={f.isAd} onChange={(v) => setF({ ...f, isAd: v })} />}</div>
      </Modal>
    </>
  );
}
