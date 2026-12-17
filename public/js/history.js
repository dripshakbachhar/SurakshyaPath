'use strict';

(() => {
  const t = window.SurakshyaResearch.t;
  const filtersForm = document.getElementById('history-filters');
  const controls = {
    primary: document.getElementById('primary-period'),
    compare: document.getElementById('compare-period'),
    measure: document.getElementById('measure'),
    category: document.getElementById('category'),
    periodType: document.getElementById('period-type')
  };
  const status = document.getElementById('history-status');
  const warning = document.getElementById('quality-warning');
  const chart = document.getElementById('comparison-chart');
  const tableBody = document.getElementById('observations-table');
  const comparisonResults = document.getElementById('comparison-results');
  const coverageSummary = document.getElementById('coverage-summary');
  const contextSummary = document.getElementById('context-summary');
  const sourceList = document.getElementById('source-list');
  let activeRequest;

  function option(label, value) {
    const item = document.createElement('option');
    item.value = value;
    item.textContent = label;
    return item;
  }

  function setOptions(select, placeholder, values, selectedValue) {
    select.replaceChildren(option(placeholder, ''));
    for (const value of values) {
      select.appendChild(option(value, value));
    }
    if (selectedValue && values.includes(selectedValue)) select.value = selectedValue;
    select.disabled = values.length === 0;
  }

  function queryUrl() {
    const params = new URLSearchParams();
    if (controls.primary.value) params.set('year', controls.primary.value);
    if (controls.compare.value) params.set('compareYear', controls.compare.value);
    if (controls.measure.value) params.set('measure', controls.measure.value);
    if (controls.category.value) params.set('category', controls.category.value);
    if (controls.periodType.value) params.set('periodType', controls.periodType.value);
    const query = params.toString();
    return `/api/research/history${query ? `?${query}` : ''}`;
  }

  function appendEmpty(node, title, detail) {
    const empty = document.createElement('div');
    empty.className = 'chart-empty';
    const heading = document.createElement('strong');
    heading.textContent = title;
    const explanation = document.createElement('span');
    explanation.textContent = detail;
    empty.append(heading, explanation);
    node.replaceChildren(empty);
  }

  function sourceLabel(source, pageNumber) {
    return `${source ? source.title : t('Source unavailable', 'स्रोत उपलब्ध छैन')}, p. ${pageNumber}`;
  }

  function renderChart(comparisons) {
    if (!comparisons.length) {
      appendEmpty(
        chart,
        t('No comparable verified records', 'तुलनीय प्रमाणित अभिलेख छैनन्'),
        t('The source archive has no compatible observation pairs for these selections. No synthetic values are substituted.',
          'यी छनोटका लागि स्रोत अभिलेखमा तुलनीय अवलोकन जोडी छैनन्। कृत्रिम मान राखिएको छैन।')
      );
      return;
    }

    const width = 720;
    const rowHeight = 82;
    const height = comparisons.length * rowHeight + 20;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'comparison-chart');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Verified ${controls.measure.options[controls.measure.selectedIndex].textContent} comparison between selected historical periods. The data table below is the accessible alternative.`);

    comparisons.forEach((item, index) => {
      const top = index * rowHeight + 8;
      const label = document.createElementNS(svg.namespaceURI, 'text');
      label.setAttribute('x', '0');
      label.setAttribute('y', String(top + 13));
      label.textContent = `${item.category}${item.month ? ` · ${item.month}` : ''} (${item.unit})`;
      svg.appendChild(label);

      const maximum = Math.max(0, item.primaryValue, item.comparisonValue);
      const minimum = Math.min(0, item.primaryValue, item.comparisonValue);
      const span = maximum - minimum || 1;
      const chartX = 175;
      const chartWidth = 350;
      const zeroX = chartX + ((0 - minimum) / span) * chartWidth;
      const axis = document.createElementNS(svg.namespaceURI, 'line');
      axis.setAttribute('x1', String(zeroX));
      axis.setAttribute('x2', String(zeroX));
      axis.setAttribute('y1', String(top + 20));
      axis.setAttribute('y2', String(top + 75));
      axis.setAttribute('class', 'axis');
      svg.appendChild(axis);

      [
        { label: item.primaryPeriod, value: item.primaryValue, className: 'bar-primary', y: top + 28 },
        { label: item.comparisonPeriod, value: item.comparisonValue, className: 'bar-comparison', y: top + 53 }
      ].forEach(series => {
        const periodLabel = document.createElementNS(svg.namespaceURI, 'text');
        periodLabel.setAttribute('x', '0');
        periodLabel.setAttribute('y', String(series.y + 12));
        periodLabel.textContent = series.label;
        svg.appendChild(periodLabel);
        const rect = document.createElementNS(svg.namespaceURI, 'rect');
        const valueX = chartX + ((series.value - minimum) / span) * chartWidth;
        rect.setAttribute('x', String(Math.min(zeroX, valueX)));
        rect.setAttribute('y', String(series.y));
        rect.setAttribute('width', String(Math.max(1, Math.abs(valueX - zeroX))));
        rect.setAttribute('height', '16');
        rect.setAttribute('class', series.className);
        svg.appendChild(rect);
        const valueLabel = document.createElementNS(svg.namespaceURI, 'text');
        valueLabel.setAttribute('x', String(chartX + chartWidth + 12));
        valueLabel.setAttribute('y', String(series.y + 12));
        valueLabel.textContent = `${series.value} ${item.unit}`;
        svg.appendChild(valueLabel);
      });
    });

    const legend = document.createElement('div');
    legend.className = 'chart-legend';
    const primaryLegend = document.createElement('span');
    primaryLegend.textContent = controls.primary.value || 'Primary period';
    const compareLegend = document.createElement('span');
    compareLegend.textContent = controls.compare.value || 'Comparison period';
    legend.append(primaryLegend, compareLegend);
    chart.replaceChildren(svg, legend);
  }

  function renderTable(observations, sources) {
    const sourceById = new Map(sources.map(source => [source.id, source]));
    tableBody.replaceChildren();
    if (!observations.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 5;
      cell.className = 'table-empty';
      cell.textContent = t('No verified observations match these selections.', 'यी छनोटसँग मिल्ने प्रमाणित अवलोकन छैनन्।');
      row.appendChild(cell);
      tableBody.appendChild(row);
      return;
    }
    for (const observation of observations) {
      const row = document.createElement('tr');
      const period = observation.fiscalYear || observation.calendarYear || observation.reportingPeriod.start;
      const cells = [
        period,
        observation.category || t('Uncategorized', 'वर्गीकृत छैन'),
        `${observation.normalizedValue} ${observation.unit}`,
        sourceLabel(sourceById.get(observation.sourceId), observation.pageNumber),
        observation.originalText
      ];
      for (const value of cells) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.appendChild(cell);
      }
      tableBody.appendChild(row);
    }
  }

  function renderComparisons(comparisons) {
    comparisonResults.replaceChildren();
    if (!comparisons.length) {
      const empty = document.createElement('p');
      empty.className = 'empty-note';
      empty.textContent = controls.primary.value && controls.compare.value
        ? t('No compatible verified records are available for both selected periods.',
          'छानिएका दुवै अवधिका लागि तुलनीय प्रमाणित अभिलेख उपलब्ध छैनन्।')
        : t('A comparison requires two verified periods and compatible records.',
          'तुलनाका लागि दुई प्रमाणित अवधि र तुलनीय अभिलेख आवश्यक छन्।');
      comparisonResults.appendChild(empty);
      return;
    }
    for (const item of comparisons) {
      const entry = document.createElement('div');
      entry.className = 'comparison-result';
      const heading = document.createElement('strong');
      heading.textContent = `${item.category}${item.month ? ` · ${item.month}` : ''}`;
      const difference = document.createElement('span');
      difference.textContent = t(`Absolute change: ${item.absoluteChange} ${item.unit}`,
        `निरपेक्ष परिवर्तन: ${item.absoluteChange} ${item.unit}`);
      const percent = document.createElement('span');
      percent.textContent = item.percentageChangeStatus === 'zero-denominator'
        ? t('Percentage change: undefined because the comparison value is zero.',
          'प्रतिशत परिवर्तन: तुलना मान शून्य भएकाले परिभाषित छैन।')
        : t(`Percentage change: ${item.percentageChange.toFixed(1)}%`,
          `प्रतिशत परिवर्तन: ${item.percentageChange.toFixed(1)}%`);
      const citation = document.createElement('span');
      citation.textContent = `${sourceLabel(item.primarySource, item.primarySource.pageNumber)}; ${sourceLabel(item.comparisonSource, item.comparisonSource.pageNumber)}.`;
      entry.append(heading, difference, percent, citation);
      comparisonResults.appendChild(entry);
    }
  }

  function renderSources(sources) {
    sourceList.replaceChildren();
    if (!sources.length) {
      const empty = document.createElement('p');
      empty.className = 'empty-note';
      empty.textContent = t('No source documents are currently registered as verified historical evidence.',
        'हाल कुनै स्रोत कागजात प्रमाणित ऐतिहासिक प्रमाणका रूपमा दर्ता छैन।');
      const link = document.createElement('a');
      link.href = '/sources';
      link.textContent = t('Inspect archive-listed sources and review status.', 'अभिलेखमा सूचीबद्ध स्रोत र पुनरावलोकन अवस्था हेर्नुहोस्।');
      sourceList.append(empty, link);
      return;
    }
    for (const source of sources) {
      const item = document.createElement('div');
      item.className = 'source-item';
      const title = document.createElement('strong');
      title.textContent = source.title;
      const detail = document.createElement('span');
      detail.textContent = `${source.publisher}${source.publicationDate ? ` · ${source.publicationDate}` : ''}`;
      item.append(title, detail);
      if (source.sourceUrl || source.documentPath) {
        const link = document.createElement('a');
        link.href = source.sourceUrl || source.documentPath;
        link.textContent = 'Open source document';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        item.appendChild(link);
      }
      sourceList.appendChild(item);
    }
  }

  function updateOptions(data) {
    const priorPeriod = controls.primary.value;
    const priorCompare = controls.compare.value;
    const priorCategory = controls.category.value;
    setOptions(controls.primary, data.availableFilters.periods.length ? 'Select a period' : 'No verified periods available', data.availableFilters.periods, priorPeriod);
    setOptions(controls.compare, data.availableFilters.periods.length ? 'Select a comparison' : 'No verified periods available', data.availableFilters.periods, priorCompare);
    setOptions(controls.category, data.availableFilters.categories.length ? 'All documented categories' : 'No verified categories available', data.availableFilters.categories, priorCategory);
  }

  async function loadHistory() {
    if (activeRequest) activeRequest.abort();
    activeRequest = new AbortController();
    status.textContent = t('Loading verified historical evidence…', 'प्रमाणित ऐतिहासिक प्रमाण लोड हुँदैछ…');
    try {
      const [response, inventoryResponse] = await Promise.all([
        fetch(queryUrl(), {
          headers: { Accept: 'application/json' },
          signal: activeRequest.signal
        }),
        fetch('/api/research/sources', {
          headers: { Accept: 'application/json' },
          signal: activeRequest.signal
        })
      ]);
      const [data, inventory] = await Promise.all([response.json(), inventoryResponse.json()]);
      if (!response.ok) throw new Error(data.error || `Historical data request failed (${response.status}).`);
      if (!inventoryResponse.ok) throw new Error(inventory.error || `Source inventory request failed (${inventoryResponse.status}).`);
      updateOptions(data);
      renderTable(data.observations, data.sources);
      renderChart(data.comparisons);
      renderComparisons(data.comparisons);
      renderSources(data.sources);
      const noEvidence = data.observationCount === 0;
      status.textContent = noEvidence
        ? t('No verified historical observations match these selections.',
          'यी छनोटसँग मिल्ने प्रमाणित ऐतिहासिक अवलोकन छैनन्।')
        : t(`${data.observationCount} verified observation${data.observationCount === 1 ? '' : 's'} available for these selections.`,
          `यी छनोटका लागि ${data.observationCount} प्रमाणित अवलोकन उपलब्ध छन्।`);
      warning.hidden = !noEvidence;
      warning.textContent = noEvidence
        ? t('No verified historical observations are available. No research values or comparisons are being shown. The checked-in synthetic benchmark is separate.',
          'प्रमाणित ऐतिहासिक अवलोकन उपलब्ध छैनन्। कुनै अनुसन्धान मान वा तुलना देखाइएको छैन। कृत्रिम बेन्चमार्क अलग राखिएको छ।')
        : t('Recorded counts are administrative measures. They do not measure all underlying crime occurrence.',
          'अभिलेखित संख्या प्रशासनिक मापन हुन्। तिनले अन्तर्निहित सबै अपराध घटना मापन गर्दैनन्।');
      coverageSummary.textContent = data.sourceCount
        ? t(`${data.sourceCount} verified source document${data.sourceCount === 1 ? '' : 's'} contribute to the selected evidence. Period coverage is limited to the verified records listed below.`,
          `चयनित प्रमाणमा ${data.sourceCount} प्रमाणित स्रोत कागजात छन्। अवधि पहुँच तलका प्रमाणित अभिलेखमा सीमित छ।`)
        : (() => {
          const currentYearPublications = inventory.publications.filter(publication =>
            publication.fiscalYear === inventory.selectedFiscalYear
          );
          const reviewCount = currentYearPublications.filter(publication =>
            publication.extractionStatus === 'needs-human-review'
          ).length;
          const untranscribedCount = currentYearPublications.filter(publication =>
            publication.extractionStatus === 'not-transcribed'
          ).length;
          return t(
            `${currentYearPublications.length} official CID bulletin links are listed for FY ${inventory.selectedFiscalYear}; ${reviewCount} extraction candidate(s) await independent review and ${untranscribedCount} issue(s) have not been transcribed. This is not complete year coverage.`,
            `आ.व. ${inventory.selectedFiscalYear} का ${currentYearPublications.length} आधिकारिक CID बुलेटिन लिङ्क सूचीबद्ध छन्; ${reviewCount} उतार स्वतन्त्र पुनरावलोकन पर्खिरहेका छन् र ${untranscribedCount} अंक उतारिएका छैनन्। यो पूरा वर्षको पहुँच होइन।`
          );
        })();
      contextSummary.textContent = data.sourceCount
        ? t('Context must be read from documented sources attached to the selected record. No causal explanation is calculated from descriptive counts.',
          'सन्दर्भ चयनित अभिलेखसँग जोडिएका दस्तावेजित स्रोतबाट पढ्नुपर्छ। वर्णनात्मक संख्याबाट कारणात्मक व्याख्या गणना गरिँदैन।')
        : t('No contextual source has been verified for this period. Possible explanations are not presented as findings.',
          'यस अवधिका लागि कुनै सन्दर्भ स्रोत प्रमाणित छैन। सम्भावित व्याख्यालाई निष्कर्षका रूपमा प्रस्तुत गरिएको छैन।');
    } catch (error) {
      if (error.name === 'AbortError') return;
      status.textContent = t(`Historical evidence could not be loaded: ${error.message}`,
        `ऐतिहासिक प्रमाण लोड हुन सकेन: ${error.message}`);
      warning.hidden = false;
      warning.textContent = t('The workspace could not retrieve its read-only evidence response. No chart or comparison is being presented.',
        'कार्यस्थलले पढ्न-मात्र प्रमाण प्रतिक्रिया प्राप्त गर्न सकेन। कुनै चार्ट वा तुलना देखाइएको छैन।');
      appendEmpty(chart, t('Evidence unavailable', 'प्रमाण उपलब्ध छैन'),
        t('Check the connection and reload to request the historical API again.',
          'जडान जाँचेर पुनः लोड गरी ऐतिहासिक API अनुरोध गर्नुहोस्।'));
      renderTable([], []);
      renderComparisons([]);
    }
  }

  filtersForm.addEventListener('change', loadHistory);
  loadHistory();
})();
