'use strict';

(() => {
  const t = window.SurakshyaResearch.t;
  const list = document.getElementById('source-inventory');
  if (!list) return;
  const status = document.getElementById('source-load-status');
  const monthFilter = document.getElementById('source-month-filter');
  const fiscalYearFilter = document.getElementById('source-fiscal-year-filter');
  const main = document.querySelector('main[data-default-fiscal-year]');
  const evidenceStatus = document.getElementById('current-evidence-status');
  const coverageNote = document.getElementById('source-coverage-note');
  const defaultFiscalYear = main ? main.dataset.defaultFiscalYear : '';
  let publications = [];

  function option(label, value) {
    const item = document.createElement('option');
    item.value = value;
    item.textContent = label;
    return item;
  }

  function extractionLabel(publication) {
    if (publication.extractionStatus === 'needs-human-review') {
      return t('Extraction candidate needs a second-person review; it is not shown as a result.',
        'निकालिएको अभिलेखलाई दोस्रो व्यक्तिको पुनरावलोकन आवश्यक छ; यसलाई नतिजाका रूपमा देखाइएको छैन।');
    }
    return t('Not transcribed; no values are available from this issue in the workspace.',
      'अङ्क उतारिएको छैन; यस अंकका कुनै मान कार्यक्षेत्रमा उपलब्ध छैनन्।');
  }

  function renderStatus(inventory) {
    if (!status) return;
    const selectedFiscalYear = fiscalYearFilter ? fiscalYearFilter.value : defaultFiscalYear;
    const coveredPublications = publications.filter(publication =>
      !selectedFiscalYear || publication.fiscalYear === selectedFiscalYear
    );
    const fiscalYearCount = new Set(publications.map(publication => publication.fiscalYear)).size;
    const fiscalYearText = selectedFiscalYear || inventory.selectedFiscalYear;
    status.textContent = t(
      selectedFiscalYear
        ? `${coveredPublications.length} official bulletin links are listed for FY ${fiscalYearText}; archive checked ${inventory.archiveCheckedAt}. Listing status does not verify figures or prove full-year coverage.`
        : `${publications.length} official bulletin links are inventoried across ${fiscalYearCount} fiscal years; archive checked ${inventory.archiveCheckedAt}. Listing status does not verify figures or prove full-year coverage.`,
      selectedFiscalYear
        ? `आ.व. ${fiscalYearText} का ${coveredPublications.length} आधिकारिक बुलेटिन लिङ्क सूचीबद्ध छन्; अभिलेख ${inventory.archiveCheckedAt} मा जाँचियो। सूचीमा हुनुका आधारमा अङ्क प्रमाणित वा पूरा वर्षको पहुँच पुष्टि हुँदैन।`
        : `${publications.length} आधिकारिक बुलेटिन लिङ्क ${fiscalYearCount} आर्थिक वर्षका लागि सूचीकृत छन्; अभिलेख ${inventory.archiveCheckedAt} मा जाँचियो। सूचीमा हुनुका आधारमा अङ्क प्रमाणित वा पूरा वर्षको पहुँच पुष्टि हुँदैन।`
    );
  }

  function renderPublications() {
    list.replaceChildren();
    const selectedFiscalYear = fiscalYearFilter ? fiscalYearFilter.value : defaultFiscalYear;
    const selectedMonth = monthFilter ? monthFilter.value : '';
    const visible = publications.filter(publication =>
      (!selectedFiscalYear || publication.fiscalYear === selectedFiscalYear) &&
      (!selectedMonth || `${publication.fiscalYear}|${publication.monthNumber}` === selectedMonth)
    );
    if (!visible.length) {
      const empty = document.createElement('p');
      empty.className = 'research-status';
      empty.textContent = t('No archive-listed issues match this selection. This is not evidence of a zero count.',
        'यस छनोटसँग मिल्ने अभिलेख-सूचीकृत अंक छैनन्। यसलाई शून्य संख्या भएको प्रमाण मानिँदैन।');
      list.appendChild(empty);
      return;
    }
    for (const publication of visible) {
      const card = document.createElement('article');
      card.className = 'source-card';
      const heading = document.createElement('h3');
      heading.className = 'source-nepali';
      heading.textContent = window.SurakshyaResearch.language === 'ne'
        ? publication.title
        : publication.titleEnglish;
      const month = document.createElement('p');
      month.textContent = window.SurakshyaResearch.language === 'ne'
        ? `${publication.monthNepali} ${publication.nepaliYear} · आ.व. ${publication.fiscalYear}`
        : `${publication.monthEnglish} ${publication.nepaliYear} · FY ${publication.fiscalYear}`;
      const date = document.createElement('p');
      date.textContent = t(`Archive publication date: ${publication.publicationDate} BS`,
        `अभिलेखमा प्रकाशित मिति: ${publication.publicationDate} बि.सं.`);
      const review = document.createElement('p');
      review.className = 'source-status';
      review.textContent = extractionLabel(publication);
      const link = document.createElement('a');
      link.href = publication.sourceUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = t('Open original CID bulletin PDF', 'मूल CID बुलेटिन PDF खोल्नुहोस्');
      card.append(heading, month, date, review, link);
      list.appendChild(card);
    }
  }

  async function loadInventory() {
    if (status) status.textContent = t('Loading the official archive listing…', 'आधिकारिक अभिलेख सूची लोड हुँदैछ…');
    try {
      const response = await fetch('/api/research/sources', { headers: { Accept: 'application/json' } });
      const inventory = await response.json();
      if (!response.ok) throw new Error(inventory.error || `Source inventory request failed (${response.status}).`);
      publications = inventory.publications;
      if (coverageNote) {
        coverageNote.textContent = window.SurakshyaResearch.language === 'ne'
          ? inventory.coverageNoteNepali
          : inventory.coverageNote;
      }
      if (fiscalYearFilter) {
        fiscalYearFilter.replaceChildren(option(t('All listed fiscal years', 'सूचीकृत सबै आर्थिक वर्ष'), ''));
        const fiscalYears = Array.from(new Set(publications.map(publication => publication.fiscalYear)))
          .sort((left, right) => right.localeCompare(left));
        for (const fiscalYear of fiscalYears) {
          fiscalYearFilter.appendChild(option(t(`FY ${fiscalYear}`, `आ.व. ${fiscalYear}`), fiscalYear));
        }
        if (defaultFiscalYear && fiscalYears.includes(defaultFiscalYear)) {
          fiscalYearFilter.value = defaultFiscalYear;
        }
      }
      if (monthFilter) {
        updateMonthOptions();
      }
      if (fiscalYearFilter) {
        fiscalYearFilter.addEventListener('change', async () => {
          updateMonthOptions();
          renderStatus(inventory);
          try {
            await updateEvidence(fiscalYearFilter.value);
          } catch (error) {
            if (evidenceStatus) {
              evidenceStatus.textContent = t(`Historical evidence could not be checked: ${error.message}`,
                `ऐतिहासिक प्रमाण जाँच्न सकिएन: ${error.message}`);
            }
          }
        });
      }
      renderStatus(inventory);
      renderPublications();
      if (!fiscalYearFilter) await updateEvidence(defaultFiscalYear || inventory.selectedFiscalYear);
    } catch (error) {
      if (status) status.textContent = t(
        `The source inventory could not be loaded: ${error.message}`,
        `स्रोत सूची लोड हुन सकेन: ${error.message}`
      );
      if (evidenceStatus) evidenceStatus.textContent = t(
        'Historical evidence could not be checked. No values are displayed.',
        'ऐतिहासिक प्रमाण जाँच्न सकिएन। कुनै मान देखाइएको छैन।'
      );
      list.replaceChildren();
    }
  }

  function updateMonthOptions() {
    if (!monthFilter) return;
    const selectedFiscalYear = fiscalYearFilter ? fiscalYearFilter.value : defaultFiscalYear;
    const months = publications.filter(publication =>
      !selectedFiscalYear || publication.fiscalYear === selectedFiscalYear
    );
    monthFilter.replaceChildren(option(t('All listed months', 'सूचीकृत सबै महिना'), ''));
    for (const publication of months) {
      monthFilter.appendChild(option(
        window.SurakshyaResearch.language === 'ne'
          ? `${publication.monthNepali} ${publication.nepaliYear}`
          : `${publication.monthEnglish} ${publication.nepaliYear}`,
        `${publication.fiscalYear}|${publication.monthNumber}`
      ));
    }
    renderPublications();
  }

  async function updateEvidence(fiscalYear) {
    if (!evidenceStatus || !fiscalYear) return;
    const query = new URLSearchParams({ year: fiscalYear });
    const evidenceResponse = await fetch(`/api/research/history?${query}`, {
      headers: { Accept: 'application/json' }
    });
    const evidence = await evidenceResponse.json();
    if (!evidenceResponse.ok) throw new Error(evidence.error || `Historical evidence request failed (${evidenceResponse.status}).`);
    evidenceStatus.textContent = evidence.observationCount
      ? t(`${evidence.observationCount} verified observation(s) are available for FY ${fiscalYear}.`,
        `आ.व. ${fiscalYear} का ${evidence.observationCount} प्रमाणित अवलोकन उपलब्ध छन्।`)
      : t(`No verified historical observations are available for FY ${fiscalYear}. Listed PDFs are source leads, not verified results.`,
        `आ.व. ${fiscalYear} का प्रमाणित ऐतिहासिक अवलोकन उपलब्ध छैनन्। सूचीबद्ध PDF स्रोत-सङ्केत हुन्, प्रमाणित नतिजा होइनन्।`);
  }

  if (monthFilter) monthFilter.addEventListener('change', renderPublications);
  loadInventory();
})();
