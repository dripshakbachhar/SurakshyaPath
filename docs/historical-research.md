# Historical Research Workspace

## Evidence status

The public workspace is available at `/research/history` and reads its
curated source register and observations from
`data/historical-observations.json`. That file currently contains no sources
or observations. The CID bulletin cited by older project notes is not present
in this repository and has not been verified against the original. It is not
historical data for this workspace.

The synthetic 1,567-record benchmark and its stored experiment outputs remain
separate under `data/synthetic_incidents.csv` and `experiments/`. They must not
be copied into the historical store or described as official records.

## Observation contract

Each observation preserves:

- source ID, source publication, source publication date (or `null`), page
  number, and the original source text; a verified source must have an HTTPS
  source URL or a document path under `/research/sources/`;
- reporting-period start/end text, fiscal year and calendar year where
  identifiable, and the source month label;
- geography name and level, statistical measure, category, and unit;
- original numeric value and normalized value, or a distinct status of
  `missing`, `unavailable`, or `suppressed`;
- extraction method, verification status, reporting-period type,
  comparability group, reporting definition, classification version, and
  reviewer identifier/timestamp for verified records.

`observed` includes a genuine numeric zero. For non-observed statuses both
numeric value fields must be `null`. Complaints, registered cases, arrests,
accused persons, and other administrative indicators have separate measure
identifiers. Monthly, annual, cumulative, and other reporting periods remain
separate.

Nepali digits are normalized by `data/historical-data.js`; the original text
must remain unchanged. The fiscal-year helper uses Nepali calendar month
numbers with Shrawan (month 4) starting the fiscal year: Baisakh through Asar
belong to the fiscal year that began in the previous Nepali year. Apply it
only when both the Nepali year and month are identifiable from the source.

Duplicate source/page/period/geography/measure/category keys are rejected.
Comparisons require matching measure, unit, period type, comparability group,
geographic level, reporting definition, and classification version. Monthly
records are paired by their source month label and category; ambiguous
multiple observations are not summed. Percentage change is undefined when
the comparison-period value is zero.

## Human verification and ingestion

Historical source files are curated repository inputs, not public uploads.
There is deliberately no public write endpoint or submission form.

1. Obtain the original publication and record its publisher, title,
   publication date, stable URL or repository-relative document path, and
   applicable reuse/licensing terms. Retain the source document separately
   from normalized observations.
2. Transcribe the page number and the exact relevant Nepali text. Record the
   measure, category, unit, geography, reporting-period type, period bounds,
   source month, and any definition/classification notes. Do not infer a
   district or municipality value from a Valley-wide total.
3. Store the source transcription and numeric values with
   `verificationStatus: "needs_review"` until a reviewer has checked the
   record against the original page. Uncertain OCR, illegible digits,
   ambiguous headings, and unresolved period definitions remain
   `needs_review` or `unverified`; they are not returned by the public API.
4. A reviewer verifies the publication and page, compares every extracted
   figure with the original Nepali text, checks numeral normalization and
   reporting-period type, and confirms the geography and measure definition.
   Record a non-empty `verifiedBy` identifier and ISO `verifiedAt` timestamp
   on the source and observation, alongside the review decision in the change
   history. Only then may the source and observation be marked `verified`.
5. Validate the JSON file and run the focused historical tests, then review
   its diff and source citations. Keep all source documents and their
   observations traceable; do not replace original text with translations or
   normalized digits.

Ingestion is blocked until the source publication is available for inspection.
No value should be inferred from previous prose, screenshots not included in
the repository, or synthetic experiment results.

## API and display rules

`GET /api/research/history` is read-only. It accepts optional `measure`,
`category`, `year`, `compareYear`, and `periodType` query parameters and
rejects unknown or malformed parameters. Results are limited to verified,
observed Kathmandu Valley-wide records. Available years and categories are
derived only from eligible observations. The API never serves source records
as verified data solely because they appear in the JSON file.

The page provides filter controls, an evidence table, pairwise visual
comparisons, source citations, reporting-consistency context, and explicit
empty/error states. A chart is rendered only for compatible verified pairs;
the accompanying table is its accessible alternative. With no verified
records, the period/category options and result areas remain empty rather
than displaying synthetic or illustrative values.

No population denominator or compatible resource series is currently
available. Population-adjusted rates, resource comparisons, geographic
subdivision analysis, causal claims, and incident-level maps are therefore
not produced. Absence of a document from the local repository does not prove
that a reporting month is missing from the original publication archive.

## Statistical interpretation

Recorded cases measure administrative registrations, not all underlying
crime occurrence. Counts can change with reporting behavior, registration
practice, publication coverage, definitions, and classification. Descriptive
association is not evidence of causation. An old census denominator alone
cannot represent short-term population movement.
