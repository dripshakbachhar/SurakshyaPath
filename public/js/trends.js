'use strict';

(() => {
  const t = window.SurakshyaResearch.t;
  const controls = {
    measure: document.getElementById('trend-measure'),
    primary: document.getElementById('trend-primary'),
    comparison: document.getElementById('trend-comparison')
  };
  const status = document.getElementById('trend-status');
  const results = document.getElementById('trend-results');
  let periods = [];

  function option(label, value) {
    const item = document.createElement('option');
    item.value = value;
    item.textContent = label;
    return item;
  }

  function setPeriods() {
    for (const select of [controls.primary, controls.comparison]) {
      const previous = select.value;
      select.replaceChildren(option(
        periods.length ? t('Select a period', 'अवधि छान्नुहोस्') : t('No verified periods', 'प्रमाणित अवधि छैन'),
        ''
      ));
      for (const period of periods) select.appendChild(option(period, period));
      if (periods.includes(previous)) select.value = previous;
      select.disabled = periods.length === 0;
    }
  }

  function renderComparisons(comparisons) {
    results.replaceChildren();
    if (!comparisons.length) {
      const empty = document.createElement('p');
      empty.className = 'research-status';
      empty.textContent = controls.primary.value && controls.comparison.value
        ? t('No compatible verified records are available for both selected periods.',
          'छानिएका दुवै अवधिका लागि तुलनीय प्रमाणित अभिलेख उपलब्ध छैनन्।')
        : t('A comparison requires two verified periods and compatible records. No sample values are substituted.',
          'तुलनाका लागि दुई प्रमाणित अवधि र तुलनीय अभिलेख आवश्यक छन्। नमुना मान राखिएको छैन।');
      results.appendChild(empty);
      return;
    }

    const table = document.createElement('table');
    const caption = document.createElement('caption');
    caption.textContent = t('Compatible verified records only; the comparison period is the percentage-change denominator.',
      'तुलनीय प्रमाणित अभिलेख मात्र; प्रतिशत परिवर्तनको हर तुलना अवधि हो।');
    const head = document.createElement('thead');
    const headerRow = document.createElement('tr');
    for (const label of [
      t('Category / month', 'वर्ग / महिना'),
      t('Primary', 'मुख्य'),
      t('Comparison', 'तुलना'),
      t('Absolute change', 'निरपेक्ष परिवर्तन'),
      t('Percentage change', 'प्रतिशत परिवर्तन'),
      t('Sources', 'स्रोत')
    ]) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = label;
      headerRow.appendChild(cell);
    }
    head.appendChild(headerRow);
    const body = document.createElement('tbody');
    for (const item of comparisons) {
      const row = document.createElement('tr');
      const percent = item.percentageChangeStatus === 'zero-denominator'
        ? t('Undefined: comparison value is zero', 'परिभाषित छैन: तुलना मान शून्य छ')
        : `${item.percentageChange.toFixed(1)}%`;
      const values = [
        `${item.category}${item.month ? ` · ${item.month}` : ''}`,
        `${item.primaryValue} ${item.unit}`,
        `${item.comparisonValue} ${item.unit}`,
        `${item.absoluteChange} ${item.unit}`,
        percent,
        `${item.primarySource.title}, p. ${item.primarySource.pageNumber}; ${item.comparisonSource.title}, p. ${item.comparisonSource.pageNumber}`
      ];
      for (const value of values) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.appendChild(cell);
      }
      body.appendChild(row);
    }
    table.append(caption, head, body);
    results.appendChild(table);
  }

  async function loadTrends() {
    const query = new URLSearchParams();
    if (controls.measure.value) query.set('measure', controls.measure.value);
    if (controls.primary.value) query.set('year', controls.primary.value);
    if (controls.comparison.value) query.set('compareYear', controls.comparison.value);
    status.textContent = t('Checking verified records…', 'प्रमाणित अभिलेख जाँच हुँदैछ…');
    try {
      const response = await fetch(`/api/research/history?${query}`, {
        headers: { Accept: 'application/json' }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Historical analysis request failed (${response.status}).`);
      periods = data.availableFilters.periods;
      setPeriods();
      status.textContent = data.observationCount
        ? t(`${data.observationCount} verified observation(s) match the current measure.`,
          `हालको मापनसँग ${data.observationCount} प्रमाणित अवलोकन मिल्छन्।`)
        : t('No verified trend data is available. The archive inventory does not substitute for extracted and reviewed observations.',
          'प्रमाणित प्रवृत्ति तथ्याङ्क उपलब्ध छैन। अभिलेख सूचीले उतारिएका र पुनरावलोकन गरिएका अवलोकनको स्थान लिँदैन।');
      renderComparisons(data.comparisons);
    } catch (error) {
      status.textContent = t(`Historical comparisons could not be loaded: ${error.message}`,
        `ऐतिहासिक तुलना लोड हुन सकेन: ${error.message}`);
      renderComparisons([]);
    }
  }

  for (const select of Object.values(controls)) select.addEventListener('change', loadTrends);
  loadTrends();
})();
