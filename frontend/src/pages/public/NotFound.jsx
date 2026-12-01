import { Link } from "react-router-dom";
export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="font-display text-6xl font-bold text-teal-500">404</p>
      <h1 className="mt-2 text-2xl font-bold">We could not find that page</h1>
      <p className="mt-2 text-navy-500">The link may be old or the hostel may no longer be listed.</p>
      <Link to="/hostels" className="btn btn-primary mt-6">Browse hostels</Link>
    </div>
  );
}
