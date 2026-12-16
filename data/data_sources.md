# Data sources and limitations

## Unverified project citation

Earlier project documentation cited Nepal Police, Crime Investigation Department, *Crime Monthly E-Bulletin*, Year 9 Issue 4 (Shrawan 2083), as reporting 1,567 registered cases for Kathmandu Valley. The cited bulletin issue is not present in this repository, and the count has not been verified against the original document. It is an **unverified project citation, not an official statistic established by this repository**, and is excluded from historical observations, calculations, charts, and comparisons.

The [CID Crime Information Collection Unit page](https://cid.nepalpolice.gov.np/cid-wings/crime-information-collection-unit/) describes collecting and analyzing crime information and preparing monthly reports for internal reporting. It does not expose a downloadable, row-level incident dataset in the material checked for this repository. A CID bulletin archive or seven-month source-document set was not found in the clone. The historical workspace therefore currently has no official historical observations.

The [Nepal Police latest-news feed](https://nepalpolice.gov.np/ne/news/latest-news/) publishes narrative reports. These selected updates can help readers understand public context, but they are not a complete or consistently structured crime dataset. Arrests and allegations reported there are not findings of guilt, and the news feed is not used as model input.

## Spatial experiment layer

SurakshyaPath uses 1,567 deterministic synthetic records to exercise its geographic algorithms. The generated locations, categories, and severity values are simulation inputs, not official police incident records. Their count is coincidentally the same as the number in the unverified project citation; it is not derived from, calibrated to, or a reconstruction of that citation.

This separation is deliberate: the project can demonstrate risk modelling, routing, and allocation without inventing real-world police coordinates.

## Research/engineering question

The experiment layer asks:

> How sensitive is geographic prioritization and downstream planning to the assumptions inside a risk-scoring formula?

Results should be interpreted as algorithm experiments on synthetic data, not as evidence about actual crime patterns in Kathmandu Valley.

## Historical workspace evidence status

The public historical workspace reads only `data/historical-observations.json`.
That file currently contains an empty source registry and no observations.
Unverified and synthetic records are never returned as verified historical
results. The source schema and ingestion requirements are documented in
[`docs/historical-research.md`](../docs/historical-research.md).
