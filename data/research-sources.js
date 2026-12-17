'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { fiscalYearForNepaliMonth } = require('./historical-data');

const DATA_FILE = path.join(__dirname, 'research-sources.json');
const EXTRACTION_STATUSES = Object.freeze(['not-transcribed', 'needs-human-review']);
const OFFICIAL_ARCHIVE_HOST = 'cid.nepalpolice.gov.np';

function isHttpsUrl(value, expectedHost) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      url.hostname === expectedHost &&
      !url.username &&
      !url.password;
  } catch {
    return false;
  }
}

function validateSourceInventory(inventory) {
  if (!inventory || typeof inventory !== 'object' || Array.isArray(inventory) ||
      inventory.schemaVersion !== 1 || !Array.isArray(inventory.publications)) {
    throw new TypeError('Research source inventory must use schema version 1 and include publications.');
  }
  if (!isHttpsUrl(inventory.archiveUrl, OFFICIAL_ARCHIVE_HOST)) {
    throw new TypeError('Research source archive URL must use the official CID HTTPS host.');
  }
  if (typeof inventory.archiveCheckedAt !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(inventory.archiveCheckedAt)) {
    throw new TypeError('Research source inventory archiveCheckedAt must be a YYYY-MM-DD date.');
  }
  for (const field of ['publisher', 'selectedFiscalYear', 'coverageNote', 'coverageNoteNepali']) {
    if (typeof inventory[field] !== 'string' || inventory[field].trim() === '') {
      throw new TypeError(`Research source inventory ${field} must be a non-empty string.`);
    }
  }
  if (!Array.isArray(inventory.archivePagesReviewed) ||
      inventory.archivePagesReviewed.length === 0 ||
      inventory.archivePagesReviewed.some(page => !Number.isInteger(page) || page < 1) ||
      new Set(inventory.archivePagesReviewed).size !== inventory.archivePagesReviewed.length) {
    throw new TypeError('Research source inventory archivePagesReviewed must contain unique positive page numbers.');
  }
  const sourceIds = new Set();
  const periodKeys = new Set();
  const fiscalYears = new Set();
  inventory.publications.forEach((publication, index) => {
    const prefix = `publications[${index}]`;
    if (!publication || typeof publication !== 'object' || Array.isArray(publication)) {
      throw new TypeError(`${prefix} must be an object.`);
    }
    for (const field of ['id', 'title', 'titleEnglish', 'fiscalYear', 'monthEnglish', 'monthNepali']) {
      if (typeof publication[field] !== 'string' || publication[field].trim() === '') {
        throw new TypeError(`${prefix}.${field} must be a non-empty string.`);
      }
    }
    if (sourceIds.has(publication.id)) throw new TypeError(`Duplicate research publication id: ${publication.id}.`);
    sourceIds.add(publication.id);
    if (!Number.isInteger(publication.nepaliYear) || publication.nepaliYear < 1900 || publication.nepaliYear > 2299 ||
        !Number.isInteger(publication.monthNumber) || publication.monthNumber < 1 || publication.monthNumber > 12 ||
        !Number.isInteger(publication.issueNumber) || publication.issueNumber < 1) {
      throw new TypeError(`${prefix} must include a supported Nepali year, month, and issue number.`);
    }
    if (fiscalYearForNepaliMonth(publication.nepaliYear, publication.monthNumber) !== publication.fiscalYear) {
      throw new TypeError(`${prefix}.fiscalYear does not match its Nepali year and month.`);
    }
    fiscalYears.add(publication.fiscalYear);
    if (publication.publicationDateCalendarSystem !== 'BS' ||
        typeof publication.publicationDate !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(publication.publicationDate)) {
      throw new TypeError(`${prefix} must preserve its publication date as a Bikram Sambat date.`);
    }
    if (publication.archiveStatus !== 'listed') {
      throw new TypeError(`${prefix}.archiveStatus must be listed.`);
    }
    if (!EXTRACTION_STATUSES.includes(publication.extractionStatus)) {
      throw new TypeError(`${prefix}.extractionStatus is invalid.`);
    }
    if (!isHttpsUrl(publication.sourceUrl, OFFICIAL_ARCHIVE_HOST)) {
      throw new TypeError(`${prefix}.sourceUrl must use the official CID HTTPS host.`);
    }
    const periodKey = `${publication.fiscalYear}|${publication.monthNumber}`;
    if (periodKeys.has(periodKey)) throw new TypeError(`Duplicate research publication period: ${periodKey}.`);
    periodKeys.add(periodKey);
  });
  if (!fiscalYears.has(inventory.selectedFiscalYear)) {
    throw new TypeError('Research source inventory selectedFiscalYear must identify a listed fiscal year.');
  }
  return inventory;
}

function loadSourceInventory(filePath = DATA_FILE) {
  return validateSourceInventory(JSON.parse(fs.readFileSync(filePath, 'utf8')));
}

module.exports = {
  DATA_FILE,
  EXTRACTION_STATUSES,
  validateSourceInventory,
  loadSourceInventory
};
