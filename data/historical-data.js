'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DATA_FILE = path.join(__dirname, 'historical-observations.json');
const SCHEMA_VERSION = 2;
const MEASURES = Object.freeze([
  'complaints',
  'registered_cases',
  'arrests',
  'accused_persons',
  'other_administrative_indicator'
]);
const VERIFICATION_STATUSES = Object.freeze(['verified', 'needs_review', 'unverified']);
const VALUE_STATUSES = Object.freeze(['observed', 'missing', 'unavailable', 'suppressed']);
const REPORTING_PERIOD_TYPES = Object.freeze(['monthly', 'annual', 'cumulative', 'other']);

const NEPALI_DIGITS = '०१२३४५६७८९';
const DIGIT_MAP = new Map(Array.from(NEPALI_DIGITS, (digit, index) => [digit, String(index)]));

function normalizeNepaliNumerals(value) {
  if (typeof value !== 'string') throw new TypeError('Numeric source value must be text.');
  return Array.from(value, character => DIGIT_MAP.get(character) || character).join('');
}

function parseNepaliNumber(value) {
  const normalized = normalizeNepaliNumerals(value).trim().replace(/[−–]/g, '-');
  const grouped = '(?:\\d{1,3}(?:,\\d{3})+|\\d{1,2}(?:,\\d{2})*,\\d{3})';
  const numeric = new RegExp(`^[+-]?(?:\\d+|${grouped})(?:\\.\\d+)?$`);
  if (!numeric.test(normalized)) {
    throw new TypeError('Numeric source value is not a supported Nepali/Arabic number.');
  }
  const result = Number(normalized.replace(/,/g, ''));
  if (!Number.isFinite(result)) throw new TypeError('Numeric source value is outside the supported range.');
  return result;
}

function fiscalYearForNepaliMonth(year, month) {
  if (!Number.isInteger(year) || year < 1900 || year > 2299 ||
      !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError('Nepali fiscal-year assignment requires a four-digit year and month 1–12.');
  }
  const startYear = month >= 4 ? year : year - 1;
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`;
}

function observationKey(observation) {
  return [
    observation.sourceId,
    observation.pageNumber,
    observation.reportingPeriod.start,
    observation.reportingPeriod.end,
    observation.reportingPeriod.calendarSystem,
    observation.reportingPeriodType,
    observation.geography.name,
    observation.geography.level,
    observation.measure,
    observation.category || ''
  ].join('|');
}

function validateSource(source, index) {
  const prefix = `sources[${index}]`;
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    throw new TypeError(`${prefix} must be an object.`);
  }
  for (const field of ['id', 'title', 'publisher']) {
    if (typeof source[field] !== 'string' || source[field].trim() === '') {
      throw new TypeError(`${prefix}.${field} must be a non-empty string.`);
    }
  }
  if (!Object.hasOwn(source, 'publicationDate') ||
      (source.publicationDate !== null && typeof source.publicationDate !== 'string')) {
    throw new TypeError(`${prefix}.publicationDate must be a date string or null when unavailable.`);
  }
  if (!['BS', 'AD'].includes(source.publicationDateCalendarSystem)) {
    throw new TypeError(`${prefix}.publicationDateCalendarSystem must be BS or AD.`);
  }
  if (!VERIFICATION_STATUSES.includes(source.verificationStatus)) {
    throw new TypeError(`${prefix}.verificationStatus is invalid.`);
  }
  if (source.documentPath !== undefined && typeof source.documentPath !== 'string') {
    throw new TypeError(`${prefix}.documentPath must be a string when provided.`);
  }
  if (source.documentPath && (!source.documentPath.startsWith('/research/sources/') ||
      source.documentPath.includes('..') || source.documentPath.includes('\\'))) {
    throw new TypeError(`${prefix}.documentPath must be under /research/sources/.`);
  }
  if (source.sourceUrl !== undefined) {
    let sourceUrl;
    try {
      sourceUrl = new URL(source.sourceUrl);
    } catch {
      throw new TypeError(`${prefix}.sourceUrl must be a valid HTTPS URL.`);
    }
    if (sourceUrl.protocol !== 'https:') throw new TypeError(`${prefix}.sourceUrl must be a valid HTTPS URL.`);
  }
  if (source.verificationStatus === 'verified') {
    if ((!source.documentPath && !source.sourceUrl) ||
        typeof source.verifiedBy !== 'string' || source.verifiedBy.trim() === '' ||
        typeof source.verifiedAt !== 'string' || !Number.isFinite(Date.parse(source.verifiedAt))) {
      throw new TypeError(`${prefix} needs a traceable source and verification details before it can be verified.`);
    }
  }
}

function validateObservation(observation, index, sourcesById) {
  const prefix = `observations[${index}]`;
  if (!observation || typeof observation !== 'object' || Array.isArray(observation)) {
    throw new TypeError(`${prefix} must be an object.`);
  }
  for (const field of ['id', 'sourceId', 'originalText', 'unit', 'extractionMethod', 'comparabilityGroup']) {
    if (typeof observation[field] !== 'string' || observation[field].trim() === '') {
      throw new TypeError(`${prefix}.${field} must be a non-empty string.`);
    }
  }
  if (!Object.hasOwn(observation, 'publicationDate') ||
      (observation.publicationDate !== null && typeof observation.publicationDate !== 'string')) {
    throw new TypeError(`${prefix}.publicationDate must be a date string or null when unavailable.`);
  }
  if (!['BS', 'AD'].includes(observation.publicationDateCalendarSystem)) {
    throw new TypeError(`${prefix}.publicationDateCalendarSystem must be BS or AD.`);
  }
  if (!Object.hasOwn(observation, 'fiscalYear') ||
      (observation.fiscalYear !== null && typeof observation.fiscalYear !== 'string')) {
    throw new TypeError(`${prefix}.fiscalYear must be a string or null when unavailable.`);
  }
  for (const field of ['calendarYear', 'nepaliYear']) {
    if (!Object.hasOwn(observation, field) ||
        (observation[field] !== null &&
         (!Number.isInteger(observation[field]) || observation[field] < 1900 || observation[field] > 2299))) {
      throw new TypeError(`${prefix}.${field} must be a supported year or null when unavailable.`);
    }
  }
  if (!Object.hasOwn(observation, 'month') ||
      (observation.month !== null && typeof observation.month !== 'string')) {
    throw new TypeError(`${prefix}.month must be source month text or null when unavailable.`);
  }
  const source = sourcesById.get(observation.sourceId);
  if (!source) throw new TypeError(`${prefix}.sourceId does not identify a source.`);
  if (!Number.isInteger(observation.pageNumber) || observation.pageNumber < 1) {
    throw new TypeError(`${prefix}.pageNumber must be a positive integer.`);
  }
  if (observation.printedPageNumber !== undefined &&
      (!Number.isInteger(observation.printedPageNumber) || observation.printedPageNumber < 1)) {
    throw new TypeError(`${prefix}.printedPageNumber must be a positive integer when provided.`);
  }
  if (!MEASURES.includes(observation.measure)) throw new TypeError(`${prefix}.measure is invalid.`);
  if (!VERIFICATION_STATUSES.includes(observation.verificationStatus)) {
    throw new TypeError(`${prefix}.verificationStatus is invalid.`);
  }
  if (observation.verificationStatus === 'verified' && source.verificationStatus !== 'verified') {
    throw new TypeError(`${prefix} cannot be verified while its source is unverified.`);
  }
  if (observation.verificationStatus === 'verified' &&
      (typeof observation.verifiedBy !== 'string' || observation.verifiedBy.trim() === '' ||
       typeof observation.verifiedAt !== 'string' || !Number.isFinite(Date.parse(observation.verifiedAt)))) {
    throw new TypeError(`${prefix} needs verification details before it can be verified.`);
  }
  if (!VALUE_STATUSES.includes(observation.valueStatus)) throw new TypeError(`${prefix}.valueStatus is invalid.`);
  if (!REPORTING_PERIOD_TYPES.includes(observation.reportingPeriodType)) {
    throw new TypeError(`${prefix}.reportingPeriodType is invalid.`);
  }
  if (!observation.reportingPeriod || typeof observation.reportingPeriod !== 'object' ||
      typeof observation.reportingPeriod.start !== 'string' ||
      typeof observation.reportingPeriod.end !== 'string' ||
      !['BS', 'AD'].includes(observation.reportingPeriod.calendarSystem)) {
    throw new TypeError(`${prefix}.reportingPeriod must include start, end, and a BS or AD calendar system.`);
  }
  if (!observation.geography || typeof observation.geography.name !== 'string' ||
      typeof observation.geography.level !== 'string') {
    throw new TypeError(`${prefix}.geography must include a name and level.`);
  }
  const hasValue = observation.valueStatus === 'observed';
  if (hasValue) {
    if (typeof observation.normalizedValue !== 'number' || !Number.isFinite(observation.normalizedValue) ||
        typeof observation.originalValue !== 'number' || !Number.isFinite(observation.originalValue)) {
      throw new TypeError(`${prefix}.originalValue and normalizedValue must be finite for observed values (including zero).`);
    }
    if (typeof observation.originalNumericText !== 'string' || observation.originalNumericText.trim() === '' ||
        parseNepaliNumber(observation.originalNumericText) !== observation.originalValue) {
      throw new TypeError(`${prefix}.originalNumericText must preserve the source number represented by originalValue.`);
    }
  } else if (observation.normalizedValue !== null || observation.originalValue !== null ||
      observation.originalNumericText !== null) {
    throw new TypeError(`${prefix}.originalValue, normalizedValue, and originalNumericText must be null for non-observed values.`);
  }
}

function validateHistoricalDataset(dataset) {
  if (!dataset || typeof dataset !== 'object' || Array.isArray(dataset) ||
      dataset.schemaVersion !== SCHEMA_VERSION ||
      !Array.isArray(dataset.sources) || !Array.isArray(dataset.observations)) {
    throw new TypeError(`Historical dataset must use schema version ${SCHEMA_VERSION} and include sources and observations.`);
  }

  const sourcesById = new Map();
  dataset.sources.forEach((source, index) => {
    validateSource(source, index);
    if (sourcesById.has(source.id)) throw new TypeError(`Duplicate historical source id: ${source.id}.`);
    sourcesById.set(source.id, source);
  });

  const observationIds = new Set();
  const keys = new Set();
  dataset.observations.forEach((observation, index) => {
    validateObservation(observation, index, sourcesById);
    if (observationIds.has(observation.id)) throw new TypeError(`Duplicate historical observation id: ${observation.id}.`);
    observationIds.add(observation.id);
    const key = observationKey(observation);
    if (keys.has(key)) throw new TypeError(`Duplicate historical observation key: ${key}.`);
    keys.add(key);
  });
  return dataset;
}

function isComparable(left, right) {
  const fields = [
    ['measure', 'measure'],
    ['unit', 'unit'],
    ['reportingPeriodType', 'reporting period type'],
    ['reportingPeriod.calendarSystem', 'reporting calendar system'],
    ['comparabilityGroup', 'comparability group'],
    ['geography.level', 'geographic level'],
    ['reportingDefinition', 'reporting definition'],
    ['classificationVersion', 'classification version']
  ];
  const valueAt = (record, field) => field.split('.').reduce((value, key) => value && value[key], record);
  const reasons = fields
    .filter(([field]) => {
      const a = valueAt(left, field);
      const b = valueAt(right, field);
      return !a || !b || a !== b;
    })
    .map(([, label]) => `${label} differs or is undocumented`);
  return { comparable: reasons.length === 0, reasons };
}

function loadHistoricalDataset(filePath = DATA_FILE) {
  const contents = fs.readFileSync(filePath, 'utf8');
  return validateHistoricalDataset(JSON.parse(contents));
}

function verifiedObservations(dataset, filters = {}) {
  return dataset.observations.filter(observation => {
    if (observation.verificationStatus !== 'verified' || observation.valueStatus !== 'observed') return false;
    if (observation.geography.level !== 'valley-wide' ||
        observation.geography.name !== 'Kathmandu Valley') return false;
    if (filters.measure && observation.measure !== filters.measure) return false;
    if (filters.category && observation.category !== filters.category) return false;
    if (filters.periodType && observation.reportingPeriodType !== filters.periodType) return false;
    return true;
  });
}

function observationPeriod(observation) {
  return observation.fiscalYear || (Number.isInteger(observation.calendarYear)
    ? String(observation.calendarYear)
    : null);
}

function buildComparisons(observations, primaryPeriod, comparisonPeriod, sources) {
  if (!primaryPeriod || !comparisonPeriod || primaryPeriod === comparisonPeriod) return [];
  const grouped = new Map();
  for (const observation of observations) {
    const period = observationPeriod(observation);
    if (period !== primaryPeriod && period !== comparisonPeriod) continue;
    const key = [
      observation.measure,
      observation.category || '',
      observation.month || '',
      observation.unit,
      observation.comparabilityGroup,
      observation.reportingPeriodType,
      observation.reportingDefinition || '',
      observation.classificationVersion || '',
      observation.geography.level
    ].join('|');
    if (!grouped.has(key)) grouped.set(key, { primary: [], comparison: [], observation });
    grouped.get(key)[period === primaryPeriod ? 'primary' : 'comparison'].push(observation);
  }

  const sourceNames = new Map(sources.map(source => [source.id, source.title]));
  const comparisons = [];
  for (const group of grouped.values()) {
    if (group.primary.length !== 1 || group.comparison.length !== 1) continue;
    const primary = group.primary[0];
    const comparison = group.comparison[0];
    if (!isComparable(primary, comparison).comparable) continue;
    const absoluteChange = primary.normalizedValue - comparison.normalizedValue;
    comparisons.push({
      category: primary.category || 'Uncategorized',
      month: primary.month || null,
      unit: primary.unit,
      primaryPeriod,
      comparisonPeriod,
      primaryValue: primary.normalizedValue,
      comparisonValue: comparison.normalizedValue,
      absoluteChange,
      percentageChange: comparison.normalizedValue === 0
        ? null
        : (absoluteChange / comparison.normalizedValue) * 100,
      percentageChangeStatus: comparison.normalizedValue === 0 ? 'zero-denominator' : 'available',
      primarySource: {
        title: sourceNames.get(primary.sourceId),
        pageNumber: primary.pageNumber
      },
      comparisonSource: {
        title: sourceNames.get(comparison.sourceId),
        pageNumber: comparison.pageNumber
      }
    });
  }
  return comparisons;
}

module.exports = {
  DATA_FILE,
  SCHEMA_VERSION,
  MEASURES,
  VERIFICATION_STATUSES,
  VALUE_STATUSES,
  REPORTING_PERIOD_TYPES,
  normalizeNepaliNumerals,
  parseNepaliNumber,
  fiscalYearForNepaliMonth,
  validateHistoricalDataset,
  isComparable,
  loadHistoricalDataset,
  verifiedObservations,
  observationPeriod,
  buildComparisons
};
