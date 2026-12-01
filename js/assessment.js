/**
 * DG COMP: Strážci vnitřního trhu
 * Generátor individualizovaného akademického posudku ve 2. osobě (čl. 7.3–7.6)
 */
(function (global) {
  'use strict';

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatCzechDate(isoString) {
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

  /**
   * Analyzuje průběh pokusu a sestaví strukturovaný akademický posudek ve 2. osobě.
   */
  function buildAssessmentData(state, tasksList, rubrics, completedAtIso) {
    const profile = global.DGScoring.computeFinalCompetencyProfile(tasksList, state, rubrics);
    const sortedComps = profile.competencies.slice().sort(function (a, b) {
      return b.score - a.score;
    });

    const strongest = sortedComps.slice(0, 2);
    const weakest = sortedComps.slice(-2).reverse();

    // Analýza chyb, oprav a správných řešení
    const mistakesReport = [];
    let firstTryCount = 0;
    let correctedCount = 0;
    let suboptimalStrategicCount = 0;

    (tasksList || []).forEach(function (task) {
      const rec = state.taskRecords ? state.taskRecords[task.id] : null;
      if (!rec) return;

      if (task.type === 'type_a') {
        if (rec.attempts === 1 && rec.solvedCorrectly) {
          firstTryCount += 1;
        } else {
          if (rec.solvedCorrectly) correctedCount += 1;
          const firstOpt = (task.options || []).find(function (o) {
            return o.id === rec.firstChoiceId;
          });
          const correctOpt = (task.options || []).find(function (o) {
            return o.id === task.correctOptionId;
          });
          mistakesReport.push({
            taskCode: task.code,
            taskTitle: task.title,
            kind: rec.solvedCorrectly ? 'Prvotní chyba následně opravena' : 'Nesprávná právní kvalifikace',
            studentAnswer: firstOpt ? firstOpt.text : 'Nezaznamenáno',
            correctAnswer: correctOpt ? correctOpt.text : '',
            explanation: task.legalExplanation || '',
            citations: (task.citations || []).join('; ')
          });
        }
      } else if (task.type === 'type_b' || task.type === 'type_c') {
        const chosenOpt = (task.options || []).find(function (o) {
          return o.id === rec.selectedOptionId;
        });
        const bestOpt = (task.options || []).reduce(function (best, curr) {
          return (curr.scoreMultiplier || 0) > (best.scoreMultiplier || 0) ? curr : best;
        }, (task.options || [])[0]);

        if (chosenOpt && (chosenOpt.scoreMultiplier || 0) >= 0.99) {
          firstTryCount += 1;
        } else {
          suboptimalStrategicCount += 1;
          mistakesReport.push({
            taskCode: task.code,
            taskTitle: task.title,
            kind: 'Neoptimální vyšetřovací nebo strategická volba',
            studentAnswer: chosenOpt ? chosenOpt.text : 'Nezaznamenáno',
            correctAnswer: bestOpt ? bestOpt.text : '',
            explanation: chosenOpt && chosenOpt.feedback ? chosenOpt.feedback : task.legalExplanation || '',
            citations: (task.citations || []).join('; ')
          });
        }
      } else if (task.type === 'sorting' || task.type === 'matching' || task.type === 'opinion_builder') {
        const earned = global.DGScoring.evaluateTaskRecord(task, rec);
        const maxPts = Number(task.maxPoints) || 10;
        if (earned < maxPts * 0.95) {
          mistakesReport.push({
            taskCode: task.code,
            taskTitle: task.title,
            kind: 'Dílčí nepřesnosti v závěrečné syntéze (' + earned + ' / ' + maxPts + ' b.)',
            studentAnswer: 'Částečně odlišná struktura třídění, kvalifikace či řazení právního stanoviska.',
            correctAnswer: task.modelSolutionSummary || 'Úplné a logicky seřazené odůvodnění dle judikatury SDEU.',
            explanation: task.legalExplanation || '',
            citations: (task.citations || []).join('; ')
          });
        } else {
          firstTryCount += 1;
        }
      }
    });

    // Statistika nápověd a práce s dokumentovým aparátem
    const hintsMap = state.hintsUsed || {};
    let totalHintsCount = 0;
    Object.keys(hintsMap).forEach(function (k) {
      totalHintsCount += Number(hintsMap[k]) || 0;
    });

    const highlightedCount = Array.isArray(state.highlightedDocs) ? state.highlightedDocs.length : 0;
    const comparisonsCount = Array.isArray(state.openedComparisons) ? state.openedComparisons.length : 0;

    // Generování souvislého textu posudku ve 2. osobě
    const narrativeParagraphs = [];

    narrativeParagraphs.push(
      `Vážený řešiteli / Vážená řešitelko (${escapeHTML(state.studentName)}), během simulace práce referenta Generálního ředitelství pro hospodářskou soutěž (DG COMP) jste dosáhl(a) celkového hodnocení ${profile.totalEarned} z ${profile.totalPossible} možných bodů (${profile.totalPercent} %), což odpovídá klasifikačnímu stupni ${profile.grade.letter} (${profile.grade.label}). ${profile.grade.summary}`
    );

    narrativeParagraphs.push(
      `Vaše nejsilnější stránky se projevily v oblastech „${strongest[0].name}“ (${strongest[0].score} / 100) a „${strongest[1].name}“ (${strongest[1].score} / 100). V těchto dimenzích jste prokázal(a) schopnost odlišit běžný tržní tlak od skutečného narušení soutěžního procesu a opřít právní kvalifikaci o relevantní ustanovení SFEU i judikaturu Soudního dvora EU.`
    );

    if (weakest[0].score < 85) {
      narrativeParagraphs.push(
        `Naopak největší prostor pro prohloubení právní přesnosti naznačují výsledky v oblastech „${weakest[0].name}“ (${weakest[0].score} / 100) a „${weakest[1].name}“ (${weakest[1].score} / 100). Při budoucí práci se spisy doporučujeme věnovat zvýšenou pozornost přesným zákonným kritériím a důkazním standardům, které odlišují legitimní obchodní strategii od protiprávního vyloučení konkurentů či nepovolené veřejné podpory.`
      );
    } else {
      narrativeParagraphs.push(
        `I v nejslaběji bodovaných kompetencích („${weakest[0].name}“ se skóre ${weakest[0].score} / 100 a „${weakest[1].name}“ se skóre ${weakest[1].score} / 100) jste udržel(a) nadstandardní úroveň právní argumentace bez zásadních metodických pochybení.`
      );
    }

    // Odstavce k důkazům, ekonomické analýze a nápovědám
    const processParagraphs = [];
    processParagraphs.push(
      `V průběhu šesti kapitol jste vyřešil(a) ${firstTryCount} úloh bezprostředně na první pokus, v ${correctedCount} případech jste po obdržení právní zpětné vazby úspěšně korigoval(a) prvotní úvahu a u ${suboptimalStrategicCount} vyšetřovacích či strategických rozhodnutí jste zvolil(a) variantu s nižší důkazní nebo procesní odolností.`
    );

    if (totalHintsCount === 0) {
      processParagraphs.push(
        `Při řešení případů jste nevyužil(a) žádnou konzultační nápovědu právní služby ani hlavního ekonoma (0 vyžádaných nápověd), což svědčí o vysoké míře samostatnosti při práci s archivem DG COMP.`
      );
    } else if (totalHintsCount <= 5) {
      processParagraphs.push(
        `Konzultační aparát právní služby a hlavního ekonoma jste využil(a) střídmě a cíleně (celkem ${totalHintsCount} vyžádaných stupňů nápovědy), jako metodickou oporu při ověřování dílčích procesních a ekonomických otázek.`
      );
    } else {
      processParagraphs.push(
        `Během vyšetřování jste opakovaně využil(a) konzultační nápovědy (celkem ${totalHintsCount} vyžádaných stupňů). Pro další akademickou přípravu doporučujeme nejprve samostatně vyhledat příslušné ustanovení nařízení či judikát v archivu a nápovědu použít až ke kontrole vlastního závěru.`
      );
    }

    processParagraphs.push(
      `Práce s dokumentovým aparátem: funkci zvýraznění relevantních pasáží jste aktivoval(a) u ${highlightedCount} dokumentů a srovnávací pohled na dvojice podkladů jste využil(a) v ${comparisonsCount} případech. Systematická konfrontace interních obchodních podkladů s ekonomickými ukazateli (SSNIP, HHI, srovnání cen s AAC a LRAIC, test MEOP) je klíčem k obhajitelnosti rozhodnutí Komise před Tribunálem.`
    );

    // Cílená studijní doporučení podle nejslabších kompetencí
    const recMap = (rubrics && rubrics.recommendationsByCompetency) || {};
    const recommendations = [];
    weakest.forEach(function (w) {
      if (recMap[w.id]) {
        recommendations.push({
          title: w.name + ' (' + w.score + ' / 100)',
          text: recMap[w.id]
        });
      }
    });

    return {
      studentName: state.studentName,
      completedAtFormatted: formatCzechDate(completedAtIso),
      profile: profile,
      narrativeParagraphs: narrativeParagraphs,
      processParagraphs: processParagraphs,
      mistakesReport: mistakesReport,
      recommendations: recommendations
    };
  }

  /**
   * Vykreslí akademický posudek do DOM obrazovky #screen-assessment.
   */
  function renderAssessmentScreen(assessmentData) {
    const metaEl = document.getElementById('report-meta-grid');
    if (metaEl) {
      metaEl.innerHTML = `
        <div class="report-meta-cell">
          <span>Řešitel spisu (Case Handler)</span>
          <strong>${escapeHTML(assessmentData.studentName)}</strong>
        </div>
        <div class="report-meta-cell">
          <span>Datum a čas dokončení</span>
          <strong>${escapeHTML(assessmentData.completedAtFormatted)}</strong>
        </div>
        <div class="report-meta-cell">
          <span>Celkové bodové skóre</span>
          <strong>${assessmentData.profile.totalEarned} / ${assessmentData.profile.totalPossible} b. (${assessmentData.profile.totalPercent} %)</strong>
        </div>
        <div class="report-meta-cell">
          <span>Klasifikační stupeň</span>
          <strong>${escapeHTML(assessmentData.profile.grade.letter)} – ${escapeHTML(assessmentData.profile.grade.label)}</strong>
        </div>
      `;
    }

    const compGridEl = document.getElementById('report-competencies-grid');
    if (compGridEl) {
      compGridEl.innerHTML = assessmentData.profile.competencies
        .map(function (c) {
          return `
            <div class="comp-card">
              <div class="comp-card__top">
                <span class="comp-card__name">${escapeHTML(c.name)}</span>
                <span class="comp-card__score">${c.score} / 100</span>
              </div>
              <div class="comp-bar" aria-hidden="true">
                <div class="comp-bar__fill" style="width:${c.score}%;"></div>
              </div>
              <p class="comp-card__desc">${escapeHTML(c.levelText)}</p>
            </div>
          `;
        })
        .join('');
    }

    const narrativeEl = document.getElementById('report-narrative-feedback');
    if (narrativeEl) {
      narrativeEl.innerHTML = assessmentData.narrativeParagraphs
        .map(function (p) {
          return `<p>${p}</p>`;
        })
        .join('');
    }

    const processEl = document.getElementById('report-process-analysis');
    if (processEl) {
      processEl.innerHTML = assessmentData.processParagraphs
        .map(function (p) {
          return `<p>${p}</p>`;
        })
        .join('');
    }

    const mistakesEl = document.getElementById('report-mistakes-list');
    if (mistakesEl) {
      if (assessmentData.mistakesReport.length === 0) {
        mistakesEl.innerHTML = `
          <div class="feedback-banner feedback-banner--success">
            <span class="feedback-banner__title">Bez zaznamenaných právních či procesních pochybení</span>
            Všechny úlohy kampaně jste vyřešil(a) správně hned napoprvé a zvolil(a) optimální vyšetřovací i rozhodovací postupy.
          </div>
        `;
      } else {
        mistakesEl.innerHTML = assessmentData.mistakesReport
          .map(function (m) {
            return `
              <article class="mistake-card">
                <h4>${escapeHTML(m.taskCode)} – ${escapeHTML(m.taskTitle)} <span class="badge badge--neutral">${escapeHTML(m.kind)}</span></h4>
                <p><strong>Vaše prvotní volba:</strong> ${escapeHTML(m.studentAnswer)}</p>
                <p><strong>Správné právní řešení:</strong> ${escapeHTML(m.correctAnswer)}</p>
                <p><strong>Právní odůvodnění:</strong> ${escapeHTML(m.explanation)}</p>
                ${m.citations ? `<p style="font-family:var(--font-mono);font-size:0.8rem;color:#475569;"><strong>Prameny a judikatura:</strong> ${escapeHTML(m.citations)}</p>` : ''}
              </article>
            `;
          })
          .join('');
      }
    }

    const recEl = document.getElementById('report-recommendations');
    if (recEl) {
      recEl.innerHTML = assessmentData.recommendations
        .map(function (r) {
          return `<p><strong>${escapeHTML(r.title)}:</strong> ${escapeHTML(r.text)}</p>`;
        })
        .join('');
    }
  }

  global.DGAssessment = {
    buildAssessmentData,
    renderAssessmentScreen
  };
})(window);
