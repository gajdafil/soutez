/**
 * DG COMP: Strážci vnitřního trhu
 * Modul výpočtu skóre pomocí sliding scale a mapování na 8 kompetencí (čl. 7.1–7.3, 13.3)
 */
(function (global) {
  'use strict';

  /**
   * Vypočte bodový zisk za jednotlivou úlohu podle jejího typu a pokusů (sliding scale).
   * Brání vícenásobnému přičítání bodů za stejnou úlohu.
   */
  function evaluateTaskRecord(task, record) {
    if (!task || !record || !record.completed) {
      return 0;
    }
    const maxPoints = Number(task.maxPoints) || 10;

    // Úloha typu A: právní kvalifikace s možností opravy po první chybě
    if (task.type === 'type_a') {
      const attempts = Number(record.attempts) || 1;
      if (!record.solvedCorrectly) {
        return 0;
      }
      if (attempts === 1) {
        return maxPoints; // 100 % při prvním správném řešení
      }
      if (attempts === 2) {
        return Math.round(maxPoints * 0.6 * 10) / 10; // 60 % při úspěšné první opravě
      }
      return Math.round(maxPoints * 0.2 * 10) / 10; // 20 % při dalších opravách
    }

    // Úloha typu B a C: vyšetřovací postup nebo strategické rozhodnutí (hodnocení kvality volby)
    if (task.type === 'type_b' || task.type === 'type_c') {
      const chosenOption = (task.options || []).find(function (o) {
        return o.id === record.selectedOptionId;
      });
      if (!chosenOption) return 0;
      const multiplier = typeof chosenOption.scoreMultiplier === 'number' ? chosenOption.scoreMultiplier : 0;
      return Math.round(maxPoints * multiplier * 10) / 10;
    }

    // Úloha 6.1: Třídění důkazů podle právní relevance a důkazní síly
    if (task.type === 'sorting') {
      const items = task.items || [];
      if (items.length === 0) return 0;
      const answers = record.answers || {};
      let correctCount = 0;
      items.forEach(function (item) {
        if (answers[item.id] === item.correctCategory) {
          correctCount += 1;
        }
      });
      const ratio = correctCount / items.length;
      return Math.round(maxPoints * ratio * 10) / 10;
    }

    // Úloha 6.2: Právní kvalifikace 4 skutkových linií
    if (task.type === 'matching') {
      const lines = task.lines || [];
      if (lines.length === 0) return 0;
      const answers = record.answers || {};
      let correctCount = 0;
      lines.forEach(function (line) {
        if (answers[line.id] === line.correctOption) {
          correctCount += 1;
        }
      });
      const ratio = correctCount / lines.length;
      return Math.round(maxPoints * ratio * 10) / 10;
    }

    // Úloha 6.3: Sestavení 11blokového právního stanoviska (výběr + vyloučení distraktorů + pořadí)
    if (task.type === 'opinion_builder') {
      const selectedIds = Array.isArray(record.selectedBlockIds) ? record.selectedBlockIds : [];
      const requiredBlocks = (task.blocks || []).filter(function (b) {
        return b.required === true;
      });
      if (requiredBlocks.length === 0) return 0;

      // 1. Správně zařazené povinné bloky (60 % váhy)
      let includedRequired = 0;
      requiredBlocks.forEach(function (rb) {
        if (selectedIds.includes(rb.id)) {
          includedRequired += 1;
        }
      });
      const inclusionScore = includedRequired / requiredBlocks.length;

      // 2. Penalizace za zařazení chybných/distraktorových bloků (20 % váhy)
      const distractorCount = selectedIds.filter(function (id) {
        const blk = (task.blocks || []).find(function (b) {
          return b.id === id;
        });
        return blk && blk.required === false;
      }).length;
      const cleanlinessScore = Math.max(0, 1 - distractorCount * 0.25);

      // 3. Logické řazení povinných bloků (20 % váhy)
      const filteredRequiredInUserOrder = selectedIds.filter(function (id) {
        const blk = (task.blocks || []).find(function (b) {
          return b.id === id;
        });
        return blk && blk.required === true;
      });

      let orderPairsCorrect = 0;
      let totalPairs = 0;
      for (let i = 0; i < filteredRequiredInUserOrder.length; i += 1) {
        for (let j = i + 1; j < filteredRequiredInUserOrder.length; j += 1) {
          totalPairs += 1;
          const blkA = task.blocks.find(function (b) {
            return b.id === filteredRequiredInUserOrder[i];
          });
          const blkB = task.blocks.find(function (b) {
            return b.id === filteredRequiredInUserOrder[j];
          });
          if (blkA && blkB && blkA.order < blkB.order) {
            orderPairsCorrect += 1;
          }
        }
      }
      const orderScore = totalPairs > 0 ? orderPairsCorrect / totalPairs : 0;

      const combinedRatio = inclusionScore * 0.6 + cleanlinessScore * 0.2 + orderScore * 0.2;
      return Math.round(maxPoints * combinedRatio * 10) / 10;
    }

    return 0;
  }

  /**
   * Přepočte průběžné celkové skóre ze všech dokončených záznamů úloh.
   */
  function recalculateTotalScore(tasksList, taskRecords) {
    let sum = 0;
    (tasksList || []).forEach(function (task) {
      const rec = taskRecords ? taskRecords[task.id] : null;
      if (rec && rec.completed) {
        sum += evaluateTaskRecord(task, rec);
      }
    });
    return Math.round(sum * 10) / 10;
  }

  /**
   * Vypočte profil 8 kompetencí (0–100) a celkovou klasifikaci A–F po dokončení kampaně.
   */
  function computeFinalCompetencyProfile(tasksList, state, rubrics) {
    const competenciesMeta = (rubrics && rubrics.competencies) || [];
    const gradesMeta = (rubrics && rubrics.grades) || [];
    const taskRecords = (state && state.taskRecords) || {};

    let totalEarned = 0;
    let totalPossible = 0;

    (tasksList || []).forEach(function (task) {
      const maxPts = Number(task.maxPoints) || 10;
      totalPossible += maxPts;
      const rec = taskRecords[task.id];
      if (rec && rec.completed) {
        totalEarned += evaluateTaskRecord(task, rec);
      }
    });

    const totalPercent =
      totalPossible > 0 ? Math.min(100, Math.max(0, Math.round((totalEarned / totalPossible) * 100))) : 0;

    // Výpočet jednotlivých 8 kompetencí podle váhové matice úloh
    const competencyResults = competenciesMeta.map(function (comp) {
      let weightedEarned = 0;
      let weightedMax = 0;

      (tasksList || []).forEach(function (task) {
        const weights = task.competencyWeights || {};
        const weight = Number(weights[comp.id]) || 0;
        if (weight <= 0) return;

        const maxPts = Number(task.maxPoints) || 10;
        const rec = taskRecords[task.id];
        const earnedPts = rec && rec.completed ? evaluateTaskRecord(task, rec) : 0;

        weightedEarned += earnedPts * weight;
        weightedMax += maxPts * weight;
      });

      const score =
        weightedMax > 0
          ? Math.min(100, Math.max(0, Math.round((weightedEarned / weightedMax) * 100)))
          : totalPercent;

      let levelText = 'Nedostatečné zvládnutí';
      if (score >= 90) levelText = 'Vynikající úroveň (suverénní právní argumentace)';
      else if (score >= 78) levelText = 'Velmi dobrá úroveň (spolehlivá aplikační jistota)';
      else if (score >= 65) levelText = 'Dobrá úroveň (solidní základ s dílčími rezervami)';
      else if (score >= 50) levelText = 'Uspokojivá úroveň (vyžaduje prohloubení pramenů)';

      return {
        id: comp.id,
        name: comp.name,
        shortName: comp.shortName || comp.name,
        description: comp.description,
        score: score,
        levelText: levelText
      };
    });

    // Určení celkové klasifikace A–F
    let matchedGrade = {
      letter: 'F',
      label: 'Nevyhovující',
      summary: 'Výkon nesplnil základní požadavky na právní kvalifikaci a procesní postup DG COMP.'
    };

    for (let i = 0; i < gradesMeta.length; i += 1) {
      if (totalPercent >= Number(gradesMeta[i].minPercent)) {
        matchedGrade = gradesMeta[i];
        break;
      }
    }

    return {
      totalEarned: Math.round(totalEarned * 10) / 10,
      totalPossible: totalPossible,
      totalPercent: totalPercent,
      grade: matchedGrade,
      competencies: competencyResults
    };
  }

  global.DGScoring = {
    evaluateTaskRecord,
    recalculateTotalScore,
    computeFinalCompetencyProfile
  };
})(window);
