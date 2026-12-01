/**
 * DG COMP: Strážci vnitřního trhu
 * Archiv pramenů DG COMP, filtrování, fulltextové vyhledávání,
 * zobrazování dokumentů a pracovní poznámky řešitele
 */
(function (global) {
  'use strict';

  const CATEGORY_LABELS = {
    all: 'Všechny prameny',
    primary_law: 'Primární právo (SFEU)',
    secondary_law: 'Sekundární právo (Nařízení)',
    case_law: 'Judikatura SDEU',
    soft_law: 'Oznámení a pokyny',
    case_evidence: 'Důkazní spisy',
    economic_data: 'Ekonometrické analýzy',
    procedural_guide: 'Metodika DG COMP'
  };

  let allDocuments = [];
  let unlockedIds = new Set();
  let activeCategory = 'all';
  let searchQuery = '';
  let selectedDocId = null;
  let activeRightTab = 'archive';
  let eventsBound = false;
  let notesSaveTimer = null;

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function extractDocumentsArray(input) {
    if (Array.isArray(input)) return input;
    if (input && typeof input === 'object') {
      if (Array.isArray(input.documents)) return input.documents;
      if (Array.isArray(input.sources)) return input.sources;
      if (Array.isArray(input.items)) return input.items;
      if (Array.isArray(input.archive)) return input.archive;
      const keys = Object.keys(input);
      for (let i = 0; i < keys.length; i += 1) {
        if (Array.isArray(input[keys[i]])) {
          return input[keys[i]];
        }
      }
    }
    return [];
  }

  function ensureSelection() {
    const visible = getFilteredDocuments();
    if (visible.length === 0) {
      renderEmptyReader();
      return;
    }
    const stillVisible = visible.some(function (d) {
      return d.id === selectedDocId;
    });
    if (!selectedDocId || !stillVisible) {
      selectDocument(visible[0].id);
    }
  }

  function init(documents) {
    allDocuments = extractDocumentsArray(documents);
    bindEvents();
    renderCategoryFilters();
    renderDocumentList();
    ensureSelection();
  }

  function setUnlockedDocuments(ids) {
    const validIds = Array.isArray(ids) ? ids.filter(Boolean) : [];
    if (validIds.length === 0 && allDocuments.length > 0) {
      unlockedIds = new Set(allDocuments.map(function (d) { return d.id; }));
    } else {
      unlockedIds = new Set(validIds);
    }

    if (selectedDocId && unlockedIds.size > 0 && !unlockedIds.has(selectedDocId)) {
      selectedDocId = null;
    }

    renderCategoryFilters();
    renderDocumentList();
    ensureSelection();
  }

  function unlockDocuments(ids) {
    if (!Array.isArray(ids)) return;
    let changed = false;
    ids.forEach(function (id) {
      if (id && !unlockedIds.has(id)) {
        unlockedIds.add(id);
        changed = true;
      }
    });
    if (changed) {
      renderCategoryFilters();
      renderDocumentList();
      ensureSelection();
    }
  }

  function getUnlockedList() {
    if (allDocuments.length === 0) return [];
    if (unlockedIds.size === 0) {
      return allDocuments.slice();
    }
    const matched = allDocuments.filter(function (doc) {
      return unlockedIds.has(doc.id);
    });
    return matched.length > 0 ? matched : allDocuments.slice();
  }

  function getFilteredDocuments() {
    const baseList = getUnlockedList();
    const q = normalizeText(searchQuery.trim());

    return baseList.filter(function (doc) {
      if (activeCategory !== 'all' && doc.category !== activeCategory) {
        return false;
      }
      if (!q) return true;

      const haystack = normalizeText(
        [doc.code, doc.title, doc.citation, doc.summary, doc.bodyHtml, doc.content, doc.text].join(' ')
      );
      return haystack.indexOf(q) !== -1;
    });
  }

  function resolveRightPanels() {
    const archivePanel =
      document.getElementById('right-panel-archive') ||
      document.getElementById('panel-archive') ||
      document.getElementById('archive-panel') ||
      document.querySelector('[data-panel="archive"]');

    const notesPanel =
      document.getElementById('right-panel-notes') ||
      document.getElementById('panel-notes') ||
      document.getElementById('notes-panel') ||
      document.querySelector('[data-panel="notes"]');

    return { archivePanel, notesPanel };
  }

  function setPanelVisibility(panelEl, isVisible) {
    if (!panelEl) return;
    panelEl.classList.toggle('hidden', !isVisible);
    panelEl.hidden = !isVisible;
    panelEl.setAttribute('aria-hidden', isVisible ? 'false' : 'true');
    if (isVisible) {
      panelEl.style.removeProperty('display');
    } else {
      panelEl.style.display = 'none';
    }
  }

  function detectTabIntent(btn) {
    const explicit =
      btn.getAttribute('data-right-tab') ||
      btn.getAttribute('data-tab') ||
      btn.getAttribute('data-target-tab') ||
      '';
    if (explicit) {
      return explicit.toLowerCase().indexOf('note') !== -1 ? 'notes' : 'archive';
    }

    const meta = [
      btn.id || '',
      btn.getAttribute('aria-controls') || '',
      btn.textContent || ''
    ]
      .join(' ')
      .toLowerCase();

    if (meta.indexOf('note') !== -1 || meta.indexOf('poznamk') !== -1 || meta.indexOf('poznámk') !== -1) {
      return 'notes';
    }
    return 'archive';
  }

  function switchRightTab(tabName) {
    activeRightTab = String(tabName || '').toLowerCase().indexOf('note') !== -1 ? 'notes' : 'archive';

    const tabButtons = document.querySelectorAll(
      '.archive-tab, [data-right-tab], [data-tab="archive"], [data-tab="notes"], #tab-archive, #tab-notes'
    );
    tabButtons.forEach(function (btn) {
      const btnIntent = detectTabIntent(btn);
      const isMatch = btnIntent === activeRightTab;
      btn.classList.toggle('archive-tab--active', isMatch);
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    const panels = resolveRightPanels();
    setPanelVisibility(panels.archivePanel, activeRightTab === 'archive');
    setPanelVisibility(panels.notesPanel, activeRightTab === 'notes');

    if (activeRightTab === 'notes') {
      const textarea =
        document.getElementById('student-notes-textarea') ||
        (panels.notesPanel && panels.notesPanel.querySelector('textarea'));
      if (textarea) {
        textarea.focus();
      }
    }
  }

  function renderCategoryFilters() {
    const container = document.getElementById('archive-category-filters');
    if (!container) return;

    const unlockedDocs = getUnlockedList();
    const presentCategories = new Set(unlockedDocs.map(function (d) { return d.category; }));

    const keys = Object.keys(CATEGORY_LABELS).filter(function (key) {
      return key === 'all' || presentCategories.has(key);
    });

    container.innerHTML = keys
      .map(function (key) {
        const count =
          key === 'all'
            ? unlockedDocs.length
            : unlockedDocs.filter(function (d) { return d.category === key; }).length;
        const activeClass = activeCategory === key ? ' filter-pill--active' : '';
        return `<button type="button" class="filter-pill${activeClass}" data-archive-cat="${escapeHTML(key)}">${escapeHTML(CATEGORY_LABELS[key])} (${count})</button>`;
      })
      .join('');
  }

  function renderDocumentList() {
    const listContainer = document.getElementById('archive-doc-list');
    if (!listContainer) return;

    const filtered = getFilteredDocuments();

    if (filtered.length === 0) {
      listContainer.innerHTML = `
        <div class="empty-state">
          <p>Zadanému filtru neodpovídá žádný odemčený dokument v archivu.</p>
        </div>
      `;
      return;
    }

    listContainer.innerHTML = filtered
      .map(function (doc) {
        const isSelected = doc.id === selectedDocId;
        const selectedClass = isSelected ? ' archive-doc-item--selected' : '';
        const catLabel = CATEGORY_LABELS[doc.category] || doc.category || 'Pramen EU';
        return `
          <button
            type="button"
            class="archive-doc-item${selectedClass}"
            data-doc-id="${escapeHTML(doc.id)}"
            role="listitem"
            aria-current="${isSelected ? 'true' : 'false'}"
          >
            <span class="archive-doc-item__code">${escapeHTML(doc.code || '')} · ${escapeHTML(catLabel)}</span>
            <span class="archive-doc-item__title">${escapeHTML(doc.title || 'Dokument bez názvu')}</span>
          </button>
        `;
      })
      .join('');
  }

  function renderEmptyReader() {
    const reader = document.getElementById('archive-doc-reader');
    if (!reader) return;
    reader.innerHTML = `
      <div class="empty-state">
        <p>Vyberte dokument ze seznamu vlevo pro zobrazení jeho plného znění, citace a právních závěrů.</p>
      </div>
    `;
  }

  function selectDocument(docId) {
    const doc = allDocuments.find(function (d) { return d.id === docId; });
    if (!doc) return;

    selectedDocId = doc.id;
    renderDocumentList();

    const reader = document.getElementById('archive-doc-reader');
    if (!reader) return;

    const catLabel = CATEGORY_LABELS[doc.category] || doc.category || 'Pramen EU';
    const contentHtml = doc.bodyHtml || doc.contentHtml || doc.content || (doc.text ? `<p>${escapeHTML(doc.text)}</p>` : '');

    reader.innerHTML = `
      <div class="anim-message-in">
        <span class="badge badge--blue">${escapeHTML(doc.code || '')} · ${escapeHTML(catLabel)}</span>
        <h3>${escapeHTML(doc.title || '')}</h3>
        ${doc.citation ? `<div class="archive-doc-citation">${escapeHTML(doc.citation)}</div>` : ''}
        ${
          doc.summary
            ? `<p style="margin-top:0;padding:0.7rem 0.85rem;background:#f8fafc;border-left:3px solid #002366;border-radius:0 4px 4px 0;font-size:0.93rem;">
                <strong>Shrnutí:</strong> ${escapeHTML(doc.summary)}
              </p>`
            : ''
        }
        <div class="archive-doc-body">
          ${contentHtml}
        </div>
      </div>
    `;
    reader.scrollTop = 0;
  }

  function setNotesContent(text) {
    const textarea = document.getElementById('student-notes-textarea');
    const indicator = document.getElementById('notes-save-indicator');
    if (textarea && document.activeElement !== textarea) {
      textarea.value = typeof text === 'string' ? text : '';
    }
    if (indicator) {
      indicator.textContent = 'Uloženo';
    }
  }

  function getNotesContent() {
    const textarea = document.getElementById('student-notes-textarea');
    return textarea ? textarea.value : '';
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    document.addEventListener('click', function (e) {
      const tabBtn = e.target.closest(
        '.archive-tab, [data-right-tab], [data-tab="archive"], [data-tab="notes"], #tab-archive, #tab-notes'
      );
      if (tabBtn) {
        e.preventDefault();
        switchRightTab(detectTabIntent(tabBtn));
        return;
      }

      const catBtn = e.target.closest('[data-archive-cat]');
      if (catBtn) {
        activeCategory = catBtn.getAttribute('data-archive-cat') || 'all';
        renderCategoryFilters();
        renderDocumentList();
        return;
      }

      const docBtn = e.target.closest('[data-doc-id]');
      if (docBtn) {
        const docId = docBtn.getAttribute('data-doc-id');
        selectDocument(docId);
      }
    });

    document.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'archive-search-input') {
        searchQuery = e.target.value || '';
        renderDocumentList();
        return;
      }

      if (e.target && e.target.id === 'student-notes-textarea') {
        const val = e.target.value;
        const indicator = document.getElementById('notes-save-indicator');
        if (indicator) {
          indicator.textContent = 'Ukládám...';
        }
        clearTimeout(notesSaveTimer);
        notesSaveTimer = setTimeout(function () {
          if (global.DGGameEngine && typeof global.DGGameEngine.saveNotes === 'function') {
            global.DGGameEngine.saveNotes(val);
          }
          if (indicator) {
            indicator.textContent = 'Uloženo';
          }
        }, 250);
      }
    });
  }

  // Okamžitá registrace delegovaných událostí bez čekání na externí volání init()
  bindEvents();

  global.DGArchive = {
    init,
    setUnlockedDocuments,
    unlockDocuments,
    selectDocument,
    switchRightTab,
    setNotesContent,
    getNotesContent
  };
})(window);
