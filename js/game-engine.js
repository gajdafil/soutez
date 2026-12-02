/**
 * DG COMP: Strážci vnitřního trhu
 * Herní jádro: řízení kampaně, vyhodnocování úloh A/B/C a syntézy Kapitoly 6,
 * režim pouze pro čtení uzavřených kapitol, větvení důsledků, volba obtížnosti a synchronizace archivu
 */
(function (global) {
  'use strict';

  let chaptersData = null;
  let taskSets = { easy: { tasks: [] }, hard: { tasks: [] } };
  let tasksData = null;
  let rubricsData = null;
  let state = null;
  let selectedTaskIdInChapter = null;

  // Dočasný pracovní stav pro rozpracované vstupy před kliknutím na "Odevzdat"
  let draftSelections = {};

  let onCampaignCompletedCallback = null;

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeTasksContainer(input) {
    if (!input) return { tasks: [] };
    if (Array.isArray(input)) return { tasks: input };
    if (Array.isArray(input.tasks)) return input;
    return { tasks: [] };
  }

  function applyDifficulty(difficulty) {
    const mode = difficulty === 'hard' ? 'hard' : 'easy';
    const candidate = taskSets[mode];

    if (candidate && Array.isArray(candidate.tasks) && candidate.tasks.length > 0) {
      tasksData = candidate;
    } else if (taskSets.easy && Array.isArray(taskSets.easy.tasks) && taskSets.easy.tasks.length > 0) {
      tasksData = taskSets.easy;
    } else {
      tasksData = taskSets.hard || { tasks: [] };
    }

    if (state) {
      state.difficulty = mode;
    }
  }

  function init(chaptersJson, tasksInput, rubricsJson, onCompletedFn) {
    chaptersData = chaptersJson || { chapters: [], institutions: [] };

    if (tasksInput && (tasksInput.easy || tasksInput.hard)) {
      taskSets = {
        easy: normalizeTasksContainer(tasksInput.easy),
        hard: normalizeTasksContainer(tasksInput.hard)
      };
    } else {
      const single = normalizeTasksContainer(tasksInput);
      taskSets = {
        easy: single,
        hard: single
      };
    }

    applyDifficulty('easy');
    rubricsData = rubricsJson || {};
    onCampaignCompletedCallback = onCompletedFn || null;
  }

  function getState() {
    return state;
  }

  function getAllTasks() {
    return (tasksData && tasksData.tasks) || [];
  }

  function getAllChapters() {
    return (chaptersData && chaptersData.chapters) || [];
  }

  function getInstitutions() {
    return (chaptersData && chaptersData.institutions) || [];
  }

  function getChapterByNumber(num) {
    return (
      getAllChapters().find(function (c) {
        return Number(c.number) === Number(num);
      }) || null
    );
  }

  function getTasksForChapter(chapterNum) {
    return getAllTasks().filter(function (t) {
      return Number(t.chapter) === Number(chapterNum);
    });
  }

  function getTaskById(taskId) {
    return (
      getAllTasks().find(function (t) {
        return t.id === taskId;
      }) || null
    );
  }

  function syncArchiveAndNotes() {
    if (!state || !global.DGArchive) return;

    const allDocIds = new Set(state.unlockedDocs || []);
    const completedUpTo = Math.max(
      Number(state.currentChapter || 1),
      Math.max.apply(null, [1].concat(state.completedChapters || []))
    );

    for (let chNum = 1; chNum <= completedUpTo; chNum += 1) {
      const ch = getChapterByNumber(chNum);
      if (ch && Array.isArray(ch.unlockDocs)) {
        ch.unlockDocs.forEach(function (id) {
          if (id) allDocIds.add(id);
        });
      }
    }

    Object.keys(state.taskRecords || {}).forEach(function (tId) {
      const task = getTaskById(tId);
      const rec = state.taskRecords[tId];
      if (task && rec && rec.completed) {
        if (Array.isArray(task.unlockDocs)) {
          task.unlockDocs.forEach(function (id) {
            if (id) allDocIds.add(id);
          });
        }
        if (rec.selectedOptionId && Array.isArray(task.options)) {
          const opt = task.options.find(function (o) {
            return o.id === rec.selectedOptionId;
          });
          if (opt && Array.isArray(opt.unlockDocs)) {
            opt.unlockDocs.forEach(function (id) {
              if (id) allDocIds.add(id);
            });
          }
        }
      }
    });

    state.unlockedDocs = Array.from(allDocIds);
    global.DGArchive.setUnlockedDocuments(state.unlockedDocs);
    global.DGArchive.setNotesContent(state.notes || '');
  }

  function persistState() {
    if (!state) return;
    state.totalScore = global.DGScoring.recalculateTotalScore(getAllTasks(), state.taskRecords);
    state = global.DGStorage.saveActiveCampaign(state);
    updateHUD();
  }

  function saveNotes(notesText) {
    if (!state) return;
    state.notes = typeof notesText === 'string' ? notesText : '';
    persistState();
  }

  function unlockItemsForChapter(chapterNum) {
    if (!state) return false;
    const ch = getChapterByNumber(chapterNum);
    if (!ch) return false;

    let newlyUnlocked = false;
    const docSet = new Set(state.unlockedDocs || []);
    (ch.unlockDocs || []).forEach(function (docId) {
      if (!docSet.has(docId)) {
        docSet.add(docId);
        newlyUnlocked = true;
      }
    });
    state.unlockedDocs = Array.from(docSet);

    const instSet = new Set(state.unlockedInstitutions || []);
    (ch.unlockInstitutions || []).forEach(function (instId) {
      if (!instSet.has(instId)) {
        instSet.add(instId);
        newlyUnlocked = true;
      }
    });
    state.unlockedInstitutions = Array.from(instSet);

    return newlyUnlocked;
  }

  function unlockDocIds(docIds) {
    if (!state || !Array.isArray(docIds) || docIds.length === 0) return false;
    const docSet = new Set(state.unlockedDocs || []);
    let added = false;
    docIds.forEach(function (id) {
      if (id && !docSet.has(id)) {
        docSet.add(id);
        added = true;
      }
    });
    state.unlockedDocs = Array.from(docSet);
    return added;
  }

  function startNewCampaign(studentName, difficulty) {
    const mode = difficulty === 'hard' ? 'hard' : 'easy';
    applyDifficulty(mode);

    const ch1 = getChapterByNumber(1);
    const initialDocs = ch1 && Array.isArray(ch1.unlockDocs) ? ch1.unlockDocs.slice() : [];
    const initialInst = ch1 && Array.isArray(ch1.unlockInstitutions) ? ch1.unlockInstitutions.slice() : [];

    state = global.DGStorage.createNewCampaignState(studentName, initialDocs, initialInst);
    state.difficulty = mode;
    state.notes = state.notes || '';
    state = global.DGStorage.saveActiveCampaign(state);
    draftSelections = {};
    selectedTaskIdInChapter = null;

    syncArchiveAndNotes();
  }

  function resumeCampaign(loadedState) {
    state = loadedState;
    const savedMode = state && state.difficulty === 'hard' ? 'hard' : 'easy';
    state.difficulty = savedMode;
    applyDifficulty(savedMode);

    state.notes = typeof state.notes === 'string' ? state.notes : '';
    draftSelections = {};
    selectedTaskIdInChapter = null;
    unlockItemsForChapter(state.currentChapter);

    persistState();
    syncArchiveAndNotes();
  }

  function isViewingReadOnly() {
    if (!state) return false;
    return Number(state.viewingChapter) < Number(state.currentChapter);
  }

  function resolveDisplayedTask(chapterNum) {
    const chTasks = getTasksForChapter(chapterNum);
    if (chTasks.length === 0) return null;

    if (selectedTaskIdInChapter) {
      const explicit = chTasks.find(function (t) {
        return t.id === selectedTaskIdInChapter;
      });
      if (explicit) return explicit;
    }

    const firstIncomplete = chTasks.find(function (t) {
      const rec = state.taskRecords && state.taskRecords[t.id];
      return !rec || !rec.completed;
    });

    if (firstIncomplete) {
      selectedTaskIdInChapter = firstIncomplete.id;
      return firstIncomplete;
    }

    const lastTask = chTasks[chTasks.length - 1];
    selectedTaskIdInChapter = lastTask.id;
    return lastTask;
  }

  function areAllTasksInChapterCompleted(chapterNum) {
    const chTasks = getTasksForChapter(chapterNum);
    if (chTasks.length === 0) return true;
    return chTasks.every(function (t) {
      const rec = state.taskRecords && state.taskRecords[t.id];
      return Boolean(rec && rec.completed);
    });
  }

  function updateHUD() {
    if (!state) return;

    const viewedChapter = getChapterByNumber(state.viewingChapter);
    const titleEl = document.getElementById('hud-case-title');
    if (titleEl && viewedChapter) {
      const diffTag = state.difficulty === 'hard' ? ' · Rozšířená' : ' · Základní';
      titleEl.textContent = 'Kapitola ' + viewedChapter.number + ': ' + viewedChapter.shortTitle + diffTag;
    }

    const scoreEl = document.getElementById('hud-score');
    if (scoreEl) {
      scoreEl.textContent = state.totalScore + ' b.';
    }

    const stepperEl = document.getElementById('hud-chapter-progress');
    if (stepperEl) {
      const completedSet = new Set(state.completedChapters || []);
      stepperEl.innerHTML = getAllChapters()
        .map(function (ch) {
          const num = Number(ch.number);
          const isDone = completedSet.has(num);
          const isCurrent = num === Number(state.currentChapter);
          const isViewing = num === Number(state.viewingChapter);
          const isAccessible = isDone || isCurrent;

          let cls = 'chapter-pill';
          if (isDone) cls += ' chapter-pill--done';
          if (isCurrent) cls += ' chapter-pill--active';
          if (isViewing) cls += ' chapter-pill--viewing';

          return `
            <button
              type="button"
              class="${cls}"
              data-switch-chapter="${num}"
              ${isAccessible ? '' : 'disabled'}
              title="Kapitola ${num}: ${escapeHTML(ch.title)}"
            >
              Kap. ${num}${isDone ? ' ✓' : ''}
            </button>
          `;
        })
        .join('');
    }
  }

  function switchViewingChapter(chapterNum) {
    if (!state) return;
    const num = Number(chapterNum);
    const completedSet = new Set(state.completedChapters || []);
    if (num !== Number(state.currentChapter) && !completedSet.has(num)) {
      return;
    }
    state.viewingChapter = num;
    selectedTaskIdInChapter = null;
    persistState();
    renderWorkspace();
  }

  function renderWorkspace() {
    if (!state) return;
    updateHUD();

    const readOnly = isViewingReadOnly();
    const readonlyBanner = document.getElementById('readonly-banner');
    if (readonlyBanner) {
      readonlyBanner.classList.toggle('hidden', !readOnly);
    }

    const chapter = getChapterByNumber(state.viewingChapter);
    if (!chapter) return;

    renderCaseNarrative(chapter);

    const activeTask = resolveDisplayedTask(chapter.number);
    renderTaskSection(chapter, activeTask, readOnly);
    renderHintsSection(activeTask, readOnly);

    syncArchiveAndNotes();
  }

  function renderCaseNarrative(chapter) {
    const box = document.getElementById('case-narrative-box');
    if (!box) return;

    const factsHTML = (chapter.factsParagraphs || [])
      .map(function (p) {
        return `<p>${p}</p>`;
      })
      .join('');

    const dispatchesHTML = (chapter.dispatches || [])
      .map(function (d) {
        return `
          <div class="team-dispatch anim-message-in">
            <span class="team-dispatch__sender">${escapeHTML(d.sender)}</span>
            <div>${d.html || escapeHTML(d.text || '')}</div>
          </div>
        `;
      })
      .join('');

    const activeConsequences = (chapter.consequenceNotes || []).filter(function (note) {
      return state.branchFlags && state.branchFlags[note.flagKey] === note.flagValue;
    });

    const consequencesHTML = activeConsequences
      .map(function (note) {
        return `
          <div class="consequence-box anim-message-in">
            <strong>Dopad předchozího rozhodnutí DG COMP:</strong> ${escapeHTML(note.text)}
          </div>
        `;
      })
      .join('');

    box.innerHTML = `
      <header class="case-header">
        <span class="badge badge--navy">SPIS KAPITOLY ${chapter.number} Z 6 · ${escapeHTML(chapter.legalFocus)}</span>
        <h2 class="case-header__title">${escapeHTML(chapter.title)}</h2>
        <p class="case-header__subtitle">${escapeHTML(chapter.subtitle)}</p>
      </header>
      <div class="case-facts">
        ${factsHTML}
      </div>
      ${dispatchesHTML}
      ${consequencesHTML}
    `;
  }

  function getTaskTypeLabel(type) {
    if (type === 'type_a') return 'Úloha typu A · Právní kvalifikace';
    if (type === 'type_b') return 'Úloha typu B · Vyšetřovací postup';
    if (type === 'type_c') return 'Úloha typu C · Strategické rozhodnutí';
    if (type === 'sorting') return 'Závěrečná syntéza · Třídění důkazního materiálu';
    if (type === 'matching') return 'Závěrečná syntéza · Právní kvalifikace skutkových linií';
    if (type === 'opinion_builder') return 'Závěrečná syntéza · Sestavení struktury rozhodnutí DG COMP';
    return 'Rozhodovací úloha';
  }

  function renderTaskSection(chapter, task, readOnly) {
    const container = document.getElementById('task-container');
    if (!container) return;

    const chTasks = getTasksForChapter(chapter.number);
    const taskTabsHTML = chTasks
      .map(function (t) {
        const rec = state.taskRecords && state.taskRecords[t.id];
        const isDone = Boolean(rec && rec.completed);
        const isSelected = task && t.id === task.id;
        return `
          <button
            type="button"
            class="btn btn--xs ${isSelected ? 'btn--primary' : isDone ? 'btn--secondary' : 'btn--ghost'}"
            data-select-subtask="${escapeHTML(t.id)}"
          >
            ${escapeHTML(t.code)}${isDone ? ' ✓' : ''}
          </button>
        `;
      })
      .join('');

    if (!task) {
      container.innerHTML = '<p>V této kapitole nejsou definovány žádné úlohy.</p>';
      return;
    }

    const rec = (state.taskRecords && state.taskRecords[task.id]) || null;
    const isCompleted = Boolean(rec && rec.completed);
    const isLockedUI = readOnly || isCompleted;

    let bodyHTML = '';

    if (task.type === 'type_a' || task.type === 'type_b' || task.type === 'type_c') {
      bodyHTML = renderMultipleChoiceBody(task, rec, isLockedUI);
    } else if (task.type === 'sorting') {
      bodyHTML = renderSortingBody(task, rec, isLockedUI);
    } else if (task.type === 'matching') {
      bodyHTML = renderMatchingBody(task, rec, isLockedUI);
    } else if (task.type === 'opinion_builder') {
      bodyHTML = renderOpinionBuilderBody(task, rec, isLockedUI);
    }

    const feedbackHTML = renderTaskFeedback(task, rec);
    const footerHTML = renderTaskFooter(chapter, task, rec, readOnly);

    container.innerHTML = `
      <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.85rem;padding-bottom:0.65rem;border-bottom:1px solid var(--color-border);">
        <span style="font-size:0.8rem;font-weight:700;color:var(--color-text-muted);align-self:center;margin-right:0.35rem;">Úlohy spisu:</span>
        ${taskTabsHTML}
      </div>

      <div class="task-header">
        <span class="badge badge--blue">${escapeHTML(getTaskTypeLabel(task.type))}</span>
        <span class="badge badge--gold">Hodnocení: až ${task.maxPoints} b.</span>
      </div>

      <h3 class="task-title">${escapeHTML(task.code)}: ${escapeHTML(task.title)}</h3>
      <p class="task-prompt">${task.promptHtml || escapeHTML(task.prompt || '')}</p>

      ${bodyHTML}
      ${feedbackHTML}
      ${footerHTML}
    `;
  }

  function renderMultipleChoiceBody(task, rec, isLockedUI) {
    const currentDraft = draftSelections[task.id] || (rec && rec.selectedOptionId) || null;
    const wrongAttempts = (rec && rec.wrongOptionIds) || [];

    const optionsHTML = (task.options || [])
      .map(function (opt) {
        let extraClass = '';
        if (rec && rec.completed) {
          if (task.type === 'type_a') {
            if (opt.id === task.correctOptionId) extraClass = ' option-card--correct';
            else if (wrongAttempts.includes(opt.id)) extraClass = ' option-card--wrong';
          } else if (opt.id === rec.selectedOptionId) {
            extraClass = (opt.scoreMultiplier || 0) >= 0.99 ? ' option-card--correct' : ' option-card--selected';
          }
        } else {
          if (wrongAttempts.includes(opt.id)) {
            extraClass = ' option-card--wrong';
          }
          if (currentDraft === opt.id) {
            extraClass += ' option-card--selected';
          }
        }

        const isOptionDisabled = isLockedUI || (task.type === 'type_a' && wrongAttempts.includes(opt.id));

        return `
          <button
            type="button"
            class="option-card${extraClass}"
            data-choose-option="${escapeHTML(opt.id)}"
            data-task-id="${escapeHTML(task.id)}"
            ${isOptionDisabled ? 'disabled' : ''}
          >
            <span class="option-card__key">${escapeHTML(opt.key)}</span>
            <span>${escapeHTML(opt.text)}</span>
          </button>
        `;
      })
      .join('');

    return `<div class="options-list">${optionsHTML}</div>`;
  }

  function renderSortingBody(task, rec, isLockedUI) {
    const currentMap =
      (rec && rec.completed && rec.answers) ||
      draftSelections[task.id] ||
      {};

    const categories = task.categories || [];
    const rowsHTML = (task.items || [])
      .map(function (item) {
        const chosenVal = currentMap[item.id] || '';
        const optionsHTML = categories
          .map(function (cat) {
            const sel = chosenVal === cat.id ? 'selected' : '';
            return `<option value="${escapeHTML(cat.id)}" ${sel}>${escapeHTML(cat.label)}</option>`;
          })
          .join('');

        let statusBadge = '';
        if (rec && rec.completed) {
          const isOk = chosenVal === item.correctCategory;
          statusBadge = isOk
            ? '<span class="badge badge--blue">Správně zařazeno</span>'
            : '<span class="badge badge--gold">Správně: ' +
              escapeHTML(
                (
                  categories.find(function (c) {
                    return c.id === item.correctCategory;
                  }) || {}
                ).label || ''
              ) +
              '</span>';
        }

        return `
          <div class="sorting-row">
            <div style="display:flex;justify-content:space-between;gap:0.5rem;align-items:center;flex-wrap:wrap;">
              <strong>${escapeHTML(item.code)}</strong>
              ${statusBadge}
            </div>
            <div class="sorting-row__text">${escapeHTML(item.text)}</div>
            <select
              class="sorting-row__select"
              data-sort-item="${escapeHTML(item.id)}"
              data-task-id="${escapeHTML(task.id)}"
              ${isLockedUI ? 'disabled' : ''}
            >
              <option value="">— Vyberte kategorii —</option>
              ${optionsHTML}
            </select>
          </div>
        `;
      })
      .join('');

    return `<div class="sorting-grid">${rowsHTML}</div>`;
  }

  function renderMatchingBody(task, rec, isLockedUI) {
    const currentMap =
      (rec && rec.completed && rec.answers) ||
      draftSelections[task.id] ||
      {};

    const choices = task.choices || [];
    const rowsHTML = (task.lines || [])
      .map(function (line) {
        const chosenVal = currentMap[line.id] || '';
        const optionsHTML = choices
          .map(function (ch) {
            const sel = chosenVal === ch.id ? 'selected' : '';
            return `<option value="${escapeHTML(ch.id)}" ${sel}>${escapeHTML(ch.label)}</option>`;
          })
          .join('');

        let statusBadge = '';
        if (rec && rec.completed) {
          const isOk = chosenVal === line.correctOption;
          statusBadge = isOk
            ? '<span class="badge badge--blue">Správná kvalifikace</span>'
            : '<span class="badge badge--gold">Správně: ' +
              escapeHTML(
                (
                  choices.find(function (c) {
                    return c.id === line.correctOption;
                  }) || {}
                ).label || ''
              ) +
              '</span>';
        }

        return `
          <div class="matching-row">
            <div style="display:flex;justify-content:space-between;gap:0.5rem;align-items:center;flex-wrap:wrap;">
              <strong>${escapeHTML(line.title)}</strong>
              ${statusBadge}
            </div>
            <div class="matching-row__text">${escapeHTML(line.description)}</div>
            <select
              class="sorting-row__select"
              data-match-line="${escapeHTML(line.id)}"
              data-task-id="${escapeHTML(task.id)}"
              ${isLockedUI ? 'disabled' : ''}
            >
              <option value="">— Zvolte právní kvalifikaci SFEU —</option>
              ${optionsHTML}
            </select>
          </div>
        `;
      })
      .join('');

    return `<div class="matching-grid">${rowsHTML}</div>`;
  }

  function hashBlockKey(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function formatOpinionBlockText(rawText, revealStructure) {
    let cleaned = String(rawText || '').replace(/^\s*\[CHYBNÝ BLOK\]\s*/i, '');
    if (!revealStructure) {
      cleaned = cleaned.replace(/^\s*[IVXLCDM]+\.\s+/, '');
    }
    return cleaned;
  }

  function renderOpinionBuilderBody(task, rec, isLockedUI) {
    const allBlocks = task.blocks || [];
    const isCompleted = Boolean(rec && rec.completed);
    const selectedIds =
      (isCompleted && Array.isArray(rec.selectedBlockIds) && rec.selectedBlockIds) ||
      (Array.isArray(draftSelections[task.id]) ? draftSelections[task.id] : []);

    const availableBlocks = allBlocks
      .filter(function (b) {
        return !selectedIds.includes(b.id);
      })
      .slice()
      .sort(function (a, b) {
        return hashBlockKey(task.id + ':' + a.id) - hashBlockKey(task.id + ':' + b.id);
      });

    const poolHTML =
      availableBlocks.length === 0
        ? '<p style="font-size:0.85rem;color:#64748b;margin:0;">Všechny navržené bloky byly přesunuty do osnovy stanoviska.</p>'
        : availableBlocks
            .map(function (b) {
              const displayText = formatOpinionBlockText(b.text, isCompleted);
              return `
                <div class="block-item">
                  <span>${escapeHTML(displayText)}</span>
                  ${
                    isLockedUI
                      ? ''
                      : `<button type="button" class="btn btn--xs btn--primary" data-opinion-add="${escapeHTML(b.id)}" data-task-id="${escapeHTML(task.id)}">+ Zařadit</button>`
                  }
                </div>
              `;
            })
            .join('');

    const selectedHTML =
      selectedIds.length === 0
        ? '<p style="font-size:0.85rem;color:#64748b;margin:0;">Zatím jste nezařadil(a) žádný odstavec stanoviska. Vyberte relevantní právní bloky výše a seřaďte je do logické struktury rozhodnutí Komise.</p>'
        : selectedIds
            .map(function (id, index) {
              const blk = allBlocks.find(function (b) {
                return b.id === id;
              });
              if (!blk) return '';

              let tagHTML = '';
              if (isCompleted) {
                tagHTML = blk.required
                  ? '<span class="badge badge--blue">Správný blok (pořadí #' + blk.order + ')</span> '
                  : '<span class="badge badge--gold">Chybný / právně neudržitelný blok</span> ';
              }

              const displayText = formatOpinionBlockText(blk.text, isCompleted);

              return `
                <div class="block-item">
                  <div>
                    <strong>${index + 1}.</strong> ${tagHTML}
                    <span>${escapeHTML(displayText)}</span>
                  </div>
                  ${
                    isLockedUI
                      ? ''
                      : `
                    <div class="block-item__controls">
                      <button type="button" class="btn btn--xs btn--secondary" data-opinion-up="${index}" data-task-id="${escapeHTML(task.id)}" ${index === 0 ? 'disabled' : ''} title="Posunout výše">↑</button>
                      <button type="button" class="btn btn--xs btn--secondary" data-opinion-down="${index}" data-task-id="${escapeHTML(task.id)}" ${index === selectedIds.length - 1 ? 'disabled' : ''} title="Posunout níže">↓</button>
                      <button type="button" class="btn btn--xs btn--danger" data-opinion-remove="${escapeHTML(blk.id)}" data-task-id="${escapeHTML(task.id)}" title="Odebrat">✕</button>
                    </div>
                  `
                  }
                </div>
              `;
            })
            .join('');

    return `
      <div class="opinion-builder">
        <div class="opinion-pool">
          <h4>Dostupné právní a skutkové odstavce (vyberte 11 právně správných, vylučte 3 chybné):</h4>
          ${poolHTML}
        </div>
        <div class="opinion-selected">
          <h4>Návrh výroku a odůvodnění rozhodnutí Komise (${selectedIds.length} vybraných bloků):</h4>
          ${selectedHTML}
        </div>
      </div>
    `;
  }

  function renderTaskFeedback(task, rec) {
    if (!rec) return '';

    if (task.type === 'type_a' && !rec.completed && rec.lastWrongOptionId) {
      const wrongOpt = (task.options || []).find(function (o) {
        return o.id === rec.lastWrongOptionId;
      });
      return `
        <div class="feedback-banner feedback-banner--error anim-message-in" role="alert">
          <span class="feedback-banner__title">Právní námitka přezkumné komise – pokus č. ${rec.attempts}</span>
          <p style="margin:0 0 0.4rem;">${escapeHTML((wrongOpt && wrongOpt.feedback) || 'Zvolená právní kvalifikace neodpovídá skutkovému stavu a judikatuře SDEU.')}</p>
          <p style="margin:0;font-weight:600;">Zvolte prosím opravenou právní kvalifikaci.</p>
        </div>
      `;
    }

    if (!rec.completed) return '';

    const earned = global.DGScoring.evaluateTaskRecord(task, rec);
    let specificFeedback = task.legalExplanation || '';

    if ((task.type === 'type_b' || task.type === 'type_c') && rec.selectedOptionId) {
      const chosenOpt = (task.options || []).find(function (o) {
        return o.id === rec.selectedOptionId;
      });
      if (chosenOpt && chosenOpt.feedback) {
        specificFeedback = chosenOpt.feedback + ' ' + specificFeedback;
      }
    }

    const citationsStr = Array.isArray(task.citations) && task.citations.length > 0
      ? task.citations.join(' · ')
      : '';

    return `
      <div class="feedback-banner feedback-banner--success anim-message-in" role="status">
        <span class="feedback-banner__title">Úloha uzavřena · Získáno ${earned} z ${task.maxPoints} bodů</span>
        <p style="margin:0;">${escapeHTML(specificFeedback)}</p>
        ${citationsStr ? `<div class="feedback-banner__citations">Právní opora: ${escapeHTML(citationsStr)}</div>` : ''}
      </div>
    `;
  }

  function renderTaskFooter(chapter, task, rec, readOnly) {
    const isCompleted = Boolean(rec && rec.completed);

    if (readOnly) {
      return `
        <div class="task-footer">
          <span style="font-size:0.84rem;color:var(--color-text-muted);">Uzavřený záznam z Kapitoly ${chapter.number}.</span>
          <button type="button" class="btn btn--sm btn--primary" data-return-current="1">
            Přejít na aktivní Kapitolu ${state.currentChapter}
          </button>
        </div>
      `;
    }

    if (!isCompleted) {
      return `
        <div class="task-footer">
          <span style="font-size:0.83rem;color:var(--color-text-muted);">
            Ověřte své závěry v archivu DG COMP v pravém panelu.
          </span>
          <button type="button" class="btn btn--primary" data-submit-task="${escapeHTML(task.id)}">
            Potvrdit a odevzdat rozhodnutí
          </button>
        </div>
      `;
    }

    const chTasks = getTasksForChapter(chapter.number);
    const nextIncomplete = chTasks.find(function (t) {
      const r = state.taskRecords && state.taskRecords[t.id];
      return !r || !r.completed;
    });

    if (nextIncomplete) {
      return `
        <div class="task-footer">
          <span style="font-size:0.85rem;color:var(--color-success-text);font-weight:600;">
            Krok dokončen. Pokračujte na navazující úlohu spisu.
          </span>
          <button type="button" class="btn btn--gold" data-select-subtask="${escapeHTML(nextIncomplete.id)}">
            Pokračovat na ${escapeHTML(nextIncomplete.code)} →
          </button>
        </div>
      `;
    }

    if (Number(chapter.number) < 6) {
      return `
        <div class="task-footer">
          <span style="font-size:0.86rem;color:var(--color-success-text);font-weight:700;">
            Všechny úlohy Kapitoly ${chapter.number} byly uzavřeny.
          </span>
          <button type="button" class="btn btn--gold" data-advance-chapter="${Number(chapter.number) + 1}">
            Uzavřít Kapitolu ${chapter.number} a otevřít Kapitolu ${Number(chapter.number) + 1} →
          </button>
        </div>
      `;
    }

    return `
      <div class="task-footer">
        <span style="font-size:0.86rem;color:var(--color-success-text);font-weight:700;">
          Závěrečný spis Kapitoly 6 je kompletní.
        </span>
        <button type="button" class="btn btn--gold" data-finish-campaign="1">
          Dokončit kampaň a vystavit akademický posudek
        </button>
      </div>
    `;
  }

  function renderHintsSection(task, readOnly) {
    const btnHint = document.getElementById('btn-request-hint');
    const listEl = document.getElementById('hints-list');
    if (!btnHint || !listEl) return;

    if (!task) {
      btnHint.disabled = true;
      btnHint.textContent = 'Vyžádat nápovědu (0/0)';
      listEl.innerHTML = '';
      return;
    }

    const hints = Array.isArray(task.hints) ? task.hints : [];
    const usedCount = Number((state.hintsUsed && state.hintsUsed[task.id]) || 0);
    const rec = state.taskRecords && state.taskRecords[task.id];
    const isTaskDone = Boolean(rec && rec.completed);

    btnHint.textContent = 'Vyžádat nápovědu (' + usedCount + '/' + hints.length + ')';
    btnHint.disabled = readOnly || isTaskDone || usedCount >= hints.length;

    if (usedCount === 0) {
      listEl.innerHTML = `
        <p style="margin:0;font-size:0.84rem;color:var(--color-text-muted);">
          Zatím nebyla vyžádána žádná konzultace pro úlohu ${escapeHTML(task.code)}.
        </p>
      `;
      return;
    }

    const levelTitles = [
      'Stupeň 1 · Obecné metodické nasměrování',
      'Stupeň 2 · Odkaz na relevantní ustanovení a judikaturu',
      'Stupeň 3 · Konkrétní aplikační vodítko ke skutkovému stavu'
    ];

    listEl.innerHTML = hints
      .slice(0, usedCount)
      .map(function (hintText, idx) {
        return `
          <div class="hint-card anim-message-in">
            <span class="hint-card__level">${escapeHTML(levelTitles[idx] || 'Konzultace #' + (idx + 1))}</span>
            <div>${escapeHTML(hintText)}</div>
          </div>
        `;
      })
      .join('');
  }

  function requestNextHint() {
    if (!state || isViewingReadOnly()) return;
    const task = resolveDisplayedTask(state.viewingChapter);
    if (!task) return;

    const hints = Array.isArray(task.hints) ? task.hints : [];
    const currentCount = Number((state.hintsUsed && state.hintsUsed[task.id]) || 0);
    if (currentCount >= hints.length) return;

    state.hintsUsed[task.id] = currentCount + 1;
    persistState();

    if (global.DGAudio) {
      global.DGAudio.playMessage();
    }
    renderHintsSection(task, false);
  }

  function submitTask(taskId) {
    if (!state || isViewingReadOnly()) return;
    const task = getTaskById(taskId);
    if (!task) return;

    const existingRec = (state.taskRecords && state.taskRecords[task.id]) || {
      attempts: 0,
      wrongOptionIds: [],
      completed: false,
      solvedCorrectly: false
    };

    if (existingRec.completed) return;

    if (task.type === 'type_a' || task.type === 'type_b' || task.type === 'type_c') {
      const chosenId = draftSelections[task.id];
      if (!chosenId) {
        alert('Před odevzdáním rozhodnutí vyberte prosím jednu z uvedených možností.');
        return;
      }

      const chosenOption = (task.options || []).find(function (o) {
        return o.id === chosenId;
      });
      if (!chosenOption) return;

      existingRec.attempts = (Number(existingRec.attempts) || 0) + 1;
      if (!existingRec.firstChoiceId) {
        existingRec.firstChoiceId = chosenId;
      }
      existingRec.selectedOptionId = chosenId;

      if (task.type === 'type_a') {
        if (chosenId === task.correctOptionId) {
          existingRec.solvedCorrectly = true;
          existingRec.completed = true;
          existingRec.lastWrongOptionId = null;
          if (task.unlockDocs) unlockDocIds(task.unlockDocs);
          if (global.DGAudio) global.DGAudio.playConfirm();
        } else {
          existingRec.lastWrongOptionId = chosenId;
          if (!existingRec.wrongOptionIds.includes(chosenId)) {
            existingRec.wrongOptionIds.push(chosenId);
          }
          delete draftSelections[task.id];
          if (global.DGAudio) global.DGAudio.playMessage();
        }
      } else {
        existingRec.solvedCorrectly = (chosenOption.scoreMultiplier || 0) >= 0.99;
        existingRec.completed = true;

        if (chosenOption.branchFlag && chosenOption.branchValue !== undefined) {
          state.branchFlags[chosenOption.branchFlag] = chosenOption.branchValue;
        }
        let unlockedAny = false;
        if (task.unlockDocs && unlockDocIds(task.unlockDocs)) unlockedAny = true;
        if (chosenOption.unlockDocs && unlockDocIds(chosenOption.unlockDocs)) unlockedAny = true;

        if (global.DGAudio) {
          if (unlockedAny) global.DGAudio.playUnlock();
          else global.DGAudio.playConfirm();
        }
      }

      state.taskRecords[task.id] = existingRec;
      persistState();
      renderWorkspace();
      return;
    }

    if (task.type === 'sorting') {
      const answers = draftSelections[task.id] || {};
      const items = task.items || [];
      const allAnswered = items.every(function (it) {
        return Boolean(answers[it.id]);
      });
      if (!allAnswered) {
        alert('Zařaďte prosím všechny položky do příslušných kategorií před odevzdáním.');
        return;
      }
      state.taskRecords[task.id] = {
        completed: true,
        answers: Object.assign({}, answers)
      };
      if (task.unlockDocs) unlockDocIds(task.unlockDocs);
      if (global.DGAudio) global.DGAudio.playConfirm();
      persistState();
      renderWorkspace();
      return;
    }

    if (task.type === 'matching') {
      const answers = draftSelections[task.id] || {};
      const lines = task.lines || [];
      const allAnswered = lines.every(function (ln) {
        return Boolean(answers[ln.id]);
      });
      if (!allAnswered) {
        alert('Přiřaďte prosím právní kvalifikaci ke všem čtyřem skutkovým liniím.');
        return;
      }
      state.taskRecords[task.id] = {
        completed: true,
        answers: Object.assign({}, answers)
      };
      if (task.unlockDocs) unlockDocIds(task.unlockDocs);
      if (global.DGAudio) global.DGAudio.playConfirm();
      persistState();
      renderWorkspace();
      return;
    }

    if (task.type === 'opinion_builder') {
      const selectedIds = Array.isArray(draftSelections[task.id]) ? draftSelections[task.id] : [];
      if (selectedIds.length < 5) {
        alert('Zařaďte prosím do osnovy rozhodnutí relevantní právní a skutkové bloky (cílový rozsah je 11 bloků).');
        return;
      }
      state.taskRecords[task.id] = {
        completed: true,
        selectedBlockIds: selectedIds.slice()
      };
      if (task.unlockDocs) unlockDocIds(task.unlockDocs);
      if (global.DGAudio) global.DGAudio.playConfirm();
      persistState();
      renderWorkspace();
    }
  }

  function advanceToChapter(nextChapterNum) {
    if (!state) return;
    const currentNum = Number(state.currentChapter);
    if (!areAllTasksInChapterCompleted(currentNum)) return;

    const completedSet = new Set(state.completedChapters || []);
    completedSet.add(currentNum);
    state.completedChapters = Array.from(completedSet).sort(function (a, b) {
      return a - b;
    });

    const targetNum = Math.min(6, Number(nextChapterNum));
    state.currentChapter = targetNum;
    state.viewingChapter = targetNum;
    selectedTaskIdInChapter = null;

    unlockItemsForChapter(targetNum);
    persistState();

    if (global.DGAudio) {
      global.DGAudio.playPhaseComplete();
    }

    const leftPane = document.getElementById('pane-left');
    if (leftPane) leftPane.scrollTop = 0;

    renderWorkspace();
  }

  function finishCampaign() {
    if (!state) return;
    if (!areAllTasksInChapterCompleted(6)) return;

    const completedSet = new Set(state.completedChapters || []);
    completedSet.add(6);
    state.completedChapters = Array.from(completedSet).sort(function (a, b) {
      return a - b;
    });
    state.status = 'completed';

    const completedAtIso = new Date().toISOString();
    const assessmentData = global.DGAssessment.buildAssessmentData(
      state,
      getAllTasks(),
      rubricsData,
      completedAtIso
    );

    global.DGStorage.appendHistoryEntry({
      runId: state.runId,
      studentName: state.studentName,
      difficulty: state.difficulty || 'easy',
      completedAt: completedAtIso,
      totalPercent: assessmentData.profile.totalPercent,
      gradeLetter: assessmentData.profile.grade.letter,
      gradeLabel: assessmentData.profile.grade.label
    });

    global.DGStorage.clearActiveCampaign();
    state = null;

    if (global.DGAudio) {
      global.DGAudio.playPhaseComplete();
    }

    if (onCampaignCompletedCallback) {
      onCampaignCompletedCallback(assessmentData);
    }
  }

  function bindEvents() {
    const workspaceEl = document.getElementById('screen-workspace');
    if (!workspaceEl) return;

    workspaceEl.addEventListener('click', function (e) {
      const chapterPill = e.target.closest('[data-switch-chapter]');
      if (chapterPill && !chapterPill.disabled) {
        switchViewingChapter(chapterPill.getAttribute('data-switch-chapter'));
        return;
      }

      if (e.target.closest('#btn-return-active-chapter') || e.target.closest('[data-return-current]')) {
        if (state) {
          switchViewingChapter(state.currentChapter);
        }
        return;
      }

      const subTaskBtn = e.target.closest('[data-select-subtask]');
      if (subTaskBtn) {
        selectedTaskIdInChapter = subTaskBtn.getAttribute('data-select-subtask');
        renderWorkspace();
        return;
      }

      const optBtn = e.target.closest('[data-choose-option]');
      if (optBtn && !optBtn.disabled) {
        const tId = optBtn.getAttribute('data-task-id');
        const optId = optBtn.getAttribute('data-choose-option');
        draftSelections[tId] = optId;
        renderWorkspace();
        return;
      }

      const addBlkBtn = e.target.closest('[data-opinion-add]');
      if (addBlkBtn) {
        const tId = addBlkBtn.getAttribute('data-task-id');
        const bId = addBlkBtn.getAttribute('data-opinion-add');
        const arr = Array.isArray(draftSelections[tId]) ? draftSelections[tId].slice() : [];
        if (!arr.includes(bId)) arr.push(bId);
        draftSelections[tId] = arr;
        renderWorkspace();
        return;
      }

      const remBlkBtn = e.target.closest('[data-opinion-remove]');
      if (remBlkBtn) {
        const tId = remBlkBtn.getAttribute('data-task-id');
        const bId = remBlkBtn.getAttribute('data-opinion-remove');
        const arr = Array.isArray(draftSelections[tId]) ? draftSelections[tId].slice() : [];
        draftSelections[tId] = arr.filter(function (id) {
          return id !== bId;
        });
        renderWorkspace();
        return;
      }

      const upBlkBtn = e.target.closest('[data-opinion-up]');
      if (upBlkBtn && !upBlkBtn.disabled) {
        const tId = upBlkBtn.getAttribute('data-task-id');
        const idx = Number(upBlkBtn.getAttribute('data-opinion-up'));
        const arr = Array.isArray(draftSelections[tId]) ? draftSelections[tId].slice() : [];
        if (idx > 0 && idx < arr.length) {
          const tmp = arr[idx - 1];
          arr[idx - 1] = arr[idx];
          arr[idx] = tmp;
          draftSelections[tId] = arr;
          renderWorkspace();
        }
        return;
      }

      const downBlkBtn = e.target.closest('[data-opinion-down]');
      if (downBlkBtn && !downBlkBtn.disabled) {
        const tId = downBlkBtn.getAttribute('data-task-id');
        const idx = Number(downBlkBtn.getAttribute('data-opinion-down'));
        const arr = Array.isArray(draftSelections[tId]) ? draftSelections[tId].slice() : [];
        if (idx >= 0 && idx < arr.length - 1) {
          const tmp = arr[idx + 1];
          arr[idx + 1] = arr[idx];
          arr[idx] = tmp;
          draftSelections[tId] = arr;
          renderWorkspace();
        }
        return;
      }

      const submitBtn = e.target.closest('[data-submit-task]');
      if (submitBtn) {
        submitTask(submitBtn.getAttribute('data-submit-task'));
        return;
      }

      const advBtn = e.target.closest('[data-advance-chapter]');
      if (advBtn) {
        advanceToChapter(advBtn.getAttribute('data-advance-chapter'));
        return;
      }

      if (e.target.closest('[data-finish-campaign]')) {
        finishCampaign();
      }
    });

    workspaceEl.addEventListener('change', function (e) {
      const sortSel = e.target.closest('[data-sort-item]');
      if (sortSel) {
        const tId = sortSel.getAttribute('data-task-id');
        const itemId = sortSel.getAttribute('data-sort-item');
        if (!draftSelections[tId]) draftSelections[tId] = {};
        draftSelections[tId][itemId] = sortSel.value;
        return;
      }

      const matchSel = e.target.closest('[data-match-line]');
      if (matchSel) {
        const tId = matchSel.getAttribute('data-task-id');
        const lineId = matchSel.getAttribute('data-match-line');
        if (!draftSelections[tId]) draftSelections[tId] = {};
        draftSelections[tId][lineId] = matchSel.value;
      }
    });

    const btnHint = document.getElementById('btn-request-hint');
    if (btnHint) {
      btnHint.addEventListener('click', requestNextHint);
    }
  }

  global.DGGameEngine = {
    init,
    getState,
    getInstitutions,
    startNewCampaign,
    resumeCampaign,
    persistState,
    saveNotes,
    renderWorkspace,
    bindEvents
  };
})(window);
