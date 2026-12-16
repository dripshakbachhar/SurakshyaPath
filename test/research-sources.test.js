'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const ResearchSources = require('../data/research-sources');

test('CID source inventory validates its fiscal years and official source links', () => {
  const inventory = ResearchSources.loadSourceInventory();
  assert.equal(inventory.selectedFiscalYear, '2083/84');
  assert.equal(inventory.publications.length, 4);
  assert.deepEqual(
    inventory.publications.map(publication => publication.monthEnglish),
    ['Shrawan', 'Bhadra', 'Ashoj', 'Kartik']
  );
  assert.ok(inventory.publications.every(publication =>
    publication.archiveStatus === 'listed' &&
    publication.sourceUrl.startsWith('https://cid.nepalpolice.gov.np/')
  ));
  assert.equal(inventory.publications[0].extractionStatus, 'needs-human-review');
  assert.equal(inventory.publications[1].extractionStatus, 'not-transcribed');
});

test('source inventory rejects fabricated fiscal periods and off-domain source links', () => {
  const inventory = structuredClone(ResearchSources.loadSourceInventory());
  inventory.publications[0].fiscalYear = '2082/83';
  assert.throws(() => ResearchSources.validateSourceInventory(inventory), /does not match/);

  const changedHost = structuredClone(ResearchSources.loadSourceInventory());
  changedHost.publications[0].sourceUrl = 'https://example.test/bulletin.pdf';
  assert.throws(() => ResearchSources.validateSourceInventory(changedHost), /official CID HTTPS host/);
});
