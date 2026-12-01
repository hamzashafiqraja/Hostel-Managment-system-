import { useFetch } from "../../hooks/useApi";
import { PageHeader, Table, PageLoader, ErrorBox } from "../../components/ui";
import { date } from "../../utils/format";

// Limited resident directory for reception: names and rooms only (no phone, fees or documents).
export function ReceptionResidents() {
  const q = useFetch("/owner/residents");
  return (
    <>
      <PageHeader title="Residents" subtitle="Names and rooms only. Contact details and fees are not visible to reception." />
      {q.loading ? <PageLoader /> : q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : (
        <Table rows={q.data.residents} empty="No residents." columns={[{ title: "Name", render: (r) => <b>{r.user.name}</b> }, { title: "Room", render: (r) => `${r.room.roomNumber} · bed ${r.bed.label}` }]} />
      )}
    </>
  );
}
