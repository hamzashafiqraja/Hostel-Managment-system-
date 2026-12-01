import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { errMsg } from "../../api/client";
import { Input, Button } from "../../components/ui";

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "", cnic: "", university: "", department: "", studentId: "", guardianName: "", guardianPhone: "", emergencyContact: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const s = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const submit = async (e) => {
    e.preventDefault(); setErr(""); setBusy(true);
    const { name, email, phone, password, cnic, ...profile } = f;
    try { await register({ role: "student", name, email, phone, password, cnic, studentProfile: profile }); nav("/student", { replace: true }); }
    catch (er) { setErr(errMsg(er)); window.scrollTo(0, 0); } finally { setBusy(false); }
  };
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold">Create a student account</h1>
      <p className="mt-1 text-navy-500">Apply for seats, pay fees and file requests. Your CNIC and guardian details are only visible to the hostel you stay at.</p>
      <form onSubmit={submit} className="card mt-6 space-y-6 p-6">
        {err && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-2 text-lg font-bold">Your account</legend>
          <Input label="Full name" required {...s("name")} /><Input label="Phone number" type="tel" required placeholder="03xx xxxxxxx" {...s("phone")} />
          <Input label="Email" type="email" required autoComplete="email" {...s("email")} />
          <Input label="Password" type="password" required autoComplete="new-password" hint="At least 8 characters with a letter and a number." {...s("password")} />
          <Input label="CNIC / B-Form (optional)" placeholder="82101-1234567-1" {...s("cnic")} />
        </fieldset>
        <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-2 text-lg font-bold">Education</legend>
          <Input label="University / college" {...s("university")} /><Input label="Department" {...s("department")} /><Input label="Student ID (optional)" {...s("studentId")} />
        </fieldset>
        <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-2 text-lg font-bold">Guardian and emergency</legend>
          <Input label="Guardian name" {...s("guardianName")} /><Input label="Guardian phone" type="tel" {...s("guardianPhone")} /><Input label="Emergency contact" type="tel" {...s("emergencyContact")} />
        </fieldset>
        <Button type="submit" variant="accent" busy={busy} className="w-full sm:w-auto">Create account</Button>
        <p className="text-sm text-navy-500">Already registered? <Link to="/login" className="font-semibold text-teal-600">Sign in</Link></p>
      </form>
    </div>
  );
}
