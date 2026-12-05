export default function History({ data }) {
  if (!data.history.length) {
    return <div className="card muted">No changes yet. Published changes will appear here.</div>;
  }

  return (
    <div className="card scroll">
      <table>
        <thead><tr><th>Date & time</th><th>Changed by</th><th>Change</th></tr></thead>
        <tbody>
          {data.history.map((h, i) => (
            <tr key={data.history.length - i}>
              <td>{h.at}</td>
              <td>{h.by}</td>
              <td>{h.message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
