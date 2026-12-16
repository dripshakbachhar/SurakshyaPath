'use strict';

(() => {
  const t = window.SurakshyaResearch.t;
  const list = document.getElementById('source-inventory');
  if (!list) return;
  const status = document.getElementById('source-load-status');
  const monthFilter = document.getElementById('source-month-filter');
  const evidenceStatus = document.getElementById('current-evidence-status');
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

  function renderPublications() {
    list.replaceChildren();
    const selectedMonth = monthFilter ? monthFilter.value : '';
    const visible = publications.filter(publication =>
      !selectedMonth || String(publication.monthNumber) === selectedMonth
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
        ? `${publication.monthNepali} २०८३ · आ.व. ${publication.fiscalYear}`
        : `${publication.monthEnglish} 2083 · FY ${publication.fiscalYear}`;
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
      if (monthFilter) {
        monthFilter.replaceChildren(option(t('All listed months', 'सूचीकृत सबै महिना'), ''));
        for (const publication of publications) {
          monthFilter.appendChild(option(
            window.SurakshyaResearch.language === 'ne'
              ? publication.monthNepali
              : publication.monthEnglish,
            String(publication.monthNumber)
          ));
        }
      }
      if (status) {
        status.textContent = t(
          `${publications.length} official bulletin links were listed for FY ${inventory.selectedFiscalYear}; archive checked ${inventory.archiveCheckedAt}. Listing status does not verify figures or prove full-year coverage.`,
          `आ.व. ${inventory.selectedFiscalYear} का ${publications.length} आधिकारिक बुलेटिन लिङ्क सूचीबद्ध थिए; अभिलेख ${inventory.archiveCheckedAt} मा जाँचियो। सूचीमा हुनुका आधारमा अङ्क प्रमाणित वा पूरा वर्षको पहुँच पुष्टि हुँदैन।`
        );
      }
      renderPublications();
      if (evidenceStatus) {
        const query = new URLSearchParams({ year: inventory.selectedFiscalYear });
        const evidenceResponse = await fetch(`/api/research/history?${query}`, {
          headers: { Accept: 'application/json' }
        });
        const evidence = await evidenceResponse.json();
        if (!evidenceResponse.ok) throw new Error(evidence.error || `Historical evidence request failed (${evidenceResponse.status}).`);
        evidenceStatus.textContent = evidence.observationCount
          ? t(`${evidence.observationCount} verified observation(s) are available for this fiscal year.`,
            `यस आर्थिक वर्षका ${evidence.observationCount} प्रमाणित अवलोकन उपलब्ध छन्।`)
          : t('No verified historical observations are available for FY 2083/84. The listed PDFs are source leads, not verified results.',
            'आ.व. २०८३/८४ का प्रमाणित ऐतिहासिक अवलोकन उपलब्ध छैनन्। सूचीबद्ध PDF स्रोत-सङ्केत हुन्, प्रमाणित नतिजा होइनन्।');
      }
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

  if (monthFilter) monthFilter.addEventListener('change', renderPublications);
  loadInventory();
})();
