/**
 * DG COMP: Strážci vnitřního trhu
 * Hlavní aplikační kontroler: inicializace dat, přepínání obrazovek,
 * volba obtížnosti, modální dialogy, split-pane resizer a uživatelská nastavení
 */
(function (global) {
  'use strict';

  const SCREENS = [
    'screen-home',
    'screen-tutorial',
    'screen-briefing',
    'screen-workspace',
    'screen-assessment'
  ];

  let pendingStudentName = '';
  let pendingDifficulty = 'easy';
  let confirmCallback = null;
  let isAppReady = false;
  let bootstrapErrorMessage = '';

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDateShort(isoString) {
    try {
      const d = new Date(isoString);
      return d.toLocaleString('cs-CZ', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return isoString || '—';
    }
  }

  function showScreen(screenId) {
    SCREENS.forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;
      const isTarget = id === screenId;
      el.classList.toggle('hidden', !isTarget);
      el.classList.toggle('screen--active', isTarget);
    });
    global.scrollTo(0, 0);
  }

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.remove('hidden');
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.add('hidden');
  }

  function askConfirmation(title, message, onConfirm) {
    const modal = document.getElementById('modal-confirm');
    const titleEl = document.getElementById('modal-confirm-title');
    const msgEl = document.getElementById('modal-confirm-message');

    if (!modal) {
      if (global.confirm(message) && typeof onConfirm === 'function') {
        onConfirm();
      }
      return;
    }

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    confirmCallback = onConfirm;
    openModal('modal-confirm');
  }

  function applyPreferences(prefs) {
    if (!prefs) return;
    document.documentElement.setAttribute('data-font-size', prefs.fontSize || 'normal');
    if (global.DGAudio) {
      global.DGAudio.setMuted(Boolean(prefs.muted));
    }

    const btnAudio = document.getElementById('btn-toggle-audio');
    if (btnAudio && global.DGAudio) {
      const isMuted = global.DGAudio.isMuted();
      btnAudio.textContent = isMuted ? 'Zvuk: VYP' : 'Zvuk: ZAP';
      btnAudio.setAttribute('aria-pressed', String(isMuted));
    }

    const paneLeft = document.getElementById('pane-left');
    if (paneLeft && typeof prefs.splitPercent === 'number') {
      paneLeft.style.width = prefs.splitPercent + '%';
    }
  }

  function getSelectedDifficultyFromUI() {
    const checked = document.querySelector('input[name="campaign-difficulty"]:checked');
    return checked && checked.value === 'hard' ? 'hard' : 'easy';
  }

  function refreshHomeScreen() {
    if (!global.DGStorage) return;

    const active = global.DGStorage.loadActiveCampaign();
    const history = global.DGStorage.loadHistory();
    const lastRun = global.DGStorage.getLastRunSummary();

    const btnContinue = document.getElementById('btn-continue-campaign');
    if (btnContinue) {
      if (active && active.status === 'in_progress') {
        const diffLabel = active.difficulty === 'hard' ? 'Rozšířená úroveň' : 'Základní úroveň';
        btnContinue.classList.remove('hidden');
        btnContinue.textContent =
          'Pokračovat v rozehrané kampani (Kapitola ' + active.currentChapter + ' z 6 · ' + diffLabel + ')';
      } else {
        btnContinue.classList.add('hidden');
      }
    }

    if (active && active.status === 'in_progress' && active.difficulty) {
      const matchingRadio = document.querySelector(
        'input[name="campaign-difficulty"][value="' + active.difficulty + '"]'
      );
      if (matchingRadio) {
        matchingRadio.checked = true;
      }
    }

    const badgeEl = document.getElementById('history-count-badge');
    if (badgeEl) {
      badgeEl.textContent = String(history.length);
    }

    const nameInput = document.getElementById('input-student-name');
    if (nameInput && !nameInput.value.trim()) {
      if (active && active.studentName) {
        nameInput.value = active.studentName;
      } else if (history.length > 0 && history[0].studentName) {
        nameInput.value = history[0].studentName;
      }
    }

    const emptyBox = document.getElementById('last-run-empty');
    const summaryBox = document.getElementById('last-run-summary');

    if (!lastRun) {
      if (emptyBox) emptyBox.classList.remove('hidden');
      if (summaryBox) summaryBox.classList.add('hidden');
    } else {
      if (emptyBox) emptyBox.classList.add('hidden');
      if (summaryBox) summaryBox.classList.remove('hidden');
      const stEl = document.getElementById('last-run-student');
      const dtEl = document.getElementById('last-run-date');
      const stateEl = document.getElementById('last-run-state');
      const scEl = document.getElementById('last-run-score');

      if (stEl) stEl.textContent = lastRun.studentName;
      if (dtEl) dtEl.textContent = formatDateShort(lastRun.dateIso);
      if (stateEl) stateEl.textContent = lastRun.stateText;
      if (scEl) scEl.textContent = lastRun.scoreText;
    }
  }

  function renderHistoryModal() {
    const container = document.getElementById('history-list-container');
    const btnClearAll = document.getElementById('btn-clear-all-history');
    if (!container || !global.DGStorage) return;

    const history = global.DGStorage.loadHistory();
    if (btnClearAll) {
      btnClearAll.disabled = history.length === 0;
    }

    if (history.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>V historii zatím nejsou uloženy žádné dokončené pokusy.</p>
        </div>
      `;
      return;
    }

    const rowsHTML = history
      .map(function (item) {
        return `
          <tr>
            <td><strong>${escapeHTML(item.studentName)}</strong></td>
            <td>${escapeHTML(formatDateShort(item.completedAt))}</td>
            <td><span class="badge badge--blue">${escapeHTML(item.status)}</span></td>
            <td><strong>${item.totalPercent} %</strong> (${escapeHTML(item.gradeLetter)} – ${escapeHTML(item.gradeLabel)})</td>
            <td style="text-align:right;">
              <button type="button" class="btn btn--xs btn--danger" data-delete-history="${escapeHTML(item.runId)}">
                Smazat
              </button>
            </td>
          </tr>
        `;
      })
      .join('');

    container.innerHTML = `
      <table class="econ-table">
        <thead>
          <tr>
            <th>Jméno studenta</th>
            <th>Datum dokončení</th>
            <th>Stav</th>
            <th>Celkové skóre a hodnocení</th>
            <th style="text-align:right;">Správa záznamu</th>
          </tr>
        </thead>
        <tbody>${rowsHTML}</tbody>
      </table>
    `;
  }

  function initSplitResizer() {
    const resizer = document.getElementById('split-resizer');
    const container = document.getElementById('split-container');
    const paneLeft = document.getElementById('pane-left');
    if (!resizer || !container || !paneLeft) return;

    let isDragging = false;

    function updateSplitFromClientX(clientX) {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const offsetX = clientX - rect.left;
      const pct = Math.min(70, Math.max(30, Math.round((offsetX / rect.width) * 1000) / 10));
      paneLeft.style.width = pct + '%';
      if (global.DGStorage) {
        global.DGStorage.savePreferences({ splitPercent: pct });
      }
    }

    resizer.addEventListener('mousedown', function (e) {
      e.preventDefault();
      isDragging = true;
      resizer.classList.add('split-resizer--dragging');
    });

    global.addEventListener('mousemove', function (e) {
      if (!isDragging) return;
      updateSplitFromClientX(e.clientX);
    });

    global.addEventListener('mouseup', function () {
      if (!isDragging) return;
      isDragging = false;
      resizer.classList.remove('split-resizer--dragging');
    });

    resizer.addEventListener('keydown', function (e) {
      const currentPct = parseFloat(paneLeft.style.width) || 52;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = Math.max(30, currentPct - 2);
        paneLeft.style.width = next + '%';
        if (global.DGStorage) global.DGStorage.savePreferences({ splitPercent: next });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = Math.min(70, currentPct + 2);
        paneLeft.style.width = next + '%';
        if (global.DGStorage) global.DGStorage.savePreferences({ splitPercent: next });
      }
    });
  }

  function bindGlobalEvents() {
    const btnNew = document.getElementById('btn-new-campaign');
    const nameInput = document.getElementById('input-student-name');
    const nameError = document.getElementById('name-validation-msg');

    if (btnNew) {
      btnNew.addEventListener('click', function () {
        try {
          if (!isAppReady) {
            alert(
              'Aplikace ještě nedokončila načítání dat.\n' +
                (bootstrapErrorMessage ? 'Detail: ' + bootstrapErrorMessage : 'Zkuste prosím obnovit stránku (Ctrl+Shift+R).')
            );
            return;
          }

          const rawName = nameInput ? nameInput.value.trim() : '';
          if (!rawName) {
            if (nameError) nameError.classList.remove('hidden');
            if (nameInput) nameInput.focus();
            return;
          }
          if (nameError) nameError.classList.add('hidden');

          const chosenDifficulty = getSelectedDifficultyFromUI();

          const proceedToTutorial = function () {
            pendingStudentName = rawName;
            pendingDifficulty = chosenDifficulty;
            const briefNameEl = document.getElementById('briefing-student-name');
            if (briefNameEl) briefNameEl.textContent = rawName;
            showScreen('screen-tutorial');
          };

          const existingActive = global.DGStorage ? global.DGStorage.loadActiveCampaign() : null;
          if (existingActive && existingActive.status === 'in_progress') {
            askConfirmation(
              'Přepsat rozehranou kampaň?',
              'V prohlížeči je uložena rozehraná kampaň řešitele „' +
                existingActive.studentName +
                '“ (Kapitola ' +
                existingActive.currentChapter +
                ' z 6). Zahájením nové kampaně bude tento rozehraný postup nenávratně smazán. Chcete pokračovat?',
              proceedToTutorial
            );
          } else {
            proceedToTutorial();
          }
        } catch (err) {
          alert('Chyba při zahájení kampaně: ' + (err && err.message ? err.message : String(err)));
        }
      });
    }

    if (nameInput) {
      nameInput.addEventListener('input', function () {
        if (nameInput.value.trim() && nameError) {
          nameError.classList.add('hidden');
        }
      });
    }

    const btnContinue = document.getElementById('btn-continue-campaign');
    if (btnContinue) {
      btnContinue.addEventListener('click', function () {
        try {
          const active = global.DGStorage.loadActiveCampaign();
          if (!active || active.status !== 'in_progress') {
            refreshHomeScreen();
            return;
          }
          global.DGGameEngine.resumeCampaign(active);
          showScreen('screen-workspace');
          global.DGGameEngine.renderWorkspace();
        } catch (err) {
          alert('Chyba při obnovení kampaně: ' + (err && err.message ? err.message : String(err)));
        }
      });
    }

    const btnTutorialNext = document.getElementById('btn-tutorial-next');
    if (btnTutorialNext) {
      btnTutorialNext.addEventListener('click', function () {
        showScreen('screen-briefing');
      });
    }

    const btnStartCampaign = document.getElementById('btn-start-campaign');
    if (btnStartCampaign) {
      btnStartCampaign.addEventListener('click', function () {
        try {
          const finalName = pendingStudentName || (nameInput && nameInput.value.trim()) || 'Student EU';
          const finalDifficulty = pendingDifficulty || getSelectedDifficultyFromUI();
          global.DGGameEngine.startNewCampaign(finalName, finalDifficulty);
          if (global.DGAudio) global.DGAudio.playUnlock();
          showScreen('screen-workspace');
          global.DGGameEngine.renderWorkspace();
        } catch (err) {
          alert('Chyba při spuštění Kapitoly 1: ' + (err && err.message ? err.message : String(err)));
        }
      });
    }

    const btnExitWorkspace = document.getElementById('btn-exit-workspace');
    if (btnExitWorkspace) {
      btnExitWorkspace.addEventListener('click', function () {
        askConfirmation(
          'Odejít na úvodní obrazovku?',
          'Váš dosavadní postup v rozehrané kampani je automaticky uložen v prohlížeči a můžete se k němu kdykoli vrátit. Opravdu chcete opustit pracovní plochu?',
          function () {
            refreshHomeScreen();
            showScreen('screen-home');
          }
        );
      });
    }

    const btnFontDec = document.getElementById('btn-font-decrease');
    const btnFontReset = document.getElementById('btn-font-reset');
    const btnFontInc = document.getElementById('btn-font-increase');

    if (btnFontDec) {
      btnFontDec.addEventListener('click', function () {
        const updated = global.DGStorage.savePreferences({ fontSize: 'small' });
        applyPreferences(updated);
      });
    }
    if (btnFontReset) {
      btnFontReset.addEventListener('click', function () {
        const updated = global.DGStorage.savePreferences({ fontSize: 'normal' });
        applyPreferences(updated);
      });
    }
    if (btnFontInc) {
      btnFontInc.addEventListener('click', function () {
        const updated = global.DGStorage.savePreferences({ fontSize: 'large' });
        applyPreferences(updated);
      });
    }

    const btnToggleAudio = document.getElementById('btn-toggle-audio');
    if (btnToggleAudio) {
      btnToggleAudio.addEventListener('click', function () {
        const nowMuted = global.DGAudio.toggleMute();
        const updated = global.DGStorage.savePreferences({ muted: nowMuted });
        applyPreferences(updated);
      });
    }

    const btnOpenHistory = document.getElementById('btn-open-history');
    if (btnOpenHistory) {
      btnOpenHistory.addEventListener('click', function () {
        renderHistoryModal();
        openModal('modal-history');
      });
    }

    const historyModal = document.getElementById('modal-history');
    if (historyModal) {
      historyModal.addEventListener('click', function (e) {
        const delBtn = e.target.closest('[data-delete-history]');
        if (delBtn) {
          const runId = delBtn.getAttribute('data-delete-history');
          askConfirmation(
            'Smazat záznam z historie?',
            'Opravdu chcete odstranit tento dokončený pokus z historie? Rozehraná kampaň zůstane nedotčena.',
            function () {
              global.DGStorage.deleteHistoryEntry(runId);
              renderHistoryModal();
              refreshHomeScreen();
            }
          );
        }
      });
    }

    const btnClearAllHistory = document.getElementById('btn-clear-all-history');
    if (btnClearAllHistory) {
      btnClearAllHistory.addEventListener('click', function () {
        askConfirmation(
          'Smazat celou historii pokusů?',
          'Opravdu chcete nevratně vymazat všechny dokončené pokusy z historie? Případná rozehraná kampaň nebude smazána.',
          function () {
            global.DGStorage.clearAllHistory();
            renderHistoryModal();
            refreshHomeScreen();
          }
        );
      });
    }

    const btnOpenInst = document.getElementById('btn-open-institutions');
    if (btnOpenInst) {
      btnOpenInst.addEventListener('click', function () {
        const container = document.getElementById('institutions-diagram-container');
        const st = global.DGGameEngine.getState();
        if (container) {
          container.innerHTML = global.DGVisuals.renderInstitutionsView(
            global.DGGameEngine.getInstitutions(),
            st ? st.unlockedInstitutions : []
          );
        }
        openModal('modal-institutions');
      });
    }

    const btnOpenMap = document.getElementById('btn-open-map');
    if (btnOpenMap) {
      btnOpenMap.addEventListener('click', function () {
        const container = document.getElementById('market-map-svg-container');
        if (container && !container.innerHTML.trim()) {
          container.innerHTML = global.DGVisuals.renderMarketMapSVG();
        }
        openModal('modal-map');
      });
    }

    document.addEventListener('click', function (e) {
      const closeTarget = e.target.closest('[data-close-modal]');
      if (closeTarget) {
        closeModal(closeTarget.getAttribute('data-close-modal'));
      }
    });

    const btnConfirmCancel = document.getElementById('btn-confirm-cancel');
    const btnConfirmAccept = document.getElementById('btn-confirm-accept');

    if (btnConfirmCancel) {
      btnConfirmCancel.addEventListener('click', function () {
        confirmCallback = null;
        closeModal('modal-confirm');
      });
    }

    if (btnConfirmAccept) {
      btnConfirmAccept.addEventListener('click', function () {
        const fn = confirmCallback;
        confirmCallback = null;
        closeModal('modal-confirm');
        if (typeof fn === 'function') {
          fn();
        }
      });
    }

    const btnPrint = document.getElementById('btn-print-assessment');
    if (btnPrint) {
      btnPrint.addEventListener('click', function () {
        global.print();
      });
    }

    const btnCloseAssessment = document.getElementById('btn-close-assessment');
    if (btnCloseAssessment) {
      btnCloseAssessment.addEventListener('click', function () {
        askConfirmation(
          'Uzavřít závěrečný akademický posudek?',
          'Po uzavření této obrazovky již nebude možné tento individuální posudek znovu otevřít ani vytisknout. V historii pokusů zůstane uložen pouze základní přehled skóre a hodnocení. Opravdu jste si posudek již uložil(a) / vytiskl(a)?',
          function () {
            refreshHomeScreen();
            showScreen('screen-home');
          }
        );
      });
    }
  }

  async function fetchJsonChecked(url) {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error('Nepodařilo se načíst datový soubor ' + url + ' (HTTP ' + res.status + ').');
    }
    return res.json();
  }

  async function fetchHardTasksWithFallback() {
    const resHard = await fetch('data/tasks_hard.json');
    if (resHard.ok) {
      return resHard.json();
    }
    const resLegacy = await fetch('data/tasks.json');
    if (resLegacy.ok) {
      return resLegacy.json();
    }
    throw new Error(
      'Nepodařilo se načíst soubor data/tasks_hard.json ani data/tasks.json (HTTP ' + resHard.status + ').'
    );
  }

  async function fetchArchiveWithFallback() {
    const candidates = [
      'data/archive-docs.json',
      'data/archive.json',
      'data/documents.json'
    ];

    for (let i = 0; i < candidates.length; i += 1) {
      try {
        const res = await fetch(candidates[i]);
        if (res.ok) {
          return await res.json();
        }
      } catch (e) {
        // Pokračovat na další záložní název souboru
      }
    }

    throw new Error('Nepodařilo se načíst archivní soubor data/archive-docs.json (HTTP 404).');
  }

  async function bootstrap() {
    bindGlobalEvents();

    try {
      if (!global.DGStorage) {
        throw new Error('Modul DGStorage není načten (zkontrolujte js/storage.js).');
      }

      const prefs = global.DGStorage.loadPreferences();
      applyPreferences(prefs);

      const [chaptersJson, easyTasksJson, hardTasksJson, archiveJson, rubricsJson] = await Promise.all([
        fetchJsonChecked('data/chapters.json'),
        fetchJsonChecked('data/tasks_easy.json'),
        fetchHardTasksWithFallback(),
        fetchArchiveWithFallback(),
        fetchJsonChecked('data/rubrics.json')
      ]);

      if (!global.DGGameEngine || typeof global.DGGameEngine.init !== 'function') {
        throw new Error('Modul DGGameEngine není načten (zkontrolujte js/game-engine.js).');
      }

      global.DGArchive.init(
        archiveJson,
        function () {
          return global.DGGameEngine.getState();
        },
        function () {
          global.DGGameEngine.persistState();
        }
      );

      global.DGGameEngine.init(
        chaptersJson,
        { easy: easyTasksJson, hard: hardTasksJson },
        rubricsJson,
        function (assessmentData) {
          global.DGAssessment.renderAssessmentScreen(assessmentData);
          showScreen('screen-assessment');
        }
      );

      global.DGArchive.bindEvents();
      global.DGGameEngine.bindEvents();
      initSplitResizer();

      isAppReady = true;
      refreshHomeScreen();
      showScreen('screen-home');
    } catch (err) {
      bootstrapErrorMessage = err && err.message ? err.message : String(err);
      const root = document.getElementById('app-root');
      if (root) {
        root.innerHTML = `
          <div style="max-width:720px;margin:3rem auto;padding:1.75rem;background:#ffffff;border:2px solid #dc2626;border-radius:8px;">
            <h1 style="margin-top:0;color:#991b1b;font-size:1.3rem;">Chyba při načítání datových souborů aplikace</h1>
            <p>Aplikace <strong>DG COMP: Strážci vnitřního trhu</strong> načítá svůj právní a herní obsah ze složky <code>data/</code> prostřednictvím rozhraní <code>fetch()</code>.</p>
            <p style="font-family:monospace;font-size:0.85rem;color:#475569;">Technický detail: ${escapeHTML(bootstrapErrorMessage)}</p>
          </div>
        `;
      }
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})(window);
