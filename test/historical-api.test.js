'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('../server');

test('historical API returns an honest empty state and rejects invalid filters', async t => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  t.after(() => new Promise(resolve => {
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    server.close(resolve);
  }));
  const base = `http://127.0.0.1:${server.address().port}/api/research/history`;

  const response = await fetch(base);
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(result.status, 'no-verified-observations');
  assert.equal(result.geography.name, 'Kathmandu Valley');
  assert.equal(result.sourceCount, 0);
  assert.equal(result.observationCount, 0);
  assert.deepEqual(result.observations, []);
  assert.deepEqual(result.sources, []);
  assert.match(result.researchQuestion, /recorded public-safety patterns/);
  assert.ok(result.warnings.some(warning => /No verified historical observations/.test(warning)));
  assert.deepEqual(result.availableFilters.periods, []);
  assert.deepEqual(result.availableFilters.categories, []);

  const sourceInventoryResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/research/sources`);
  const sourceInventory = await sourceInventoryResponse.json();
  assert.equal(sourceInventoryResponse.status, 200);
  assert.equal(sourceInventoryResponse.headers.get('cache-control'), 'no-store');
  assert.equal(sourceInventory.publications.length, 7);
  const shrawan = sourceInventory.publications.find(publication => publication.monthEnglish === 'Shrawan');
  assert.equal(shrawan.fiscalYear, '2083/84');
  assert.equal(shrawan.extractionStatus, 'needs-human-review');
  assert.equal(Object.hasOwn(shrawan, 'originalValue'), false);

  const sourceInventoryQuery = await fetch(`http://127.0.0.1:${server.address().port}/api/research/sources?measure=registered_cases`);
  assert.equal(sourceInventoryQuery.status, 400);

  const invalidMeasure = await fetch(`${base}?measure=synthetic_incidents`);
  assert.equal(invalidMeasure.status, 400);
  assert.match((await invalidMeasure.json()).error, /Unsupported historical research measure/);

  const invalidYear = await fetch(`${base}?year=2082x`);
  assert.equal(invalidYear.status, 400);

  const unsupportedFilter = await fetch(`${base}?district=Kathmandu`);
  assert.equal(unsupportedFilter.status, 400);

  const attemptedWrite = await fetch(base, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ observations: [] })
  });
  assert.equal(attemptedWrite.status, 404);

  const workspacePage = await fetch(`http://127.0.0.1:${server.address().port}/research/history`);
  assert.equal(workspacePage.status, 200);
  assert.match(await workspacePage.text(), /Patterns need context/);

  const researchRoutes = [
    ['/discover', 'Start with the record'],
    ['/research/current-year', 'Fiscal year 2083/84'],
    ['/research/trends', 'Compare only what matches'],
    ['/research/geography', 'Valley-wide, not invented detail'],
    ['/methods', 'Make every comparison inspectable'],
    ['/sources', 'Follow the source']
  ];
  for (const [route, heading] of researchRoutes) {
    const page = await fetch(`http://127.0.0.1:${server.address().port}${route}`);
    assert.equal(page.status, 200, `${route} should be available`);
    assert.ok((await page.text()).includes(heading), `${route} should render its page heading`);
  }
});
