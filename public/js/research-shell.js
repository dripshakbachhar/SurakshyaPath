'use strict';

(() => {
  const language = new URLSearchParams(window.location.search).get('lang') === 'ne' ? 'ne' : 'en';
  const labels = {
    en: {
      home: 'Overview',
      discover: 'Discover',
      currentYear: 'Current FY',
      trends: 'Trends',
      history: 'Historical data',
      geography: 'Geography',
      methods: 'Methods',
      sources: 'Sources',
      synthetic: 'Synthetic experiments',
      navigation: 'Research navigation',
      language: 'नेपाली',
      toggleLanguage: 'View this page in Nepali',
      footer: 'SurakshyaPath · public research workspace · aggregate evidence only'
    },
    ne: {
      home: 'परिचय',
      discover: 'अन्वेषण',
      currentYear: 'चालु आ.व.',
      trends: 'प्रवृत्ति',
      history: 'ऐतिहासिक तथ्य',
      geography: 'भूगोल',
      methods: 'विधि',
      sources: 'स्रोत',
      synthetic: 'कृत्रिम प्रयोग',
      navigation: 'अनुसन्धान नेभिगेसन',
      language: 'English',
      toggleLanguage: 'यो पृष्ठ अङ्ग्रेजीमा हेर्नुहोस्',
      footer: 'सुरक्षापथ · सार्वजनिक अनुसन्धान कार्यक्षेत्र · समष्टिगत प्रमाण मात्र'
    }
  };
  const words = labels[language];
  const navItems = [
    { key: 'home', href: '/' },
    { key: 'discover', href: '/discover' },
    { key: 'currentYear', href: '/research/current-year' },
    { key: 'trends', href: '/research/trends' },
    { key: 'history', href: '/research/history' },
    { key: 'geography', href: '/research/geography' },
    { key: 'methods', href: '/methods' },
    { key: 'sources', href: '/sources' },
    { key: 'synthetic', href: '/workspace.html?tab=research' }
  ];

  function applyTranslations() {
    document.documentElement.lang = language === 'ne' ? 'ne' : 'en';
    for (const element of document.querySelectorAll('[data-i18n-en][data-i18n-ne]')) {
      element.textContent = element.getAttribute(`data-i18n-${language}`);
    }
    const title = document.querySelector('title[data-i18n-en][data-i18n-ne]');
    if (title) title.textContent = title.getAttribute(`data-i18n-${language}`);
    for (const link of document.querySelectorAll('a[data-research-link]')) {
      const url = new URL(link.href);
      url.searchParams.set('lang', language);
      link.href = url.toString();
    }
  }

  function renderHeader() {
    const host = document.querySelector('[data-research-header]');
    if (!host) return;
    host.className = 'research-header';

    const brand = document.createElement('a');
    brand.className = 'research-brand';
    brand.href = '/discover';
    brand.dataset.researchLink = '';
    const logo = document.createElement('img');
    logo.src = '/images/surakshya-path-logo.png';
    logo.alt = '';
    const brandText = document.createElement('span');
    brandText.textContent = 'SurakshyaPath';
    const brandSub = document.createElement('small');
    brandSub.textContent = language === 'ne' ? 'ऐतिहासिक अनुसन्धान' : 'Historical research';
    brandText.appendChild(brandSub);
    brand.append(logo, brandText);

    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', words.navigation);
    for (const item of navItems) {
      const link = document.createElement('a');
      link.href = item.href;
      link.textContent = words[item.key];
      link.dataset.researchLink = '';
      if (new URL(link.href).pathname === window.location.pathname) {
        link.setAttribute('aria-current', 'page');
      }
      nav.appendChild(link);
    }

    const languageButton = document.createElement('button');
    languageButton.type = 'button';
    languageButton.className = 'language-toggle';
    languageButton.textContent = words.language;
    languageButton.setAttribute('aria-label', words.toggleLanguage);
    languageButton.addEventListener('click', () => {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', language === 'en' ? 'ne' : 'en');
      window.location.assign(url.toString());
    });

    host.replaceChildren(brand, nav, languageButton);
  }

  renderHeader();
  applyTranslations();
  const footer = document.querySelector('[data-research-footer]');
  if (footer) footer.textContent = words.footer;

  window.SurakshyaResearch = Object.freeze({
    language,
    t: (english, nepali) => language === 'ne' ? nepali : english
  });
})();
