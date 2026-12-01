import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { errMsg } from "../../api/client";
import { Input, Select, Textarea, Button } from "../../components/ui";
import { MapPicker } from "../../components/hostel/HostelParts";
import { AREAS } from "../../utils/format";

export default function RegisterOwner() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "", cnic: "", hName: "", type: "boys", area: "", address: "", hPhone: "", whatsapp: "", hEmail: "", description: "", licenseInfo: "" });
  const [loc, setLoc] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const s = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const next = (e) => { e.preventDefault(); setErr(""); setStep(2); window.scrollTo(0, 0); };
  const submit = async (e) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      await register({ role: "owner", name: f.name, email: f.email, phone: f.phone, password: f.password, cnic: f.cnic,
        hostel: { name: f.hName, type: f.type, area: f.area, address: f.address, phone: f.hPhone || f.phone, whatsapp: f.whatsapp, email: f.hEmail, description: f.description, licenseInfo: f.licenseInfo, ...(loc ? { location: loc } : {}) } });
      nav("/owner/verification", { replace: true });
    } catch (er) { setErr(errMsg(er)); window.scrollTo(0, 0); } finally { setBusy(false); }
  };
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold">Register your hostel</h1>
      <p className="mt-1 text-navy-500">Step {step} of 2. After registering you will upload your documents and photos. Your hostel is listed publicly once our team verifies it.</p>
      {err && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      {step === 1 ? (
        <form onSubmit={next} className="card mt-6 grid gap-4 p-6 sm:grid-cols-2">
          <h2 className="text-lg font-bold sm:col-span-2">Owner / warden details</h2>
          <Input label="Full name" required {...s("name")} /><Input label="CNIC number" required placeholder="82101-1234567-1" hint="Used only for verification. Never shown publicly." {...s("cnic")} />
          <Input label="Phone number" type="tel" required {...s("phone")} /><Input label="Email" type="email" required {...s("email")} />
          <Input className="sm:col-span-2" label="Password" type="password" required hint="At least 8 characters with a letter and a number." {...s("password")} />
          <div className="sm:col-span-2"><Button type="submit">Continue to hostel details</Button> <Link to="/login" className="ml-3 text-sm font-semibold text-teal-600">Already have an account?</Link></div>
        </form>
      ) : (
        <form onSubmit={submit} className="card mt-6 grid gap-4 p-6 sm:grid-cols-2">
          <h2 className="text-lg font-bold sm:col-span-2">Hostel details</h2>
          <Input label="Hostel name" required {...s("hName")} />
          <Select label="Hostel type" options={[{ value: "boys", label: "Boys" }, { value: "girls", label: "Girls" }, { value: "coed", label: "Co-education (where legally permitted)" }]} {...s("type")} />
          <Select label="Area" required placeholder="Select an area" options={AREAS} {...s("area")} />
          <Input label="Contact phone" type="tel" placeholder="Defaults to your phone" {...s("hPhone")} />
          <Input className="sm:col-span-2" label="Full address" required {...s("address")} />
          <Input label="WhatsApp number" type="tel" {...s("whatsapp")} /><Input label="Hostel email (optional)" type="email" {...s("hEmail")} />
          <Input className="sm:col-span-2" label="Registration / licence number (if any)" hint="This is stored privately. It is not shown as “official” unless an admin reviews your document." {...s("licenseInfo")} />
          <Textarea className="sm:col-span-2" label="Description" rows={4} {...s("description")} />
          <div className="sm:col-span-2"><span className="label">Location on map</span><MapPicker value={loc} onChange={setLoc} /></div>
          <div className="flex gap-3 sm:col-span-2"><Button type="button" variant="outline" onClick={() => setStep(1)}>Back</Button><Button type="submit" variant="accent" busy={busy}>Register hostel</Button></div>
        </form>
      )}
    </div>
  );
}
