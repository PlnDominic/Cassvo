export interface Report {
  reporter: string;
  reason: string;
  date: string;
}

export function ReportsTab({ reports }: { reports: Report[] }) {
  if (reports.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">No reports on file.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[440px] text-sm">
        <thead>
          <tr className="border-b border-hairline text-left text-xs text-muted">
            <th className="pb-3 font-medium">Reporter</th>
            <th className="pb-3 font-medium">Reason</th>
            <th className="pb-3 font-medium">Date</th>
          </tr>
        </thead>
        <tbody>
          {reports.map((r, i) => (
            <tr key={i} className="border-b border-hairline last:border-b-0">
              <td className="py-3 font-medium text-ink">{r.reporter}</td>
              <td className="py-3 text-ink-soft">{r.reason}</td>
              <td className="py-3 text-muted">{r.date}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
