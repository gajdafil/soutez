/**
 * DG COMP: Strážci vnitřního trhu
 * Modul bezpečné správy LocalStorage, ukládání kampaně a historie pokusů (čl. 8, 13.4)
 */
(function (global) {
  'use strict';

  const KEYS = {
    ACTIVE: 'dgcomp_strážci_v1_active_campaign',
    HISTORY: 'dgcomp_strážci_v1_history_runs',
    PREFS: 'dgcomp_strážci_v1_preferences'
  };

  const DEFAULT_PREFS = {
    fontSize: 'normal',
    muted: false,
    splitPercent: 52
  };

  function isStorageAvailable() {
    try {
      const testKey = '__dgcomp_storage_test__';
      global.localStorage.setItem(testKey, '1');
      global.localStorage.removeItem(testKey);
      return true;
    } catch (e) {
      return false;
    }
  }

  function safeParseJSON(raw, fallback) {
    if (!raw || typeof raw !== 'string') {
      return fallback;
    }
    try {
      const parsed = JSON.parse(raw);
      return parsed !== null && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function sanitizeString(value, maxLen) {
    if (typeof value !== 'string') return '';
    return value.replace(/[<>]/g, '').trim().slice(0, maxLen || 120);
  }

  /**
   * Validuje integritu stavu rozehrané kampaně (ošetření poškozených nebo nekonzistentních dat).
   */
  function validateCampaignState(state) {
    if (!state || typeof state !== 'object') return null;
    if (typeof state.runId !== 'string' || !state.runId) return null;
    if (typeof state.studentName !== 'string' || !state.studentName.trim()) return null;
    if (state.status !== 'in_progress' && state.status !== 'completed') return null;

    const currentChapter = Number(state.currentChapter);
    if (!Number.isInteger(currentChapter) || currentChapter < 1 || currentChapter > 6) {
      return null;
    }

    const viewingChapter = Number(state.viewingChapter);
    const validViewing =
      Number.isInteger(viewingChapter) && viewingChapter >= 1 && viewingChapter <= currentChapter
        ? viewingChapter
        : currentChapter;

    const completedChapters = Array.isArray(state.completedChapters)
      ? Array.from(
          new Set(
            state.completedChapters.filter(
              (c) => Number.isInteger(c) && c >= 1 && c <= 6
            )
          )
        ).sort((a, b) => a - b)
      : [];

    const taskRecords =
      state.taskRecords && typeof state.taskRecords === 'object' && !Array.isArray(state.taskRecords)
        ? state.taskRecords
        : {};

    const branchFlags =
      state.branchFlags && typeof state.branchFlags === 'object' && !Array.isArray(state.branchFlags)
        ? state.branchFlags
        : {};

    const unlockedDocs = Array.isArray(state.unlockedDocs)
      ? Array.from(new Set(state.unlockedDocs.filter((id) => typeof id === 'string')))
      : [];

    const unlockedInstitutions = Array.isArray(state.unlockedInstitutions)
      ? Array.from(new Set(state.unlockedInstitutions.filter((id) => typeof id === 'string')))
      : [];

    const highlightedDocs = Array.isArray(state.highlightedDocs)
      ? Array.from(new Set(state.highlightedDocs.filter((id) => typeof id === 'string')))
      : [];

    const openedComparisons = Array.isArray(state.openedComparisons)
      ? Array.from(new Set(state.openedComparisons.filter((id) => typeof id === 'string')))
      : [];

    const hintsUsed =
      state.hintsUsed && typeof state.hintsUsed === 'object' && !Array.isArray(state.hintsUsed)
        ? state.hintsUsed
        : {};

    const totalScore =
      typeof state.totalScore === 'number' && Number.isFinite(state.totalScore) && state.totalScore >= 0
        ? Math.round(state.totalScore * 10) / 10
        : 0;

    return {
      runId: state.runId,
      studentName: sanitizeString(state.studentName, 80),
      startedAt: typeof state.startedAt === 'string' ? state.startedAt : new Date().toISOString(),
      updatedAt: typeof state.updatedAt === 'string' ? state.updatedAt : new Date().toISOString(),
      status: state.status,
      currentChapter: currentChapter,
      viewingChapter: validViewing,
      completedChapters: completedChapters,
      taskRecords: taskRecords,
      branchFlags: branchFlags,
      unlockedDocs: unlockedDocs,
      unlockedInstitutions: unlockedInstitutions,
      highlightedDocs: highlightedDocs,
      openedComparisons: openedComparisons,
      hintsUsed: hintsUsed,
      totalScore: totalScore
    };
  }

  function loadPreferences() {
    if (!isStorageAvailable()) return Object.assign({}, DEFAULT_PREFS);
    const raw = global.localStorage.getItem(KEYS.PREFS);
    const parsed = safeParseJSON(raw, {});
    const fontSize = ['small', 'normal', 'large'].includes(parsed.fontSize)
      ? parsed.fontSize
      : DEFAULT_PREFS.fontSize;
    const muted = typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_PREFS.muted;
    const splitPercent =
      typeof parsed.splitPercent === 'number' && parsed.splitPercent >= 30 && parsed.splitPercent <= 70
        ? parsed.splitPercent
        : DEFAULT_PREFS.splitPercent;
    return { fontSize, muted, splitPercent };
  }

  function savePreferences(partialPrefs) {
    const current = loadPreferences();
    const next = Object.assign({}, current, partialPrefs);
    if (isStorageAvailable()) {
      try {
        global.localStorage.setItem(KEYS.PREFS, JSON.stringify(next));
      } catch (e) {
        // Ignorujeme chybu kvóty úložiště
      }
    }
    return next;
  }

  function createNewCampaignState(studentName, initialDocs, initialInstitutions) {
    const cleanName = sanitizeString(studentName, 80);
    const now = new Date().toISOString();
    return validateCampaignState({
      runId: 'run_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      studentName: cleanName,
      startedAt: now,
      updatedAt: now,
      status: 'in_progress',
      currentChapter: 1,
      viewingChapter: 1,
      completedChapters: [],
      taskRecords: {},
      branchFlags: {},
      unlockedDocs: Array.isArray(initialDocs) ? initialDocs : [],
      unlockedInstitutions: Array.isArray(initialInstitutions) ? initialInstitutions : [],
      highlightedDocs: [],
      openedComparisons: [],
      hintsUsed: {},
      totalScore: 0
    });
  }

  function loadActiveCampaign() {
    if (!isStorageAvailable()) return null;
    const raw = global.localStorage.getItem(KEYS.ACTIVE);
    const parsed = safeParseJSON(raw, null);
    const validated = validateCampaignState(parsed);
    if (!validated && raw) {
      // Odstranění poškozeného záznamu
      global.localStorage.removeItem(KEYS.ACTIVE);
    }
    return validated;
  }

  function saveActiveCampaign(state) {
    const validated = validateCampaignState(state);
    if (!validated) return null;
    validated.updatedAt = new Date().toISOString();
    if (isStorageAvailable()) {
      try {
        global.localStorage.setItem(KEYS.ACTIVE, JSON.stringify(validated));
      } catch (e) {
        // Ošetření selhání zápisu
      }
    }
    return validated;
  }

  function clearActiveCampaign() {
    if (isStorageAvailable()) {
      global.localStorage.removeItem(KEYS.ACTIVE);
    }
  }

  /**
   * Historie pokusů uchovává pouze základní přehled výsledků (čl. 7.6 a 8.2).
   * Úplný akademický posudek nelze z historie zpětně otevřít.
   */
  function loadHistory() {
    if (!isStorageAvailable()) return [];
    const raw = global.localStorage.getItem(KEYS.HISTORY);
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr.filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          typeof item.runId === 'string' &&
          typeof item.studentName === 'string' &&
          typeof item.completedAt === 'string'
      );
    } catch (e) {
      return [];
    }
  }

  function appendHistoryEntry(summaryEntry) {
    if (!summaryEntry || typeof summaryEntry.runId !== 'string') return loadHistory();
    const history = loadHistory().filter((item) => item.runId !== summaryEntry.runId);
    const sanitizedEntry = {
      runId: summaryEntry.runId,
      studentName: sanitizeString(summaryEntry.studentName, 80),
      completedAt: summaryEntry.completedAt || new Date().toISOString(),
      status: 'Dokončeno',
      totalPercent:
        typeof summaryEntry.totalPercent === 'number' ? Math.round(summaryEntry.totalPercent) : 0,
      gradeLetter: sanitizeString(summaryEntry.gradeLetter, 4),
      gradeLabel: sanitizeString(summaryEntry.gradeLabel, 40)
    };
    history.unshift(sanitizedEntry);
    if (isStorageAvailable()) {
      try {
        global.localStorage.setItem(KEYS.HISTORY, JSON.stringify(history));
      } catch (e) {
        // Ignorujeme chybu zápisu
      }
    }
    return history;
  }

  function deleteHistoryEntry(runId) {
    const next = loadHistory().filter((item) => item.runId !== runId);
    if (isStorageAvailable()) {
      global.localStorage.setItem(KEYS.HISTORY, JSON.stringify(next));
    }
    return next;
  }

  function clearAllHistory() {
    if (isStorageAvailable()) {
      global.localStorage.removeItem(KEYS.HISTORY);
    }
    return [];
  }

  /**
   * Vrací přehled posledního hraní pro úvodní obrazovku (čl. 8, 12.1).
   */
  function getLastRunSummary() {
    const active = loadActiveCampaign();
    const history = loadHistory();
    const latestHist = history.length > 0 ? history[0] : null;

    if (!active && !latestHist) {
      return null;
    }

    if (active && !latestHist) {
      return {
        studentName: active.studentName,
        dateIso: active.updatedAt,
        stateText: 'Rozehraná kampaň (Kapitola ' + active.currentChapter + ' z 6)',
        scoreText: active.totalScore + ' b. (průběžně)'
      };
    }

    if (!active && latestHist) {
      return {
        studentName: latestHist.studentName,
        dateIso: latestHist.completedAt,
        stateText: 'Dokončená kampaň',
        scoreText: latestHist.totalPercent + ' % (' + latestHist.gradeLetter + ' – ' + latestHist.gradeLabel + ')'
      };
    }

    const activeTime = Date.parse(active.updatedAt) || 0;
    const histTime = Date.parse(latestHist.completedAt) || 0;

    if (activeTime >= histTime) {
      return {
        studentName: active.studentName,
        dateIso: active.updatedAt,
        stateText: 'Rozehraná kampaň (Kapitola ' + active.currentChapter + ' z 6)',
        scoreText: active.totalScore + ' b. (průběžně)'
      };
    }

    return {
      studentName: latestHist.studentName,
      dateIso: latestHist.completedAt,
      stateText: 'Dokončená kampaň',
      scoreText: latestHist.totalPercent + ' % (' + latestHist.gradeLetter + ' – ' + latestHist.gradeLabel + ')'
    };
  }

  global.DGStorage = {
    loadPreferences,
    savePreferences,
    createNewCampaignState,
    loadActiveCampaign,
    saveActiveCampaign,
    clearActiveCampaign,
    loadHistory,
    appendHistoryEntry,
    deleteHistoryEntry,
    clearAllHistory,
    getLastRunSummary
  };
})(window);
