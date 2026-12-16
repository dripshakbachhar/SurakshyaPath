'use strict';

(() => {
  const status = document.getElementById('geography-evidence-status');
  if (!status) return;
  const t = window.SurakshyaResearch.t;

  async function loadGeographicEvidence() {
    try {
      const response = await fetch('/api/research/history', { headers: { Accept: 'application/json' } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Geographic evidence request failed (${response.status}).`);
      status.textContent = data.observationCount
        ? t(`${data.observationCount} verified Valley-wide observation(s) are available. No smaller geography is inferred from them.`,
          `उपत्यका-व्यापी ${data.observationCount} प्रमाणित अवलोकन उपलब्ध छन्। तिनबाट साना भूगोलको तथ्याङ्क अनुमान गरिएको छैन।`)
        : t('No verified Kathmandu Valley observations are available yet. District, municipality, ward, and point-level values are not produced.',
          'काठमाडौँ उपत्यकाका प्रमाणित अवलोकन हाल उपलब्ध छैनन्। जिल्ला, नगरपालिका, वडा वा बिन्दु-स्तरका मान तयार गरिएका छैनन्।');
    } catch (error) {
      status.textContent = t(`Geographic evidence could not be checked: ${error.message}`,
        `भौगोलिक प्रमाण जाँच्न सकिएन: ${error.message}`);
    }
  }

  loadGeographicEvidence();
})();
