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

  function init(documents) {
    allDocuments = Array.isArray(documents) ? documents : [];
    bindEvents();
    renderCategoryFilters();
    renderDocumentList();
  }

  function setUnlockedDocuments(ids) {
    const validIds = Array.isArray(ids) ? ids.filter(Boolean) : [];
    // Pokud pole odemčených dokumentů není předáno nebo je prázdné, zpřístupníme základní sadu nebo všechny dostupné dokumenty
    if (validIds.length === 0 && allDocuments.length > 0) {
      unlockedIds = new Set(allDocuments.map(function (d) { return d.id; }));
    } else {
      unlockedIds = new Set(validIds);
    }

    if (selectedDocId && !unlockedIds.has(selectedDocId)) {
      selectedDocId = null;
    }

    renderCategoryFilters();
    renderDocumentList();

    if (!selectedDocId) {
      const visible = getFilteredDocuments();
      if (visible.length > 0) {
        selectDocument(visible[0].id);
      } else {
        renderEmptyReader();
      }
    } else {
      selectDocument(selectedDocId);
    }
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
    }
  }

  function getUnlockedList() {
    if (unlockedIds.size === 0) {
      return allDocuments.slice();
    }
    return allDocuments.filter(function (doc) {
      return unlockedIds.has(doc.id);
    });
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
        [doc.code, doc.title, doc.citation, doc.summary, doc.bodyHtml].join(' ')
      );
      return haystack.indexOf(q) !== -1;
    });
  }

  function switchRightTab(tabName) {
    activeRightTab = tabName === 'notes' ? 'notes' : 'archive';

    const tabButtons = document.querySelectorAll('.archive-tab');
    tabButtons.forEach(function (btn) {
      const isMatch = btn.getAttribute('data-right-tab') === activeRightTab;
      btn.classList.toggle('archive-tab--active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    const archivePanel = document.getElementById('right-panel-archive');
    const notesPanel = document.getElementById('right-panel-notes');

    if (archivePanel) {
      archivePanel.classList.toggle('hidden', activeRightTab !== 'archive');
    }
    if (notesPanel) {
      notesPanel.classList.toggle('hidden', activeRightTab !== 'notes');
    }

    if (activeRightTab === 'notes') {
      const textarea = document.getElementById('student-notes-textarea');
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
        const catLabel = CATEGORY_LABELS[doc.category] || doc.category;
        return `
          <button
            type="button"
            class="archive-doc-item${selectedClass}"
            data-doc-id="${escapeHTML(doc.id)}"
            role="listitem"
            aria-current="${isSelected ? 'true' : 'false'}"
          >
            <span class="archive-doc-item__code">${escapeHTML(doc.code)} · ${escapeHTML(catLabel)}</span>
            <span class="archive-doc-item__title">${escapeHTML(doc.title)}</span>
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

    const catLabel = CATEGORY_LABELS[doc.category] || doc.category;

    reader.innerHTML = `
      <div class="anim-message-in">
        <span class="badge badge--blue">${escapeHTML(doc.code)} · ${escapeHTML(catLabel)}</span>
        <h3>${escapeHTML(doc.title)}</h3>
        <div class="archive-doc-citation">${escapeHTML(doc.citation)}</div>
        <p style="margin-top:0;padding:0.7rem 0.85rem;background:#f8fafc;border-left:3px solid #002366;border-radius:0 4px 4px 0;font-size:0.93rem;">
          <strong>Shrnutí:</strong> ${escapeHTML(doc.summary)}
        </p>
        <div class="archive-doc-body">
          ${doc.bodyHtml || ''}
        </div>
      </div>
    `;
    reader.scrollTop = 0;
  }

  function setNotesContent(text) {
    const textarea = document.getElementById('student-notes-textarea');
    const indicator = document.getElementById('notes-save-indicator');
    if (textarea) {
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

    // Delegované klikání pro záložky Archiv / Poznámky, filtry kategorií i položky dokumentů
    document.addEventListener('click', function (e) {
      const tabBtn = e.target.closest('.archive-tab');
      if (tabBtn) {
        const targetTab = tabBtn.getAttribute('data-right-tab');
        switchRightTab(targetTab);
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

    const searchInput = document.getElementById('archive-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        searchQuery = searchInput.value || '';
        renderDocumentList();
      });
    }

    const notesTextarea = document.getElementById('student-notes-textarea');
    if (notesTextarea) {
      notesTextarea.addEventListener('input', function () {
        const indicator = document.getElementById('notes-save-indicator');
        if (indicator) {
          indicator.textContent = 'Ukládám...';
        }
        clearTimeout(notesSaveTimer);
        notesSaveTimer = setTimeout(function () {
          if (global.DGGameEngine && typeof global.DGGameEngine.saveNotes === 'function') {
            global.DGGameEngine.saveNotes(notesTextarea.value);
          }
          if (indicator) {
            indicator.textContent = 'Uloženo';
          }
        }, 250);
      });
    }
  }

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
