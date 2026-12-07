import { Database } from "lucide-react";
import type { UsageResponse } from "../../types/usage";

export default function DataQuality({
  quality,
}: {
  quality: UsageResponse["metadata"];
}) {
  return (
    <section id="data-quality" className="panel quality-panel">
      <div className="section-heading">
        <div>
          <h2>
            <Database size={17} aria-hidden="true" /> Data quality
          </h2>
          <p>
            Source-wide audit · these counts stay fixed when dashboard filters
            change
          </p>
        </div>
        <span className="badge badge-quality">
          {quality.issues.length} audit events
        </span>
      </div>
      <div className="quality-grid">
        {[
          ["Source records", quality.totalRecords],
          ["Duplicates removed", quality.duplicateRecords],
          ["Invalid metric values", quality.invalidMetricValues],
          ["Missing metric values", quality.missingMetricValues],
          ["Conflicting groups", quality.conflictingGroups],
        ].map(([label, value]) => (
          <div key={label}>
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <details className="audit-details">
        <summary>Inspect cleaning decisions and affected records</summary>
        <p className="small-note">
          {quality.retainedRecords} records retained ·{" "}
          {quality.fullyValidRecords} fully valid · {quality.excludedRecords}{" "}
          records excluded.
        </p>
        <p className="small-note">
          Exact normalized duplicates are removed. Invalid metric values become
          unavailable; other fields are retained. Different records with the
          same date, service and region remain flagged. No service is guessed or
          reassigned. Missing service-days are shown in chart coverage and table
          day counts.
        </p>
        <ul className="audit-list">
          {quality.issues.map((issue, index) => (
            <li key={index}>
              <span className="audit-code">
                {issue.code.replaceAll("_", " ")}
              </span>
              <div>
                <strong>
                  Row {issue.row}
                  {issue.date ? ` · ${issue.date}` : ""}
                  {issue.service ? ` · ${issue.service}` : ""}
                </strong>
                <p>{issue.message}</p>
              </div>
            </li>
          ))}
        </ul>
        {!quality.issues.length && <p>No record-level issues found.</p>}
      </details>
    </section>
  );
}
