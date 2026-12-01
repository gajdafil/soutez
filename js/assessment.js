/**
 * DG COMP: Strážci vnitřního trhu
 * Závěrečné akademické hodnocení, kompetenční profil řešitele,
 * analýza právních a procesních pochybení a vykreslení certifikátu
 */
(function (global) {
  'use strict';

  function escapeHTML(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cleanBlockText(str) {
    return String(str || '')
      .replace(/^\s*\[CHYBNÝ BLOK\]\s*/i, '')
      .replace(/^\s*[IVXLCDM]+\.\s+/, '');
  }

  function formatCzechDateTime(isoString) {
    const date = isoString ? new Date(isoString) : new Date();
    if (Number.isNaN(date.getTime())) {
      return new Date().toLocaleString('cs-CZ');
    }
    return date.toLocaleString('cs-CZ', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function fallbackEvaluateTask(task, rec) {
    if (!rec || !rec.completed) return 0;
    const maxPts = Number(task.maxPoints) || 0;

    if (task.type === 'type_a') {
      if (!rec.solvedCorrectly) return 0;
      const attempts = Math.max(1, Number(rec.attempts) || 1);
      const penalty = (attempts - 1) * 0.25;
      return Math.max(0, Math.round(maxPts * Math.max(0.25, 1 - penalty)));
    }

    if (task.type === 'type_b' || task.type === 'type_c') {
      const opt = (task.options || []).find(function (o) {
        return o.id === rec.selectedOptionId;
      });
      const mult = opt && typeof opt.scoreMultiplier === 'number' ? opt.scoreMultiplier : 0;
      return Math.max(0, Math.round(maxPts * mult));
    }

    if (task.type === 'sorting') {
      const items = task.items || [];
      if (items.length === 0) return maxPts;
      const correct = items.filter(function (it) {
        return rec.answers && rec.answers[it.id] === it.correctCategory;
      }).length;
      return Math.round(maxPts * (correct / items.length));
    }

    if (task.type === 'matching') {
      const lines = task.lines || [];
      if (lines.length === 0) return maxPts;
      const correct = lines.filter(function (ln) {
        return rec.answers && rec.answers[ln.id] === ln.correctOption;
      }).length;
      return Math.round(maxPts * (correct / lines.length));
    }

    if (task.type === 'opinion_builder') {
      const blocks = task.blocks || [];
      const selected = Array.isArray(rec.selectedBlockIds) ? rec.selectedBlockIds : [];
      const requiredBlocks = blocks.filter(function (b) { return b.required; });
      if (requiredBlocks.length === 0) return maxPts;

      let hits = 0;
      let wrongCount = 0;
      selected.forEach(function (id) {
        const b = blocks.find(function (item) { return item.id === id; });
        if (b && b.required) hits += 1;
        else if (b && !b.required) wrongCount += 1;
      });

      const ratio = Math.max(0, (hits - wrongCount * 0.75) / requiredBlocks.length);
      return Math.min(maxPts, Math.round(maxPts * ratio));
    }

    return 0;
  }

  function evaluateTaskPoints(task, rec) {
    if (!rec || !rec.completed) return 0;
    if (global.DGScoring && typeof global.DGScoring.evaluateTaskRecord === 'function') {
      const val = Number(global.DGScoring.evaluateTaskRecord(task, rec));
      if (!Number.isNaN(val)) return val;
    }
    return fallbackEvaluateTask(task, rec);
  }

  function resolveGrade(totalPercent, rubrics) {
    const customGrades =
      rubrics && (Array.isArray(rubrics.grades) ? rubrics.grades : rubrics.gradingScale);

    if (Array.isArray(customGrades) && customGrades.length > 0) {
      const sorted = customGrades.slice().sort(function (a, b) {
        return (Number(b.minPercent) || 0) - (Number(a.minPercent) || 0);
      });
      const match = sorted.find(function (g) {
        return totalPercent >= (Number(g.minPercent) || 0);
      });
      if (match) {
        return {
          letter: match.letter || match.grade || 'C',
          label: match.label || match.title || 'Hodnoceno'
        };
      }
    }

    if (totalPercent >= 92) {
      return { letter: 'A', label: 'Výborně · Excelentní úroveň komisaře DG COMP' };
    }
    if (totalPercent >= 84) {
      return { letter: 'B', label: 'Velmi dobře · Vysoká odborná a procesní jistota' };
    }
    if (totalPercent >= 76) {
      return { letter: 'C', label: 'Dobře · Spolehlivá aplikace soutěžního práva EU' };
    }
    if (totalPercent >= 68) {
      return { letter: 'D', label: 'Uspokojivě · Dobrý základ s dílčími rezervami' };
    }
    if (totalPercent >= 60) {
      return { letter: 'E', label: 'Dostatečně · Splněny kvalifikační požadavky spisu' };
    }
    return { letter: 'F', label: 'Nevyhověl(a) · Nutné prohloubení pramenů a judikatury' };
  }

  function getCompetencyDescriptor(score, customLevels) {
    if (Array.isArray(customLevels) && customLevels.length > 0) {
      const sorted = customLevels.slice().sort(function (a, b) {
        return (Number(b.minScore) || 0) - (Number(a.minScore) || 0);
      });
      const found = sorted.find(function (lvl) {
        return score >= (Number(lvl.minScore) || 0);
      });
      if (found && (found.description || found.text)) {
        return found.description || found.text;
      }
    }

    if (score >= 88) {
      return 'Suverénní právní kvalifikace skutkového stavu, přesná práce s judikaturou SDEU i procesními pravidly Komise.';
    }
    if (score >= 70) {
      return 'Správná základní orientace v hmotněprávních i procesních institutech EU s ojedinělým zaváháním v dílčích nuancích.';
    }
    return 'Oblast vyžaduje důkladnější revizi relevantních ustanovení SFEU, prováděcích nařízení a rozhodovací praxe Komise.';
  }

  function computeCompetencies(allTasks, taskRecords, rubrics) {
    const defaultDefs = [
      {
        id: 'antitrust_101',
        name: 'Kartelové dohody, vertikální omezení a síť ECN (čl. 101 SFEU)',
        filter: function (t) {
          return Number(t.chapter) === 1 || Number(t.chapter) === 2 || t.type === 'matching';
        }
      },
      {
        id: 'dominance_102',
        name: 'Zneužití dominantního postavení a vymezení trhu (čl. 102 SFEU)',
        filter: function (t) {
          return Number(t.chapter) === 3;
        }
      },
      {
        id: 'mergers_139',
        name: 'Kontrola spojování podniků a prahové obraty (Nař. č. 139/2004)',
        filter: function (t) {
          return Number(t.chapter) === 4;
        }
      },
      {
        id: 'state_aid_107',
        name: 'Státní podpory, oznamovací povinnost a navrácení (čl. 107–108 SFEU)',
        filter: function (t) {
          return Number(t.chapter) === 5;
        }
      },
      {
        id: 'procedure_synthesis',
        name: 'Vyšetřovací postup DG COMP, důkazní hodnocení a syntéza rozhodnutí',
        filter: function (t) {
          return Number(t.chapter) === 6 || t.type === 'type_b' || t.type === 'type_c' || t.type === 'sorting' || t.type === 'opinion_builder';
        }
      }
    ];

    const rubricList = rubrics && Array.isArray(rubrics.competencies) ? rubrics.competencies : null;
    const defs =
      rubricList && rubricList.length > 0
        ? rubricList.map(function (rc, idx) {
            const fallback = defaultDefs[idx] || defaultDefs[defaultDefs.length - 1];
            return {
              id: rc.id || fallback.id,
              name: rc.name || rc.title || fallback.name,
              levels: rc.levels || null,
              filter: function (t) {
                if (t.competencyId && rc.id) return t.competencyId === rc.id;
                if (Array.isArray(t.competencies) && rc.id) return t.competencies.includes(rc.id);
                if (Array.isArray(rc.chapters)) return rc.chapters.includes(Number(t.chapter));
                return fallback.filter(t);
              }
            };
          })
        : defaultDefs;

    return defs.map(function (def) {
      const matchedTasks = allTasks.filter(def.filter);
      let possible = 0;
      let earned = 0;

      matchedTasks.forEach(function (t) {
        possible += Number(t.maxPoints) || 0;
        earned += evaluateTaskPoints(t, taskRecords[t.id]);
      });

      const score = possible > 0 ? Math.round((earned / possible) * 100) : 0;
      return {
        id: def.id,
        name: def.name,
        score: score,
        levelText: getCompetencyDescriptor(score, def.levels)
      };
    });
  }

  function buildMistakesReport(allTasks, taskRecords) {
    const mistakes = [];

    allTasks.forEach(function (task) {
      const rec = taskRecords[task.id];
      if (!rec || !rec.completed) return;

      const citations = Array.isArray(task.citations) ? task.citations.join(' · ') : '';

      if (task.type === 'type_a') {
        const wrongIds = Array.isArray(rec.wrongOptionIds) ? rec.wrongOptionIds : [];
        const firstWrongId =
          rec.firstChoiceId && rec.firstChoiceId !== task.correctOptionId
            ? rec.firstChoiceId
            : wrongIds[0];

        if (firstWrongId) {
          const wrongOpt = (task.options || []).find(function (o) { return o.id === firstWrongId; });
          const rightOpt = (task.options || []).find(function (o) { return o.id === task.correctOptionId; });

          mistakes.push({
            taskCode: task.code || task.id,
            taskTitle: task.title || 'Právní kvalifikace',
            kind: 'Právní kvalifikace (opraveno na pokus č. ' + (rec.attempts || 2) + ')',
            studentAnswer: wrongOpt ? wrongOpt.text : 'Nesprávná právní kvalifikace',
            correctAnswer: rightOpt ? rightOpt.text : '',
            explanation:
              (wrongOpt && wrongOpt.feedback ? wrongOpt.feedback + ' ' : '') +
              (task.legalExplanation || ''),
            citations: citations
          });
        }
        return;
      }

      if (task.type === 'type_b' || task.type === 'type_c') {
        const chosenOpt = (task.options || []).find(function (o) {
          return o.id === rec.selectedOptionId;
        });
        if (chosenOpt && (chosenOpt.scoreMultiplier || 0) < 0.99) {
          const bestOpt = (task.options || []).reduce(function (best, curr) {
            return (curr.scoreMultiplier || 0) > (best.scoreMultiplier || 0) ? curr : best;
          }, (task.options || [])[0]);

          mistakes.push({
            taskCode: task.code || task.id,
            taskTitle: task.title || 'Procesní a strategické rozhodnutí',
            kind: (chosenOpt.scoreMultiplier || 0) > 0 ? 'Částečně optimální postup' : 'Nevhodný procesní postup',
            studentAnswer: chosenOpt.text,
            correctAnswer: bestOpt ? bestOpt.text : '',
            explanation:
              (chosenOpt.feedback ? chosenOpt.feedback + ' ' : '') +
              (task.legalExplanation || ''),
            citations: citations
          });
        }
        return;
      }

      if (task.type === 'sorting') {
        const categories = task.categories || [];
        const wrongItems = (task.items || []).filter(function (it) {
          return !rec.answers || rec.answers[it.id] !== it.correctCategory;
        });

        if (wrongItems.length > 0) {
          const studentSummary = wrongItems
            .map(function (it) {
              const chosenCat = categories.find(function (c) {
                return c.id === (rec.answers && rec.answers[it.id]);
              });
              return it.code + ' → ' + (chosenCat ? chosenCat.label : 'nezařazeno');
            })
            .join('; ');

          const correctSummary = wrongItems
            .map(function (it) {
              const rightCat = categories.find(function (c) {
                return c.id === it.correctCategory;
              });
              return it.code + ' → ' + (rightCat ? rightCat.label : '');
            })
            .join('; ');

          mistakes.push({
            taskCode: task.code || task.id,
            taskTitle: task.title || 'Třídění důkazního materiálu',
            kind: 'Nepřesné zařazení důkazů (' + wrongItems.length + ' položek)',
            studentAnswer: studentSummary,
            correctAnswer: correctSummary,
            explanation: task.legalExplanation || '',
            citations: citations
          });
        }
        return;
      }

      if (task.type === 'matching') {
        const choices = task.choices || [];
        const wrongLines = (task.lines || []).filter(function (ln) {
          return !rec.answers || rec.answers[ln.id] !== ln.correctOption;
        });

        if (wrongLines.length > 0) {
          const studentSummary = wrongLines
            .map(function (ln) {
              const chosenCh = choices.find(function (c) {
                return c.id === (rec.answers && rec.answers[ln.id]);
              });
              return ln.title + ' → ' + (chosenCh ? chosenCh.label : 'nepřiřazeno');
            })
            .join('; ');

          const correctSummary = wrongLines
            .map(function (ln) {
              const rightCh = choices.find(function (c) {
                return c.id === ln.correctOption;
              });
              return ln.title + ' → ' + (rightCh ? rightCh.label : '');
            })
            .join('; ');

          mistakes.push({
            taskCode: task.code || task.id,
            taskTitle: task.title || 'Právní kvalifikace skutkových linií',
            kind: 'Nesprávná kvalifikace skutkových linií (' + wrongLines.length + ' z ' + (task.lines || []).length + ')',
            studentAnswer: studentSummary,
            correctAnswer: correctSummary,
            explanation: task.legalExplanation || '',
            citations: citations
          });
        }
        return;
      }

      if (task.type === 'opinion_builder') {
        const blocks = task.blocks || [];
        const selected = Array.isArray(rec.selectedBlockIds) ? rec.selectedBlockIds : [];

        const wronglyIncluded = selected
          .map(function (id) { return blocks.find(function (b) { return b.id === id; }); })
          .filter(function (b) { return b && !b.required; });

        const missingRequired = blocks.filter(function (b) {
          return b.required && !selected.includes(b.id);
        });

        if (wronglyIncluded.length > 0 || missingRequired.length > 0) {
          const studentParts = [];
          if (wronglyIncluded.length > 0) {
            studentParts.push(
              'Zařazeny právně neudržitelné bloky: ' +
                wronglyIncluded.map(function (b) { return '„' + cleanBlockText(b.text) + '“'; }).join('; ')
            );
          }
          if (missingRequired.length > 0) {
            studentParts.push('Opomenuto ' + missingRequired.length + ' povinných výroků/odůvodnění.');
          }

          const correctParts = missingRequired.length > 0
            ? 'Do výroku rozhodnutí měly být zařazeny také bloky: ' +
              missingRequired.map(function (b) { return '„' + cleanBlockText(b.text) + '“'; }).join('; ')
            : 'Vyloučení všech právně vadných bloků a dodržení logické posloupnosti odůvodnění Komise.';

          mistakes.push({
            taskCode: task.code || task.id,
            taskTitle: task.title || 'Struktura rozhodnutí Evropské komise',
            kind: 'Struktura výroku a odůvodnění rozhodnutí',
            studentAnswer: studentParts.join(' '),
            correctAnswer: correctParts,
            explanation: task.legalExplanation || '',
            citations: citations
          });
        }
      }
    });

    return mistakes;
  }

  function buildAssessmentData(state, tasks, rubrics, completedAtIso) {
    const safeState = state || {};
    const allTasks = Array.isArray(tasks) ? tasks : [];
    const taskRecords = safeState.taskRecords || {};
    const hintsUsedMap = safeState.hintsUsed || {};

    let totalPossible = 0;
    let totalEarned = 0;
    let firstTrySolved = 0;
    let totalHintsUsed = 0;

    allTasks.forEach(function (t) {
      totalPossible += Number(t.maxPoints) || 0;
      const rec = taskRecords[t.id];
      const earned = evaluateTaskPoints(t, rec);
      totalEarned += earned;

      if (rec && rec.completed && earned >= (Number(t.maxPoints) || 0) * 0.99) {
        firstTrySolved += 1;
      }
      totalHintsUsed += Number(hintsUsedMap[t.id]) || 0;
    });

    const totalPercent = totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 100) : 0;
    const grade = resolveGrade(totalPercent, rubrics);
    const competencies = computeCompetencies(allTasks, taskRecords, rubrics);
    const mistakesReport = buildMistakesReport(allTasks, taskRecords);

    const sortedByScore = competencies.slice().sort(function (a, b) {
      return b.score - a.score;
    });
    const strongest = sortedByScore[0];
    const weakest = sortedByScore[sortedByScore.length - 1];

    const narrativeParagraphs = [
      'Řešitel(ka) <strong>' +
        escapeHTML(safeState.studentName || 'Řešitel spisu') +
        '</strong> úspěšně dokončil(a) všech šest kapitol simulace <strong>DG COMP: Strážci vnitřního trhu</strong> se souhrnným výsledkem <strong>' +
        totalEarned +
        ' z ' +
        totalPossible +
        ' bodů (' +
        totalPercent +
        ' %)</strong>, což odpovídá klasifikačnímu stupni <strong>' +
        escapeHTML(grade.letter) +
        '</strong>.',
      strongest
        ? 'Nejvyšší míru odborné přesnosti prokázal(a) v oblasti <strong>' +
          escapeHTML(strongest.name) +
          '</strong> (' +
          strongest.score +
          ' %), kde prokázal(a) schopnost přesně aplikovat hmotné i procesní normy soutěžního práva Evropské unie na komplexní přeshraniční skutkový stav.'
        : 'V průběhu řešení prokázal(a) systematickou práci s prameny práva Evropské unie.'
    ];

    if (weakest && strongest && weakest.id !== strongest.id && weakest.score < 90) {
      narrativeParagraphs.push(
        'Prostor pro další prohloubení argumentace se ukázal zejména v okruhu <strong>' +
          escapeHTML(weakest.name) +
          '</strong> (' +
          weakest.score +
          ' %), kde doporučujeme zaměřit se na detailní rozlišování podmínek zásahu Komise a vnitrostátních soutěžních úřadů.'
      );
    }

    const notesLength = typeof safeState.notes === 'string' ? safeState.notes.trim().length : 0;
    const processParagraphs = [
      'Z celkového počtu <strong>' +
        allTasks.length +
        ' rozhodovacích a analytických úloh</strong> bylo <strong>' +
        firstTrySolved +
        '</strong> vyřešeno s plným bodovým ziskem hned na první pokus. V průběhu vyšetřování bylo využito celkem <strong>' +
        totalHintsUsed +
        '</strong> metodických konzultací (nápověd).' +
        (notesLength > 20
          ? ' Řešitel(ka) si během spisu průběžně vedl(a) vlastní analytické poznámky (' +
            notesLength +
            ' znaků), což podporuje strukturované vyhodnocování důkazů.'
          : ''),
      'Posuzovaný spis ověřoval schopnost propojit veřejnoprávní prosazování (čl. 101 a 102 SFEU, nařízení č. 1/2003, kontrolu spojování podniků podle nařízení č. 139/2004 a režim státních podpor podle čl. 107–108 SFEU) se soukromoprávním vymáháním náhrady škody podle směrnice 2014/104/EU.'
    ];

    const recommendations = [
      {
        title: 'Judikatura SDEU k vymezení pravomocí a účinku na obchod',
        text: 'Prohlubte srovnání rozsudků Consten a Grundig (56 a 58/64), United Brands (27/76), Intel (C-413/14 P) a Illumina a Grail (C-611/22 P) se zaměřením na hranice pravomoci Komise podle čl. 22 nařízení č. 139/2004.'
      },
      {
        title: 'Procesní záruky a důkazní standard ve správním řízení',
        text: 'Věnujte pozornost rozdílu mezi ochranou důvěrnosti komunikace s nezávislým advokátem (LPP – rozsudek Akzo Nobel, C-550/07 P) a interními stanovisky podnikových právníků, jakož i podmínkám programu leniency.'
      },
      {
        title: 'Propojení kontrol státních podpor a antitrastu',
        text: 'Při posuzování veřejných investic a subvencí vždy testujte kumulativní znaky čl. 107 odst. 1 SFEU, kritérium subjektu v tržním hospodářství (MEOP) a odkladnou povinnost podle čl. 108 odst. 3 SFEU.'
      }
    ];

    return {
      studentName: safeState.studentName || 'Řešitel spisu',
      completedAtFormatted: formatCzechDateTime(completedAtIso),
      profile: {
        totalEarned: totalEarned,
        totalPossible: totalPossible,
        totalPercent: totalPercent,
        grade: grade,
        competencies: competencies
      },
      narrativeParagraphs: narrativeParagraphs,
      processParagraphs: processParagraphs,
      mistakesReport: mistakesReport,
      recommendations: recommendations
    };
  }

  function injectFallbackStyles() {
    if (document.getElementById('dg-report-fallback-styles')) return;
    const style = document.createElement('style');
    style.id = 'dg-report-fallback-styles';
    style.textContent = [
      '.report-document { padding: 2rem 2.25rem; color: #0f172a; line-height: 1.6; }',
      '.report-meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.9rem; margin-bottom: 1.75rem; }',
      '.report-meta-cell { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 0.85rem 1rem; }',
      '.report-meta-cell span { display: block; font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; margin-bottom: 0.25rem; }',
      '.report-meta-cell strong { font-size: 1.05rem; color: #002366; }',
      '.report-competencies-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; }',
      '.comp-card { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 0.95rem 1.05rem; }',
      '.comp-card__top { display: flex; justify-content: space-between; align-items: baseline; gap: 0.5rem; margin-bottom: 0.45rem; }',
      '.comp-card__name { font-weight: 700; font-size: 0.92rem; color: #0f172a; }',
      '.comp-card__score { font-weight: 700; font-size: 0.92rem; color: #004494; white-space: nowrap; }',
      '.comp-bar { height: 8px; background: #e2e8f0; border-radius: 999px; overflow: hidden; margin-bottom: 0.55rem; }',
      '.comp-bar__fill { height: 100%; background: linear-gradient(90deg, #002366, #004494); border-radius: 999px; }',
      '.comp-card__desc { margin: 0; font-size: 0.85rem; color: #475569; }',
      '.mistake-card { background: #fffbeb; border: 1px solid #fcd34d; border-left: 4px solid #b45309; border-radius: 8px; padding: 0.95rem 1.1rem; margin-bottom: 0.85rem; }',
      '.mistake-card h4 { margin: 0 0 0.45rem; color: #78350f; font-size: 0.96rem; }',
      '.mistake-card p { margin: 0 0 0.35rem; font-size: 0.88rem; }',
      '@media print { .report-document { padding: 0.5cm; } .comp-card, .mistake-card, .report-meta-cell { break-inside: avoid; } }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function ensureReportSkeleton() {
    if (document.getElementById('report-meta-grid')) {
      return;
    }

    const hostCard =
      document.getElementById('report-sheet') ||
      document.getElementById('certificate-sheet') ||
      document.querySelector('.report-sheet, .certificate-sheet, .assessment-sheet') ||
      Array.from(
        document.querySelectorAll(
          '#screen-assessment article, #screen-assessment section, #screen-assessment div, article, section, div'
        )
      ).find(function (el) {
        return (
          el.offsetParent !== null &&
          el.offsetWidth > 400 &&
          el.offsetHeight >= 30 &&
          el.textContent.trim() === ''
        );
      });

    if (!hostCard) {
      return;
    }

    hostCard.innerHTML = [
      '<div class="report-document">',
      '<header style="border-bottom:2px solid #002366;padding-bottom:1rem;margin-bottom:1.5rem;">',
      '<span class="badge badge--navy">EVROPSKÁ KOMISE · GENERÁLNÍ ŘEDITELSTVÍ PRO HOSPODÁŘSKOU SOUTĚŽ (DG COMP)</span>',
      '<h2 style="margin:0.5rem 0 0.25rem;color:#002366;">Akademický posudek a osvědčení o absolvování případové simulace</h2>',
      '<p style="margin:0;color:#475569;font-size:0.92rem;">DG COMP: Strážci vnitřního trhu · Prosazování soutěžního práva Evropské unie</p>',
      '</header>',

      '<section id="report-meta-grid" class="report-meta-grid"></section>',

      '<section style="margin-bottom:1.75rem;">',
      '<h3 style="color:#002366;margin:0 0 0.75rem;">Hodnocení odborných kompetencí</h3>',
      '<div id="report-competencies-grid" class="report-competencies-grid"></div>',
      '</section>',

      '<section style="margin-bottom:1.75rem;">',
      '<h3 style="color:#002366;margin:0 0 0.65rem;">Celkové věcné a právní zhodnocení</h3>',
      '<div id="report-narrative-feedback"></div>',
      '</section>',

      '<section style="margin-bottom:1.75rem;">',
      '<h3 style="color:#002366;margin:0 0 0.65rem;">Analýza vyšetřovacího a rozhodovacího postupu</h3>',
      '<div id="report-process-analysis"></div>',
      '</section>',

      '<section style="margin-bottom:1.75rem;">',
      '<h3 style="color:#002366;margin:0 0 0.65rem;">Přehled právních a procesních pochybení</h3>',
      '<div id="report-mistakes-list"></div>',
      '</section>',

      '<section>',
      '<h3 style="color:#002366;margin:0 0 0.65rem;">Doporučení pro další studium soutěžního práva EU</h3>',
      '<div id="report-recommendations"></div>',
      '</section>',
      '</div>'
    ].join('');
  }

  function renderAssessmentScreen(assessmentData) {
    if (!assessmentData || !assessmentData.profile) {
      return;
    }

    injectFallbackStyles();
    ensureReportSkeleton();

    const metaEl = document.getElementById('report-meta-grid');
    if (metaEl) {
      metaEl.innerHTML = [
        '<div class="report-meta-cell">',
        '<span>Řešitel spisu (Case Handler)</span>',
        '<strong>' + escapeHTML(assessmentData.studentName) + '</strong>',
        '</div>',
        '<div class="report-meta-cell">',
        '<span>Datum a čas dokončení</span>',
        '<strong>' + escapeHTML(assessmentData.completedAtFormatted) + '</strong>',
        '</div>',
        '<div class="report-meta-cell">',
        '<span>Celkové bodové skóre</span>',
        '<strong>' +
          assessmentData.profile.totalEarned +
          ' / ' +
          assessmentData.profile.totalPossible +
          ' b. (' +
          assessmentData.profile.totalPercent +
          ' %)</strong>',
        '</div>',
        '<div class="report-meta-cell">',
        '<span>Klasifikační stupeň</span>',
        '<strong>' +
          escapeHTML(assessmentData.profile.grade.letter) +
          ' – ' +
          escapeHTML(assessmentData.profile.grade.label) +
          '</strong>',
        '</div>'
      ].join('');
    }

    const compGridEl = document.getElementById('report-competencies-grid');
    if (compGridEl) {
      compGridEl.innerHTML = (assessmentData.profile.competencies || [])
        .map(function (c) {
          return [
            '<div class="comp-card">',
            '<div class="comp-card__top">',
            '<span class="comp-card__name">' + escapeHTML(c.name) + '</span>',
            '<span class="comp-card__score">' + c.score + ' / 100</span>',
            '</div>',
            '<div class="comp-bar" aria-hidden="true">',
            '<div class="comp-bar__fill" style="width:' + c.score + '%;"></div>',
            '</div>',
            '<p class="comp-card__desc">' + escapeHTML(c.levelText) + '</p>',
            '</div>'
          ].join('');
        })
        .join('');
    }

    const narrativeEl = document.getElementById('report-narrative-feedback');
    if (narrativeEl) {
      narrativeEl.innerHTML = (assessmentData.narrativeParagraphs || [])
        .map(function (p) {
          return '<p>' + p + '</p>';
        })
        .join('');
    }

    const processEl = document.getElementById('report-process-analysis');
    if (processEl) {
      processEl.innerHTML = (assessmentData.processParagraphs || [])
        .map(function (p) {
          return '<p>' + p + '</p>';
        })
        .join('');
    }

    const mistakesEl = document.getElementById('report-mistakes-list');
    if (mistakesEl) {
      const mistakes = assessmentData.mistakesReport || [];
      if (mistakes.length === 0) {
        mistakesEl.innerHTML = [
          '<div class="feedback-banner feedback-banner--success">',
          '<span class="feedback-banner__title">Bez zaznamenaných právních či procesních pochybení</span>',
          'Všechny úlohy kampaně jste vyřešil(a) správně hned napoprvé a zvolil(a) optimální vyšetřovací i rozhodovací postupy.',
          '</div>'
        ].join('');
      } else {
        mistakesEl.innerHTML = mistakes
          .map(function (m) {
            return [
              '<article class="mistake-card">',
              '<h4>' +
                escapeHTML(m.taskCode) +
                ' – ' +
                escapeHTML(m.taskTitle) +
                ' <span class="badge badge--neutral">' +
                escapeHTML(m.kind) +
                '</span></h4>',
              '<p><strong>Vaše prvotní volba:</strong> ' + escapeHTML(m.studentAnswer) + '</p>',
              '<p><strong>Správné právní řešení:</strong> ' + escapeHTML(m.correctAnswer) + '</p>',
              '<p><strong>Právní odůvodnění:</strong> ' + escapeHTML(m.explanation) + '</p>',
              m.citations
                ? '<p style="font-family:var(--font-mono);font-size:0.8rem;color:#475569;"><strong>Prameny a judikatura:</strong> ' +
                  escapeHTML(m.citations) +
                  '</p>'
                : '',
              '</article>'
            ].join('');
          })
          .join('');
      }
    }

    const recEl = document.getElementById('report-recommendations');
    if (recEl) {
      recEl.innerHTML = (assessmentData.recommendations || [])
        .map(function (r) {
          return '<p><strong>' + escapeHTML(r.title) + ':</strong> ' + escapeHTML(r.text) + '</p>';
        })
        .join('');
    }
  }

  global.DGAssessment = {
    buildAssessmentData: buildAssessmentData,
    renderAssessmentScreen: renderAssessmentScreen
  };
})(window);
