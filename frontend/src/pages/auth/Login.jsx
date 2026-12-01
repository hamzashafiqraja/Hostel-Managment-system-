import { useState } from "react";
import { Link, useNavigate, useLocation, Navigate } from "react-router-dom";
import { useAuth, homeFor } from "../../context/AuthContext";
import { errMsg } from "../../api/client";
import { Input, Button } from "../../components/ui";

export default function Login() {
  const { login, user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [f, setF] = useState({ email: "", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  const submit = async (e) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try { const u = await login(f.email, f.password); nav(loc.state?.from || homeFor(u.role), { replace: true }); }
    catch (er) { setErr(errMsg(er)); } finally { setBusy(false); }
  };
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-14 md:grid-cols-2 md:items-center">
      <div className="hidden md:block"><h1 className="text-4xl font-bold">Welcome back</h1><p className="mt-3 text-navy-500">Sign in to track applications, pay fees, manage your hostel or review verifications.</p></div>
      <form onSubmit={submit} className="card space-y-4 p-6" noValidate>
        <h2 className="text-2xl font-bold md:hidden">Sign in</h2>
        {err && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <Input label="Email" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Input label="Password" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <Button type="submit" busy={busy} className="w-full">Sign in</Button>
        <p className="text-center text-sm text-navy-500">New here? <Link to="/register" className="font-semibold text-teal-600">Create a student account</Link> or <Link to="/register/owner" className="font-semibold text-teal-600">register a hostel</Link></p>
      </form>
    </div>
  );
}
