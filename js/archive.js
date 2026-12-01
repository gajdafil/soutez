/**
 * DG COMP: Strážci vnitřního trhu
 * Modul dokumentového archivu, záložkového prohlížeče, neutrálního zvýrazňování
 * a přednastaveného porovnání dvojic dokumentů (čl. 9)
 */
(function (global) {
  'use strict';

  const CATEGORIES = [
    { id: 'all', label: 'Všechny dokumenty' },
    { id: 'primary_law', label: 'Primární právo EU' },
    { id: 'secondary_law', label: 'Nařízení a směrnice' },
    { id: 'case_law', label: 'Judikatura SDEU' },
    { id: 'soft_law', label: 'Sdělení a pokyny Komise' },
    { id: 'case_evidence', label: 'Spisové podklady a důkazy' },
    { id: 'economics', label: 'Ekonomické a tržní analýzy' },
    { id: 'procedure_remedies', label: 'Procesní postupy a závazky' }
  ];

  let allDocs = [];
  let allComparisons = [];
  let activeMode = 'catalog'; // 'catalog' | 'comparisons' | 'viewer'
  let activeCategory = 'all';
  let openTabs = []; // [{ docId, scrollTop }]
  let activeTabDocId = null;
  let selectedComparisonId = null;

  let getStateFn = null;
  let onStateChangeFn = null;

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function init(archiveData, getStateCallback, onStateChangeCallback) {
    allDocs = Array.isArray(archiveData && archiveData.documents) ? archiveData.documents : [];
    allComparisons = Array.isArray(archiveData && archiveData.comparisons) ? archiveData.comparisons : [];
    getStateFn = getStateCallback;
    onStateChangeFn = onStateChangeCallback;
    resetSessionUI();
  }

  function resetSessionUI() {
    activeMode = 'catalog';
    activeCategory = 'all';
    openTabs = [];
    activeTabDocId = null;
    selectedComparisonId = null;
  }

  function getDocById(docId) {
    return allDocs.find(function (d) {
      return d.id === docId;
    }) || null;
  }

  function getUnlockedDocs() {
    const state = getStateFn ? getStateFn() : null;
    const unlockedSet = new Set((state && state.unlockedDocs) || []);
    return allDocs.filter(function (doc) {
      return unlockedSet.has(doc.id);
    });
  }

  function getUnlockedComparisons() {
    const state = getStateFn ? getStateFn() : null;
    const unlockedSet = new Set((state && state.unlockedDocs) || []);
    return allComparisons.filter(function (comp) {
      return unlockedSet.has(comp.docA) && unlockedSet.has(comp.docB);
    });
  }

  function getCategoryLabel(catId) {
    const found = CATEGORIES.find(function (c) {
      return c.id === catId;
    });
    return found ? found.label : catId;
  }

  function saveCurrentTabScroll() {
    if (!activeTabDocId) return;
    const container = document.getElementById('right-pane-content');
    if (!container) return;
    const tabObj = openTabs.find(function (t) {
      return t.docId === activeTabDocId;
    });
    if (tabObj) {
      tabObj.scrollTop = container.scrollTop;
    }
  }

  function restoreTabScroll(docId) {
    const container = document.getElementById('right-pane-content');
    if (!container) return;
    const tabObj = openTabs.find(function (t) {
      return t.docId === docId;
    });
    container.scrollTop = tabObj ? tabObj.scrollTop : 0;
  }

  function openDocument(docId) {
    const doc = getDocById(docId);
    if (!doc) return;

    saveCurrentTabScroll();

    const exists = openTabs.some(function (t) {
      return t.docId === docId;
    });
    if (!exists) {
      openTabs.push({ docId: docId, scrollTop: 0 });
    }

    activeTabDocId = docId;
    activeMode = 'viewer';

    if (global.DGAudio) {
      global.DGAudio.playMessage();
    }

    render();
    restoreTabScroll(docId);
  }

  function closeTab(docId) {
    const idx = openTabs.findIndex(function (t) {
      return t.docId === docId;
    });
    if (idx === -1) return;

    openTabs.splice(idx, 1);

    if (activeTabDocId === docId) {
      if (openTabs.length > 0) {
        const nextIdx = Math.max(0, idx - 1);
        activeTabDocId = openTabs[nextIdx].docId;
        activeMode = 'viewer';
      } else {
        activeTabDocId = null;
        activeMode = 'catalog';
      }
    }

    render();
    if (activeTabDocId) {
      restoreTabScroll(activeTabDocId);
    }
  }

  function switchToMode(mode) {
    if (activeMode === 'viewer') {
      saveCurrentTabScroll();
    }
    activeMode = mode;
    render();
    const container = document.getElementById('right-pane-content');
    if (container && mode !== 'viewer') {
      container.scrollTop = 0;
    }
  }

  function toggleHighlightForDoc(docId) {
    const state = getStateFn ? getStateFn() : null;
    if (!state) return;

    const list = Array.isArray(state.highlightedDocs) ? state.highlightedDocs.slice() : [];
    const idx = list.indexOf(docId);
    if (idx === -1) {
      list.push(docId);
    } else {
      list.splice(idx, 1);
    }
    state.highlightedDocs = list;

    if (onStateChangeFn) {
      onStateChangeFn(state);
    }
    saveCurrentTabScroll();
    render();
    restoreTabScroll(docId);
  }

  function openComparison(compId) {
    selectedComparisonId = compId;
    const state = getStateFn ? getStateFn() : null;
    if (state && compId) {
      const list = Array.isArray(state.openedComparisons) ? state.openedComparisons.slice() : [];
      if (list.indexOf(compId) === -1) {
        list.push(compId);
        state.openedComparisons = list;
        if (onStateChangeFn) {
          onStateChangeFn(state);
        }
      }
    }
    render();
  }

  function renderRichContentBlock(block) {
    if (!block) return '';
    if (typeof block === 'string') {
      return `<p>${block}</p>`;
    }
    if (block.type === 'paragraph') {
      return `<p>${block.html || escapeHTML(block.text || '')}</p>`;
    }
    if (block.type === 'quote') {
      return `<blockquote class="doc-quote">${block.html || escapeHTML(block.text || '')}</blockquote>`;
    }
    if (block.type === 'list') {
      const items = (block.items || [])
        .map(function (it) {
          return `<li>${it}</li>`;
        })
        .join('');
      return `<ul>${items}</ul>`;
    }
    if (block.type === 'table') {
      const headers = (block.headers || [])
        .map(function (h) {
          return `<th>${escapeHTML(h)}</th>`;
        })
        .join('');
      const rows = (block.rows || [])
        .map(function (row) {
          const cells = row
            .map(function (cell) {
              return `<td>${cell}</td>`;
            })
            .join('');
          return `<tr>${cells}</tr>`;
        })
        .join('');
      return `
        <table class="econ-table">
          <thead><tr>${headers}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
    }
    if (block.type === 'chart' && global.DGVisuals) {
      return global.DGVisuals.renderChartSVG(block.config);
    }
    if (block.type === 'details') {
      const inner = (block.blocks || []).map(renderRichContentBlock).join('');
      return `
        <details class="doc-details">
          <summary>${escapeHTML(block.summary || 'Rozbalit podrobnosti a argumentaci')}</summary>
          <div class="doc-details__content">${inner}</div>
        </details>
      `;
    }
    return '';
  }

  function renderFilters() {
    const filterEl = document.getElementById('archive-category-filters');
    if (!filterEl) return;

    const unlocked = getUnlockedDocs();
    filterEl.innerHTML = CATEGORIES.map(function (cat) {
      const count =
        cat.id === 'all'
          ? unlocked.length
          : unlocked.filter(function (d) {
              return d.category === cat.id;
            }).length;

      const activeClass = activeCategory === cat.id && activeMode === 'catalog' ? ' filter-chip--active' : '';
      return `
        <button type="button" class="filter-chip${activeClass}" data-filter-cat="${cat.id}">
          ${escapeHTML(cat.label)} (${count})
        </button>
      `;
    }).join('');
  }

  function renderTabsBar() {
    const tabsBar = document.getElementById('doc-tabs-bar');
    if (!tabsBar) return;

    if (openTabs.length === 0) {
      tabsBar.innerHTML = `<span style="font-size:0.78rem;color:#64748b;padding:0.25rem 0.3rem;">Žádný dokument není otevřen v záložce. Vyberte podklad ze seznamu níže.</span>`;
      return;
    }

    tabsBar.innerHTML = openTabs
      .map(function (tab) {
        const doc = getDocById(tab.docId);
        if (!doc) return '';
        const isActive = activeMode === 'viewer' && activeTabDocId === tab.docId;
        return `
          <div class="doc-tab${isActive ? ' doc-tab--active' : ''}" role="tab" aria-selected="${isActive}">
            <span class="doc-tab__label" data-switch-tab="${escapeHTML(doc.id)}" title="${escapeHTML(doc.title)}">
              ${escapeHTML(doc.code)}: ${escapeHTML(doc.shortTitle || doc.title)}
            </span>
            <button type="button" class="doc-tab__close" data-close-tab="${escapeHTML(doc.id)}" aria-label="Zavřít záložku">✕</button>
          </div>
        `;
      })
      .join('');
  }

  function renderCatalog() {
    const catalogEl = document.getElementById('archive-catalog-view');
    if (!catalogEl) return;

    const unlocked = getUnlockedDocs();
    const filtered =
      activeCategory === 'all'
        ? unlocked
        : unlocked.filter(function (d) {
            return d.category === activeCategory;
          });

    if (filtered.length === 0) {
      catalogEl.innerHTML = `
        <div class="empty-state">
          <p>V této kategorii zatím nejsou zpřístupněny žádné dokumenty pro aktuální fázi spisu.</p>
        </div>
      `;
      return;
    }

    catalogEl.innerHTML = filtered
      .map(function (doc) {
        const isOpen = openTabs.some(function (t) {
          return t.docId === doc.id;
        });
        return `
          <article class="archive-card">
            <div>
              <div class="archive-card__meta">
                <span class="archive-card__code">${escapeHTML(doc.code)}</span>
                <span class="badge badge--blue">${escapeHTML(getCategoryLabel(doc.category))}</span>
                ${doc.chapterTag ? `<span class="badge badge--neutral">Spis Kap. ${doc.chapterTag}</span>` : ''}
              </div>
              <h4 class="archive-card__title">${escapeHTML(doc.title)}</h4>
              <p class="archive-card__summary">${escapeHTML(doc.summary)}</p>
            </div>
            <button type="button" class="btn btn--sm ${isOpen ? 'btn--secondary' : 'btn--primary'}" data-open-doc="${escapeHTML(doc.id)}">
              ${isOpen ? 'Přejít na záložku' : 'Otevřít'}
            </button>
          </article>
        `;
      })
      .join('');
  }

  function renderViewer() {
    const viewerEl = document.getElementById('doc-viewer-pane');
    if (!viewerEl) return;

    const doc = getDocById(activeTabDocId);
    if (!doc) {
      viewerEl.innerHTML = '';
      return;
    }

    const state = getStateFn ? getStateFn() : null;
    const isHighlighted = Boolean(
      state && Array.isArray(state.highlightedDocs) && state.highlightedDocs.includes(doc.id)
    );

    const blocksHTML = (doc.blocks || []).map(renderRichContentBlock).join('');

    viewerEl.innerHTML = `
      <article class="doc-sheet anim-doc-open${isHighlighted ? ' doc-sheet--highlighted' : ''}">
        <header class="doc-sheet__header">
          <div>
            <div class="archive-card__meta">
              <span class="archive-card__code">${escapeHTML(doc.code)}</span>
              <span class="badge badge--blue">${escapeHTML(getCategoryLabel(doc.category))}</span>
            </div>
            <h3 class="doc-sheet__title">${escapeHTML(doc.title)}</h3>
            <div class="doc-sheet__citation">${escapeHTML(doc.citation || '')}</div>
          </div>
          <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
            <button type="button" class="btn btn--sm ${isHighlighted ? 'btn--gold' : 'btn--secondary'}" data-toggle-highlight="${escapeHTML(doc.id)}">
              ${isHighlighted ? 'Skrýt zvýraznění pasáží' : 'Zvýraznit relevantní pasáže'}
            </button>
            <button type="button" class="btn btn--sm btn--ghost" data-back-catalog="1">
              ← Seznam archivu
            </button>
          </div>
        </header>
        <div class="doc-sheet__body">
          ${blocksHTML}
        </div>
      </article>
    `;
  }

  function renderComparisons() {
    const compEl = document.getElementById('archive-comparisons-view');
    if (!compEl) return;

    const unlockedComps = getUnlockedComparisons();
    if (unlockedComps.length === 0) {
      compEl.innerHTML = `
        <div class="empty-state">
          <p>Přednastavené srovnávací dvojice dokumentů se odemknou po zpřístupnění obou srovnávaných podkladů v archivu.</p>
        </div>
      `;
      return;
    }

    const currentComp =
      unlockedComps.find(function (c) {
        return c.id === selectedComparisonId;
      }) || unlockedComps[0];

    selectedComparisonId = currentComp.id;

    const selectorHTML = unlockedComps
      .map(function (c) {
        const active = c.id === currentComp.id;
        return `
          <button type="button" class="option-card${active ? ' option-card--selected' : ''}" data-select-comp="${escapeHTML(c.id)}">
            <div>
              <strong>${escapeHTML(c.title)}</strong>
              <div style="font-size:0.83rem;color:#475569;margin-top:0.2rem;">${escapeHTML(c.purpose)}</div>
            </div>
          </button>
        `;
      })
      .join('');

    const docA = getDocById(currentComp.docA);
    const docB = getDocById(currentComp.docB);

    const pairHTML =
      docA && docB
        ? `
        <div class="consequence-box" style="margin-bottom:1rem;">
          <strong>Analytický cíl porovnání:</strong> ${escapeHTML(currentComp.purpose)}
        </div>
        <div class="comparison-pair-view">
          <div class="comparison-col">
            <h4>${escapeHTML(docA.code)}: ${escapeHTML(docA.title)}</h4>
            <p style="font-size:0.8rem;color:#64748b;font-family:var(--font-mono);">${escapeHTML(docA.citation || '')}</p>
            ${(docA.blocks || []).slice(0, 3).map(renderRichContentBlock).join('')}
            <button type="button" class="btn btn--sm btn--primary" data-open-doc="${escapeHTML(docA.id)}">Otevřít celý dokument A</button>
          </div>
          <div class="comparison-col">
            <h4>${escapeHTML(docB.code)}: ${escapeHTML(docB.title)}</h4>
            <p style="font-size:0.8rem;color:#64748b;font-family:var(--font-mono);">${escapeHTML(docB.citation || '')}</p>
            ${(docB.blocks || []).slice(0, 3).map(renderRichContentBlock).join('')}
            <button type="button" class="btn btn--sm btn--primary" data-open-doc="${escapeHTML(docB.id)}">Otevřít celý dokument B</button>
          </div>
        </div>
      `
        : '';

    compEl.innerHTML = `
      <div class="comparison-selector">${selectorHTML}</div>
      ${pairHTML}
    `;
  }

  function render() {
    const unlockedDocs = getUnlockedDocs();
    const unlockedComps = getUnlockedComparisons();

    const countDocsEl = document.getElementById('unlocked-docs-count');
    const countCompEl = document.getElementById('unlocked-comp-count');
    if (countDocsEl) countDocsEl.textContent = String(unlockedDocs.length);
    if (countCompEl) countCompEl.textContent = String(unlockedComps.length);

    const btnCatalog = document.getElementById('btn-view-catalog');
    const btnComp = document.getElementById('btn-view-comparisons');
    if (btnCatalog) {
      btnCatalog.classList.toggle('tab-mode-btn--active', activeMode === 'catalog' || activeMode === 'viewer');
    }
    if (btnComp) {
      btnComp.classList.toggle('tab-mode-btn--active', activeMode === 'comparisons');
    }

    renderFilters();
    renderTabsBar();

    const catalogEl = document.getElementById('archive-catalog-view');
    const compEl = document.getElementById('archive-comparisons-view');
    const viewerEl = document.getElementById('doc-viewer-pane');

    if (catalogEl) catalogEl.classList.toggle('hidden', activeMode !== 'catalog');
    if (compEl) compEl.classList.toggle('hidden', activeMode !== 'comparisons');
    if (viewerEl) viewerEl.classList.toggle('hidden', activeMode !== 'viewer');

    if (activeMode === 'catalog') {
      renderCatalog();
    } else if (activeMode === 'comparisons') {
      renderComparisons();
    } else if (activeMode === 'viewer') {
      renderViewer();
    }
  }

  function bindEvents() {
    const btnCatalog = document.getElementById('btn-view-catalog');
    const btnComp = document.getElementById('btn-view-comparisons');

    if (btnCatalog) {
      btnCatalog.addEventListener('click', function () {
        switchToMode('catalog');
      });
    }
    if (btnComp) {
      btnComp.addEventListener('click', function () {
        switchToMode('comparisons');
      });
    }

    const paneRight = document.getElementById('pane-right');
    if (!paneRight) return;

    paneRight.addEventListener('click', function (e) {
      const filterBtn = e.target.closest('[data-filter-cat]');
      if (filterBtn) {
        activeCategory = filterBtn.getAttribute('data-filter-cat') || 'all';
        activeMode = 'catalog';
        render();
        return;
      }

      const openDocBtn = e.target.closest('[data-open-doc]');
      if (openDocBtn) {
        openDocument(openDocBtn.getAttribute('data-open-doc'));
        return;
      }

      const switchTabEl = e.target.closest('[data-switch-tab]');
      if (switchTabEl) {
        openDocument(switchTabEl.getAttribute('data-switch-tab'));
        return;
      }

      const closeTabBtn = e.target.closest('[data-close-tab]');
      if (closeTabBtn) {
        e.stopPropagation();
        closeTab(closeTabBtn.getAttribute('data-close-tab'));
        return;
      }

      const highlightBtn = e.target.closest('[data-toggle-highlight]');
      if (highlightBtn) {
        toggleHighlightForDoc(highlightBtn.getAttribute('data-toggle-highlight'));
        return;
      }

      const backBtn = e.target.closest('[data-back-catalog]');
      if (backBtn) {
        switchToMode('catalog');
        return;
      }

      const compBtn = e.target.closest('[data-select-comp]');
      if (compBtn) {
        openComparison(compBtn.getAttribute('data-select-comp'));
      }
    });
  }

  global.DGArchive = {
    init,
    resetSessionUI,
    render,
    bindEvents,
    openDocument,
    getDocById
  };
})(window);
