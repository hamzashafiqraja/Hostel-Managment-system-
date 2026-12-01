import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { SlidersHorizontal, X, Map as MapIcon, SearchX } from "lucide-react";
import { useFetch } from "../../hooks/useApi";
import { HostelCard, useFacilityLabels, CompareBar } from "../../components/hostel/HostelParts";
import { Input, Select, Checkbox, EmptyState, ErrorBox, Spinner, Button } from "../../components/ui";
import { AREAS } from "../../utils/format";

const SORTS = [["", "Recommended"], ["price_asc", "Lowest price"], ["price_desc", "Highest price"], ["seats", "Most available seats"], ["newest", "Recently registered"], ["popular", "Most popular"]];
const BOOLS = [["verifiedOnly", "Verified hostels only"], ["availableOnly", "Has available seats"], ["mess", "Mess available"], ["wifi", "Wi-Fi"], ["attachedBathroom", "Attached bathroom"], ["parking", "Parking"], ["laundry", "Laundry"], ["security", "Security (guard or CCTV)"]];

export default function Discover() {
  const [sp, setSp] = useSearchParams();
  const labels = useFacilityLabels();
  const [showFilters, setShowFilters] = useState(false);
  const params = Object.fromEntries(sp.entries());
  const [draftQ, setDraftQ] = useState(params.q || "");
  const { data, loading, error, reload } = useFetch("/hostels", { ...params, limit: 12 });

  useEffect(() => setDraftQ(params.q || ""), [params.q]);
  const set = (k, v) => {
    const next = new URLSearchParams(sp);
    if (v === "" || v === false || v === undefined) next.delete(k); else next.set(k, v === true ? "true" : v);
    next.delete("page");
    setSp(next, { replace: true });
  };
  const activeCount = Object.keys(params).filter((k) => !["q", "sort", "page"].includes(k)).length;
  const clear = () => setSp(params.q ? { q: params.q } : {});

  const filters = (
    <div className="space-y-5">
      <Select label="Area" placeholder="All areas" options={AREAS} value={params.area || ""} onChange={(e) => set("area", e.target.value)} />
      <Select label="Hostel type" placeholder="Boys, girls or co-ed" options={[{ value: "boys", label: "Boys" }, { value: "girls", label: "Girls" }, { value: "coed", label: "Co-education" }]} value={params.type || ""} onChange={(e) => set("type", e.target.value)} />
      <div>
        <span className="label">Monthly rent (PKR)</span>
        <div className="grid grid-cols-2 gap-2">
          <input className="input" type="number" min="0" placeholder="Min" value={params.minPrice || ""} onChange={(e) => set("minPrice", e.target.value)} aria-label="Minimum rent" />
          <input className="input" type="number" min="0" placeholder="Max" value={params.maxPrice || ""} onChange={(e) => set("maxPrice", e.target.value)} aria-label="Maximum rent" />
        </div>
      </div>
      <Select label="Room type" placeholder="Any" options={["single", "double", "triple", "shared"]} value={params.roomType || ""} onChange={(e) => set("roomType", e.target.value)} />
      <Select label="Air conditioning" placeholder="Any" options={[{ value: "true", label: "AC rooms" }, { value: "false", label: "Non-AC rooms" }]} value={params.ac || ""} onChange={(e) => set("ac", e.target.value)} />
      <Select label="Minimum free seats" placeholder="Any" options={["1", "2", "3", "5"].map((n) => ({ value: n, label: `${n}+` }))} value={params.minSeats || ""} onChange={(e) => set("minSeats", e.target.value)} />
      <Select label="Walk to university / college" placeholder="Any distance" options={[{ value: "10", label: "Within 10 min" }, { value: "15", label: "Within 15 min" }, { value: "20", label: "Within 20 min" }, { value: "30", label: "Within 30 min" }]} value={params.nearUni || ""} onChange={(e) => set("nearUni", e.target.value)} />
      <div className="space-y-2.5">{BOOLS.map(([k, t]) => <Checkbox key={k} label={t} checked={params[k] === "true"} onChange={(v) => set(k, v)} />)}</div>
      {activeCount > 0 && <Button variant="ghost" size="sm" onClick={clear}><X size={14} /> Clear filters</Button>}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-24">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Hostels in Mirpur, AJK</h1>
          <p className="mt-1 text-sm text-navy-500">{loading ? "Searching…" : `${data?.total ?? 0} hostel${data?.total === 1 ? "" : "s"} found`}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={(e) => { e.preventDefault(); set("q", draftQ.trim()); }} className="flex gap-2" role="search">
            <input className="input w-48 sm:w-64" placeholder="Search name or location" value={draftQ} onChange={(e) => setDraftQ(e.target.value)} aria-label="Search hostels" />
            <Button type="submit" variant="primary">Search</Button>
          </form>
          <Select options={SORTS.map(([value, label]) => ({ value, label }))} value={params.sort || ""} onChange={(e) => set("sort", e.target.value)} aria-label="Sort hostels" />
          <Link to="/map" className="btn btn-outline"><MapIcon size={16} /> Map</Link>
          <button className="btn btn-outline lg:hidden" onClick={() => setShowFilters(true)}><SlidersHorizontal size={16} /> Filters{activeCount ? ` (${activeCount})` : ""}</button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="card hidden h-fit p-5 lg:block"><h2 className="mb-4 text-lg font-bold">Filters</h2>{filters}</aside>
        <section>
          {loading && <div className="grid place-items-center py-20"><Spinner className="!h-8 !w-8" /></div>}
          {error && <ErrorBox message={error} onRetry={reload} />}
          {!loading && !error && data?.hostels.length === 0 && (
            <EmptyState icon={SearchX} title="No hostels match these filters" hint="Try a wider price range, remove a facility, or search a different area." action={<Button variant="outline" onClick={() => setSp({})}>Reset search</Button>} />
          )}
          {!loading && data?.hostels.length > 0 && (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{data.hostels.map((h) => <HostelCard key={h._id} hostel={h} labels={labels} />)}</div>
              {data.pages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  <Button variant="outline" size="sm" disabled={data.page <= 1} onClick={() => setSp({ ...params, page: data.page - 1 })}>Previous</Button>
                  <span className="text-sm text-navy-500">Page {data.page} of {data.pages}</span>
                  <Button variant="outline" size="sm" disabled={data.page >= data.pages} onClick={() => setSp({ ...params, page: data.page + 1 })}>Next</Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {showFilters && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/60" onClick={() => setShowFilters(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-2xl bg-white p-5">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Filters</h2><button onClick={() => setShowFilters(false)} aria-label="Close filters"><X /></button></div>
            {filters}
            <Button className="mt-5 w-full" variant="accent" onClick={() => setShowFilters(false)}>Show {data?.total ?? ""} results</Button>
          </div>
        </div>
      )}
      <CompareBar />
    </div>
  );
}
