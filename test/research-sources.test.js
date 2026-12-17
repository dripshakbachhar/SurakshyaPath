'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const ResearchSources = require('../data/research-sources');

test('CID source inventory validates its fiscal years and official source links', () => {
  const inventory = ResearchSources.loadSourceInventory();
  assert.equal(inventory.selectedFiscalYear, '2083/84');
  assert.deepEqual(inventory.archivePagesReviewed, [1, 2, 3, 4, 5, 6]);
  assert.equal(inventory.publications.length, 7);
  assert.deepEqual(
    inventory.publications.slice(0, 3).map(publication => publication.monthEnglish),
    ['Baisakh', 'Jestha', 'Asar']
  );
  assert.ok(inventory.publications.every(publication =>
    publication.archiveStatus === 'listed' &&
    publication.sourceUrl.startsWith('https://cid.nepalpolice.gov.np/')
  ));
  const currentFiscalYear = inventory.publications.filter(publication => publication.fiscalYear === '2083/84');
  assert.deepEqual(
    currentFiscalYear.map(publication => publication.monthEnglish),
    ['Shrawan', 'Bhadra', 'Ashoj', 'Kartik']
  );
  assert.ok(inventory.publications.slice(0, 3).every(publication => publication.fiscalYear === '2082/83'));
  assert.equal(currentFiscalYear[0].extractionStatus, 'needs-human-review');
  assert.equal(currentFiscalYear[1].extractionStatus, 'not-transcribed');
});

test('source inventory rejects fabricated fiscal periods and off-domain source links', () => {
  const inventory = structuredClone(ResearchSources.loadSourceInventory());
  inventory.publications[0].fiscalYear = '2083/84';
  assert.throws(() => ResearchSources.validateSourceInventory(inventory), /does not match/);

  const changedHost = structuredClone(ResearchSources.loadSourceInventory());
  changedHost.publications[0].sourceUrl = 'https://example.test/bulletin.pdf';
  assert.throws(() => ResearchSources.validateSourceInventory(changedHost), /official CID HTTPS host/);

  const unknownSelectedYear = structuredClone(ResearchSources.loadSourceInventory());
  unknownSelectedYear.selectedFiscalYear = '2084/85';
  assert.throws(() => ResearchSources.validateSourceInventory(unknownSelectedYear), /must identify a listed fiscal year/);
});
