import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate, useLocation, Navigate } from "react-router-dom";
import { Menu, X, Bell, LogOut, Building2, Heart, Phone, Mail, MapPin, ChevronDown } from "lucide-react";
import { useAuth, homeFor } from "../../context/AuthContext";
import api from "../../api/client";
import { PageLoader } from "../ui";
import { dateTime } from "../../utils/format";

export const Logo = ({ light }) => (
  <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold">
    <span className="grid h-8 w-8 place-items-center rounded-lg bg-navy-900 text-teal-300"><Building2 size={18} /></span>
    <span className={light ? "text-white" : "text-navy-900"}>Mirpur Hostels</span>
  </Link>
);

export function PublicLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  const link = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? "text-teal-600" : "text-navy-700 hover:text-navy-900"}`;
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-40 border-b border-navy-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            <NavLink to="/hostels" className={link}>Find a hostel</NavLink>
            <NavLink to="/map" className={link}>Map</NavLink>
            <NavLink to="/compare" className={link}>Compare</NavLink>
            <a href="/#how" className="rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 hover:text-navy-900">How it works</a>
            <a href="/#faq" className="rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 hover:text-navy-900">FAQ</a>
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                <button className="btn btn-primary btn-sm" onClick={() => nav(homeFor(user.role))}>My dashboard</button>
                <button className="btn btn-ghost btn-sm" onClick={logout}>Sign out</button>
              </>
            ) : (
              <>
                <Link to="/register/owner" className="btn btn-ghost btn-sm">List your hostel</Link>
                <Link to="/login" className="btn btn-outline btn-sm">Sign in</Link>
                <Link to="/register" className="btn btn-accent btn-sm">Sign up</Link>
              </>
            )}
          </div>
          <button className="rounded-lg p-2 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open}>{open ? <X /> : <Menu />}</button>
        </div>
        {open && (
          <div className="space-y-1 border-t border-navy-100 bg-white px-4 py-3 md:hidden">
            {[["/hostels", "Find a hostel"], ["/map", "Map"], ["/compare", "Compare"]].map(([to, t]) => <NavLink key={to} to={to} className="block rounded-lg px-3 py-2.5 font-semibold hover:bg-navy-50">{t}</NavLink>)}
            {user ? (
              <>
                <Link to={homeFor(user.role)} className="block rounded-lg bg-navy-900 px-3 py-2.5 text-center font-semibold text-white">My dashboard</Link>
                <button onClick={logout} className="block w-full rounded-lg px-3 py-2.5 text-left font-semibold hover:bg-navy-50">Sign out</button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link to="/login" className="btn btn-outline">Sign in</Link>
                <Link to="/register" className="btn btn-accent">Sign up</Link>
                <Link to="/register/owner" className="btn btn-ghost col-span-2">List your hostel</Link>
              </div>
            )}
          </div>
        )}
      </header>
      <main id="main" className="flex-1"><Outlet /></main>
      <Footer />
    </div>
  );
}

export function Footer() {
  return (
    <footer className="bg-navy-950 text-navy-200">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo light />
          <p className="mt-3 max-w-sm text-sm text-navy-300">A directory and management platform for student hostels in Mirpur, Azad Jammu &amp; Kashmir. Compare hostels, see live seat availability and apply online.</p>
          <p className="mt-3 max-w-sm text-xs text-navy-400">“Platform verified” means our team reviewed the owner’s identity, authority and photos. It is not a government licence or official registration.</p>
        </div>
        <div>
          <h4 className="mb-3 font-display text-sm font-bold text-white">Explore</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/hostels" className="hover:text-white">Find a hostel</Link></li>
            <li><Link to="/map" className="hover:text-white">Hostel map</Link></li>
            <li><Link to="/compare" className="hover:text-white">Compare hostels</Link></li>
            <li><Link to="/register/owner" className="hover:text-white">Register your hostel</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 font-display text-sm font-bold text-white">Contact</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-center gap-2"><MapPin size={15} /> Mirpur, Azad Jammu &amp; Kashmir</li>
            <li className="flex items-center gap-2"><Mail size={15} /> support@mirpurhostels.example</li>
            <li className="flex items-center gap-2"><Phone size={15} /> +92 5827 000000</li>
          </ul>
          <p className="mt-2 text-xs text-navy-400">Contact details are placeholders. Set yours before launch.</p>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-navy-400">© {new Date().getFullYear()} Mirpur Hostels. All rights reserved.</div>
    </footer>
  );
}

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ notifications: [], unread: 0 });
  const ref = useRef(null);
  const nav = useNavigate();
  const load = () => api.get("/notifications").then((r) => setData(r.data)).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const go = async (n) => {
    if (!n.read) await api.patch(`/notifications/${n._id}/read`).catch(() => {});
    setOpen(false);
    load();
    if (n.link) nav(n.link);
  };
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => { setOpen((o) => !o); load(); }} className="relative rounded-xl p-2 text-navy-600 hover:bg-navy-50" aria-label={`Notifications, ${data.unread} unread`}>
        <Bell size={20} />
        {data.unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-teal-500 px-1 text-[10px] font-bold text-white">{data.unread > 9 ? "9+" : data.unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[92vw] overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-lift">
          <div className="flex items-center justify-between border-b border-navy-100 px-4 py-3">
            <span className="font-bold">Notifications</span>
            {data.unread > 0 && <button className="text-xs font-semibold text-teal-600" onClick={async () => { await api.patch("/notifications/read-all"); load(); }}>Mark all read</button>}
          </div>
          <ul className="max-h-96 divide-y divide-navy-50 overflow-y-auto">
            {data.notifications.length === 0 && <li className="px-4 py-8 text-center text-sm text-navy-400">You are all caught up.</li>}
            {data.notifications.map((n) => (
              <li key={n._id}>
                <button onClick={() => go(n)} className={`block w-full px-4 py-3 text-left hover:bg-navy-50 ${n.read ? "" : "bg-teal-50/50"}`}>
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="line-clamp-2 text-xs text-navy-500">{n.message}</p>
                  <p className="mt-1 text-[11px] text-navy-400">{dateTime(n.createdAt)}</p>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function DashboardLayout({ items, roleLabel }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  const nav = (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2" aria-label="Dashboard">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? "bg-teal-500 text-white" : "text-navy-200 hover:bg-white/10 hover:text-white"}`}>
          <Icon size={18} /> {label}
        </NavLink>
      ))}
    </nav>
  );
  return (
    <div className="flex min-h-screen bg-paper">
      <aside className="hidden w-64 shrink-0 flex-col bg-navy-900 lg:flex">
        <div className="px-5 py-5"><Logo light /></div>
        {nav}
        <div className="border-t border-white/10 p-4">
          <Link to="/" className="mb-2 flex items-center gap-2 text-xs text-navy-300 hover:text-white"><Heart size={13} /> Back to website</Link>
          <button onClick={logout} className="flex items-center gap-2 text-sm font-semibold text-navy-200 hover:text-white"><LogOut size={16} /> Sign out</button>
        </div>
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/60" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-navy-900">
            <div className="flex items-center justify-between px-5 py-5"><Logo light /><button className="text-white" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button></div>
            {nav}
            <div className="border-t border-white/10 p-4"><button onClick={logout} className="flex items-center gap-2 text-sm font-semibold text-navy-200"><LogOut size={16} /> Sign out</button></div>
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-navy-100 bg-white/90 px-4 backdrop-blur">
          <button className="rounded-lg p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
          <span className="hidden text-sm font-semibold text-navy-500 lg:block">{roleLabel}</span>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Link to="profile" className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-navy-50">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-navy-900 text-sm font-bold text-white">{user?.name?.[0]}</span>
              <span className="hidden text-sm font-semibold sm:block">{user?.name}</span><ChevronDown size={14} className="hidden text-navy-400 sm:block" />
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6"><Outlet /></main>
      </div>
    </div>
  );
}

export function RequireRole({ roles, children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}
