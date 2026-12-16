'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const HistoricalData = require('../data/historical-data');

function observation(overrides = {}) {
  return {
    id: 'obs-1',
    sourceId: 'cid-test',
    pageNumber: 1,
    publicationDate: '2082-01-15',
    publicationDateCalendarSystem: 'BS',
    reportingPeriod: { start: '2082-01', end: '2082-01', calendarSystem: 'BS' },
    fiscalYear: '2081/82',
    calendarYear: null,
    nepaliYear: 2082,
    month: 'Shrawan',
    geography: { name: 'Kathmandu Valley', level: 'valley-wide' },
    measure: 'registered_cases',
    category: 'all',
    originalText: 'दर्ता भएका जम्मा ०',
    originalNumericText: String(overrides.originalValue === undefined ? 0 : overrides.originalValue),
    originalValue: 0,
    normalizedValue: 0,
    unit: 'cases',
    valueStatus: 'observed',
    extractionMethod: 'manual',
    verificationStatus: 'verified',
    verifiedBy: 'reviewer-test',
    verifiedAt: '2026-01-01T00:00:00.000Z',
    comparabilityGroup: 'registered-cases-monthly-v1',
    reportingPeriodType: 'monthly',
    reportingDefinition: 'registered cases',
    classificationVersion: 'v1',
    ...overrides
  };
}

function dataset(observations = [observation()]) {
  return {
    schemaVersion: HistoricalData.SCHEMA_VERSION,
    sources: [{
      id: 'cid-test',
      title: 'Test source',
      publisher: 'Nepal Police',
      publicationDate: null,
      publicationDateCalendarSystem: 'BS',
      verificationStatus: 'verified',
      sourceUrl: 'https://example.test/test-source.pdf',
      verifiedBy: 'reviewer-test',
      verifiedAt: '2026-01-01T00:00:00.000Z'
    }],
    observations
  };
}

test('Nepali digits and Indian-style digit grouping parse without changing source text', () => {
  assert.equal(HistoricalData.normalizeNepaliNumerals('०१२३४५६७८९'), '0123456789');
  assert.equal(HistoricalData.parseNepaliNumber('१,२३,४५६'), 123456);
  assert.equal(HistoricalData.parseNepaliNumber('1,234,567'), 1234567);
  assert.equal(HistoricalData.parseNepaliNumber('−१२.५'), -12.5);
  assert.throws(() => HistoricalData.parseNepaliNumber('१२,३४'), /supported Nepali\/Arabic number/);
  assert.throws(() => HistoricalData.parseNepaliNumber('१२ cases'), /supported Nepali\/Arabic number/);
});

test('Nepali month assignment follows the Shrawan-start fiscal year', () => {
  assert.equal(HistoricalData.fiscalYearForNepaliMonth(2082, 1), '2081/82');
  assert.equal(HistoricalData.fiscalYearForNepaliMonth(2082, 3), '2081/82');
  assert.equal(HistoricalData.fiscalYearForNepaliMonth(2082, 4), '2082/83');
  assert.equal(HistoricalData.fiscalYearForNepaliMonth(2082, 12), '2082/83');
  assert.throws(() => HistoricalData.fiscalYearForNepaliMonth(2082, 13), /year and month/);
});

test('historical schema preserves a genuine zero separately from missing values', () => {
  assert.equal(HistoricalData.validateHistoricalDataset(dataset()).observations[0].normalizedValue, 0);
  const missing = observation({
    id: 'obs-missing',
    valueStatus: 'missing',
    originalNumericText: null,
    originalValue: null,
    normalizedValue: null,
    reportingPeriodType: 'cumulative'
  });
  assert.equal(HistoricalData.validateHistoricalDataset(dataset([missing])).observations[0].valueStatus, 'missing');
  assert.throws(() => HistoricalData.validateHistoricalDataset(dataset([
    observation({ valueStatus: 'unavailable', normalizedValue: 0 })
  ])), /must be null for non-observed values/);
  assert.throws(() => HistoricalData.validateHistoricalDataset(dataset([
    observation({ originalNumericText: '१५६८' })
  ])), /must preserve the source number/);
  assert.throws(() => HistoricalData.validateHistoricalDataset(dataset([
    observation({ originalNumericText: null })
  ])), /must preserve the source number/);
  assert.throws(() => HistoricalData.validateHistoricalDataset({
    ...dataset(),
    sources: [{
      id: 'cid-test',
      title: 'Unverified',
      publisher: 'Unknown',
      publicationDate: null,
      publicationDateCalendarSystem: 'BS',
      verificationStatus: 'unverified'
    }]
  }), /cannot be verified while its source is unverified/);
});

test('duplicate observations are rejected and cumulative records remain distinct', () => {
  assert.throws(
    () => HistoricalData.validateHistoricalDataset(dataset([observation(), observation({ id: 'obs-2' })])),
    /Duplicate historical observation key/
  );
  const cumulative = observation({
    id: 'obs-cumulative',
    reportingPeriod: { start: '2082-01', end: '2082-03', calendarSystem: 'BS' },
    reportingPeriodType: 'cumulative'
  });
  assert.equal(HistoricalData.validateHistoricalDataset(dataset([observation(), cumulative])).observations.length, 2);
  const sameBoundsDifferentType = observation({
    id: 'obs-cumulative-same-bounds',
    reportingPeriodType: 'cumulative'
  });
  assert.equal(HistoricalData.validateHistoricalDataset(dataset([observation(), sameBoundsDifferentType])).observations.length, 2);
});

test('only verified, observed records are eligible for historical results', () => {
  const records = [
    observation(),
    observation({ id: 'review', reportingPeriod: { start: '2082-02', end: '2082-02', calendarSystem: 'BS' }, verificationStatus: 'needs_review' }),
    observation({ id: 'zero-missing', reportingPeriod: { start: '2082-03', end: '2082-03', calendarSystem: 'BS' }, valueStatus: 'suppressed', originalNumericText: null, originalValue: null, normalizedValue: null }),
    observation({ id: 'district', reportingPeriod: { start: '2082-04', end: '2082-04', calendarSystem: 'BS' }, geography: { name: 'Kathmandu', level: 'district' } })
  ];
  assert.deepEqual(HistoricalData.verifiedObservations(dataset(records)).map(record => record.id), ['obs-1']);
});

test('the checked-in CID extraction candidate preserves source numerals but remains unverified', () => {
  const stored = HistoricalData.loadHistoricalDataset();
  assert.equal(stored.observations.length, 1);
  assert.equal(stored.observations[0].originalNumericText, '१५६७');
  assert.equal(stored.observations[0].originalValue, 1567);
  assert.equal(stored.observations[0].verificationStatus, 'needs_review');
  assert.deepEqual(HistoricalData.verifiedObservations(stored), []);
});

test('comparability checks flag incompatible or undocumented reporting definitions', () => {
  const monthly = observation();
  assert.deepEqual(HistoricalData.isComparable(monthly, observation({
    id: 'annual',
    reportingPeriodType: 'annual'
  })), {
    comparable: false,
    reasons: ['reporting period type differs or is undocumented']
  });
  assert.equal(HistoricalData.isComparable(monthly, observation({ id: 'matching' })).comparable, true);
  assert.equal(
    HistoricalData.isComparable(monthly, observation({ id: 'unknown-definition', reportingDefinition: null })).comparable,
    false
  );
});

test('historical comparisons pair same-month compatible records and guard zero denominators', () => {
  const baseline = observation({
    id: 'baseline',
    reportingPeriod: { start: '2081-04', end: '2081-04', calendarSystem: 'BS' },
    fiscalYear: '2081/82',
    month: 'Shrawan',
    normalizedValue: 0,
    originalValue: 0
  });
  const current = observation({
    id: 'current',
    reportingPeriod: { start: '2082-04', end: '2082-04', calendarSystem: 'BS' },
    fiscalYear: '2082/83',
    month: 'Shrawan',
    normalizedValue: 12,
    originalValue: 12
  });
  const result = HistoricalData.buildComparisons(
    [baseline, current],
    '2082/83',
    '2081/82',
    dataset().sources
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].absoluteChange, 12);
  assert.equal(result[0].percentageChange, null);
  assert.equal(result[0].percentageChangeStatus, 'zero-denominator');
  assert.equal(result[0].primarySource.title, 'Test source');

  const incompatible = HistoricalData.buildComparisons(
    [baseline, { ...current, reportingDefinition: 'different definition' }],
    '2082/83',
    '2081/82',
    dataset().sources
  );
  assert.deepEqual(incompatible, []);
});
