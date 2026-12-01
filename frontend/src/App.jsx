import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Home, ClipboardList, BedDouble, Wallet, Utensils, MessageSquareWarning, Heart, Megaphone, User, Building2, Users, DoorOpen, ShieldCheck, Star, BarChart3, UserCog, LayoutDashboard, ListChecks, ScrollText, Sparkles, Eye } from "lucide-react";
import { PublicLayout, DashboardLayout, RequireRole } from "./components/layout/Layouts";
import { PageLoader } from "./components/ui";

const Landing = lazy(() => import("./pages/public/Landing"));
const Discover = lazy(() => import("./pages/public/Discover"));
const HostelDetail = lazy(() => import("./pages/public/HostelDetail"));
const MapPage = lazy(() => import("./pages/public/MapPage"));
const Compare = lazy(() => import("./pages/public/Compare"));
const NotFound = lazy(() => import("./pages/public/NotFound"));
const Login = lazy(() => import("./pages/auth/Login"));
const Register = lazy(() => import("./pages/auth/Register"));
const RegisterOwner = lazy(() => import("./pages/auth/RegisterOwner"));
const L = (name) => lazy(() => import("./pages/student/StudentPages").then((m) => ({ default: m[name] })));
const O1 = (name) => lazy(() => import("./pages/owner/OwnerPages").then((m) => ({ default: m[name] })));
const O2 = (name) => lazy(() => import("./pages/owner/OwnerPages2").then((m) => ({ default: m[name] })));
const A = (name) => lazy(() => import("./pages/admin/AdminPages").then((m) => ({ default: m[name] })));
const S = (name) => lazy(() => import("./pages/shared/SharedPages").then((m) => ({ default: m[name] })));
const R = (name) => lazy(() => import("./pages/reception/ReceptionPages").then((m) => ({ default: m[name] })));

const StudentHome = L("StudentHome"), StudentBookings = L("StudentBookings"), StudentStay = L("StudentStay"), StudentFees = L("StudentFees"), StudentMess = L("StudentMess"), StudentComplaints = L("StudentComplaints"), StudentFavorites = L("StudentFavorites");
const OwnerHome = O1("OwnerHome"), OwnerProfile = O1("OwnerProfile"), OwnerRooms = O1("OwnerRooms"), OwnerApplications = O1("OwnerApplications"), OwnerResidents = O1("OwnerResidents");
const OwnerFees = O2("OwnerFees"), OwnerMess = O2("OwnerMess"), OwnerComplaints = O2("OwnerComplaints"), Visitors = O2("Visitors"), OwnerStaff = O2("OwnerStaff"), OwnerReviews = O2("OwnerReviews"), OwnerReports = O2("OwnerReports"), OwnerVerification = O2("OwnerVerification");
const AdminHome = A("AdminHome"), AdminHostels = A("AdminHostels"), AdminUsers = A("AdminUsers"), AdminBookings = A("AdminBookings"), AdminModeration = A("AdminModeration"), AdminFacilities = A("AdminFacilities"), AdminLogs = A("AdminLogs");
const Profile = S("Profile"), Announcements = S("Announcements");
const ReceptionResidents = R("ReceptionResidents");

const studentNav = [
  { to: "/student", label: "Overview", icon: Home, end: true }, { to: "/student/bookings", label: "My applications", icon: ClipboardList }, { to: "/student/stay", label: "My stay", icon: BedDouble },
  { to: "/student/fees", label: "Fees & receipts", icon: Wallet }, { to: "/student/mess", label: "Mess & meals", icon: Utensils }, { to: "/student/complaints", label: "Complaints", icon: MessageSquareWarning },
  { to: "/student/announcements", label: "Announcements", icon: Megaphone }, { to: "/student/favorites", label: "Saved hostels", icon: Heart }, { to: "/student/profile", label: "Profile", icon: User },
];
const ownerNav = [
  { to: "/owner", label: "Overview", icon: LayoutDashboard, end: true }, { to: "/owner/applications", label: "Applications", icon: ClipboardList }, { to: "/owner/rooms", label: "Rooms & beds", icon: BedDouble },
  { to: "/owner/residents", label: "Residents", icon: Users }, { to: "/owner/fees", label: "Fees & payments", icon: Wallet }, { to: "/owner/mess", label: "Mess", icon: Utensils },
  { to: "/owner/complaints", label: "Complaints", icon: MessageSquareWarning }, { to: "/owner/visitors", label: "Visitors", icon: DoorOpen }, { to: "/owner/staff", label: "Reception staff", icon: UserCog },
  { to: "/owner/announcements", label: "Announcements", icon: Megaphone }, { to: "/owner/reviews", label: "Reviews", icon: Star }, { to: "/owner/reports", label: "Reports", icon: BarChart3 },
  { to: "/owner/profile-hostel", label: "Hostel profile", icon: Building2 }, { to: "/owner/verification", label: "Verification", icon: ShieldCheck }, { to: "/owner/profile", label: "My account", icon: User },
];
const receptionNav = [
  { to: "/reception", label: "Visitors", icon: DoorOpen, end: true }, { to: "/reception/residents", label: "Residents", icon: Users }, { to: "/reception/announcements", label: "Announcements", icon: Megaphone }, { to: "/reception/profile", label: "Profile", icon: User },
];
const adminNav = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true }, { to: "/admin/hostels", label: "Hostels & verification", icon: ShieldCheck }, { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/bookings", label: "Bookings", icon: ClipboardList }, { to: "/admin/moderation", label: "Moderation", icon: Eye }, { to: "/admin/facilities", label: "Facilities", icon: ListChecks },
  { to: "/admin/announcements", label: "Announcements & ads", icon: Megaphone }, { to: "/admin/logs", label: "Activity log", icon: ScrollText }, { to: "/admin/profile", label: "Profile", icon: User },
];

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Landing />} />
          <Route path="hostels" element={<Discover />} />
          <Route path="hostels/:id" element={<HostelDetail />} />
          <Route path="map" element={<MapPage />} />
          <Route path="compare" element={<Compare />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="register/owner" element={<RegisterOwner />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="student" element={<RequireRole roles={["student"]}><DashboardLayout items={studentNav} roleLabel="Student dashboard" /></RequireRole>}>
          <Route index element={<StudentHome />} /><Route path="bookings" element={<StudentBookings />} /><Route path="stay" element={<StudentStay />} /><Route path="fees" element={<StudentFees />} />
          <Route path="mess" element={<StudentMess />} /><Route path="complaints" element={<StudentComplaints />} /><Route path="announcements" element={<Announcements />} /><Route path="favorites" element={<StudentFavorites />} /><Route path="profile" element={<Profile />} />
        </Route>

        <Route path="owner" element={<RequireRole roles={["owner"]}><DashboardLayout items={ownerNav} roleLabel="Hostel owner dashboard" /></RequireRole>}>
          <Route index element={<OwnerHome />} /><Route path="applications" element={<OwnerApplications />} /><Route path="rooms" element={<OwnerRooms />} /><Route path="residents" element={<OwnerResidents />} />
          <Route path="fees" element={<OwnerFees />} /><Route path="mess" element={<OwnerMess />} /><Route path="complaints" element={<OwnerComplaints />} /><Route path="visitors" element={<Visitors />} />
          <Route path="staff" element={<OwnerStaff />} /><Route path="announcements" element={<Announcements />} /><Route path="reviews" element={<OwnerReviews />} /><Route path="reports" element={<OwnerReports />} />
          <Route path="profile-hostel" element={<OwnerProfile />} /><Route path="verification" element={<OwnerVerification />} /><Route path="profile" element={<Profile />} />
        </Route>

        <Route path="reception" element={<RequireRole roles={["reception"]}><DashboardLayout items={receptionNav} roleLabel="Reception" /></RequireRole>}>
          <Route index element={<Visitors />} /><Route path="residents" element={<ReceptionResidents />} /><Route path="announcements" element={<Announcements />} /><Route path="profile" element={<Profile />} />
        </Route>

        <Route path="admin" element={<RequireRole roles={["super_admin"]}><DashboardLayout items={adminNav} roleLabel="Super admin" /></RequireRole>}>
          <Route index element={<AdminHome />} /><Route path="hostels" element={<AdminHostels />} /><Route path="users" element={<AdminUsers />} /><Route path="bookings" element={<AdminBookings />} />
          <Route path="moderation" element={<AdminModeration />} /><Route path="facilities" element={<AdminFacilities />} /><Route path="announcements" element={<Announcements />} /><Route path="logs" element={<AdminLogs />} /><Route path="profile" element={<Profile />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
