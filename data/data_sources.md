# Data sources and limitations

## Nepal Police CID monthly e-bulletins

The official [CID Crime Monthly E-Bulletin archive](https://cid.nepalpolice.gov.np/publication/4/)
lists monthly bulletin PDFs. The four FY 2083/84 issues found on the checked
archive page are Shrawan (Year 9, Issue 4), Bhadra (Issue 5), Ashoj (Issue 6),
and Kartik (Issue 7), with publication dates recorded in Bikram Sambat in
`data/research-sources.json`. The archive page was checked on 2026-12-16.
These are source leads, not proof of complete fiscal-year coverage.

The Shrawan 2083 PDF is available at its
[official source URL](https://cid.nepalpolice.gov.np/media/filer_public/45/36/4536eab4-1ad3-480e-9911-3c692c4acc3e/shrawan-masik-bulletin-2083-05-18.pdf).
Its page 7 contains a Kathmandu Valley monthly case-registration chart. One
chart label has been transcribed into `data/historical-observations.json` as
an observed-value candidate with `verificationStatus: "needs_review"`.
Because a second-person review is still required, it is excluded from all
public historical results and comparisons. The other three listed issues
have not been transcribed. No figure from these bulletins is currently
presented as verified research evidence.

The [CID Crime Information Collection Unit page](https://cid.nepalpolice.gov.np/cid-wings/crime-information-collection-unit/)
describes collecting and analyzing crime information and preparing monthly
reports for internal reporting. The bulletins are aggregate publications, not
a public row-level incident dataset. No incident coordinates, municipality
allocations, population denominators, or compatible resource series have
been verified for this analysis.

The [Nepal Police latest-news feed](https://nepalpolice.gov.np/ne/news/latest-news/) publishes narrative reports. These selected updates can help readers understand public context, but they are not a complete or consistently structured crime dataset. Arrests and allegations reported there are not findings of guilt, and the news feed is not used as model input.

## Spatial experiment layer

SurakshyaPath uses 1,567 deterministic synthetic records to exercise its
geographic algorithms. The generated locations, categories, and severity
values are simulation inputs, not official police incident records. The
synthetic row count and a needs-review bulletin candidate happen to use the
same number; the synthetic data was not derived from, calibrated to, or a
reconstruction of the bulletin.

This separation is deliberate: the project can demonstrate risk modelling, routing, and allocation without inventing real-world police coordinates.

## Research/engineering question

The experiment layer asks:

> How sensitive is geographic prioritization and downstream planning to the assumptions inside a risk-scoring formula?

Results should be interpreted as algorithm experiments on synthetic data, not as evidence about actual crime patterns in Kathmandu Valley.

## Historical workspace evidence status

The public historical workspace reads only `data/historical-observations.json`.
That file contains one Shrawan chart candidate marked `needs_review`; it is
not returned by the historical results API. Archive metadata is held
separately in `data/research-sources.json` and served through a read-only
source-inventory endpoint. No verified observation is currently available.
Unverified and synthetic records are never returned as verified historical
results. The source schema and ingestion requirements are documented in
[`docs/historical-research.md`](../docs/historical-research.md).
