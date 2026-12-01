/**
 * DG COMP: Strážci vnitřního trhu
 * Vlastní SVG vizualizace: mapa fiktivního evropského hospodářského prostoru,
 * postupně odemykaná institucionální mapa EU a analytické ekonomické grafy (čl. 10, 11.2)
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

  /**
   * Statická (neinteraktivní) ilustrativní mapa fiktivního evropského hospodářského prostoru (čl. 10)
   */
  function renderMarketMapSVG() {
    return `
      <svg viewBox="0 0 920 560" role="img" aria-label="Mapa fiktivního hospodářského prostoru EU: Nordmark, Republika Valdorie, Borealia a Aurelia">
        <defs>
          <pattern id="seaGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#dbeafe" stroke-width="0.8"/>
          </pattern>
          <marker id="arrowBlue" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#003399"/>
          </marker>
          <marker id="arrowGold" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#9f7914"/>
          </marker>
        </defs>

        <!-- Pozadí moře a pevniny -->
        <rect x="0" y="0" width="920" height="560" fill="#eef6ff"/>
        <rect x="0" y="0" width="920" height="560" fill="url(#seaGrid)"/>

        <!-- Severní moře (vlevo nahoře) -->
        <text x="68" y="62" font-size="13" font-weight="700" fill="#3b82f6" letter-spacing="1.5">SEVERNÍ PRŮLIV EU</text>

        <!-- 1. ČLENSKÝ STÁT: NORDMARK (Sever) -->
        <path d="M 210 38 L 490 38 L 510 145 L 225 162 L 185 110 Z" fill="#dbeafe" stroke="#1e3a8a" stroke-width="2.2"/>
        <text x="242" y="68" font-size="16" font-weight="800" fill="#0b1f3a">NORDMARK (členský stát EU)</text>
        <text x="242" y="86" font-size="11.5" fill="#334155">8,5 mil. obyv. · Přístavy, větrná energetika, veřejná doprava</text>
        <!-- Sídla v Nordmarku -->
        <circle cx="265" cy="118" r="5" fill="#003399"/>
        <text x="275" y="122" font-size="11.5" font-weight="700" fill="#0f172a">NordWind Energy ASA (větrné parky)</text>
        <circle cx="395" cy="138" r="5" fill="#003399"/>
        <text x="405" y="142" font-size="11.5" font-weight="700" fill="#0f172a">NordExpress &amp; NordTransit</text>

        <!-- 2. ČLENSKÝ STÁT: REPUBLIKA VALDORIE (Střed – hlavní dějiště) -->
        <path d="M 185 170 L 515 152 L 545 352 L 210 375 L 155 275 Z" fill="#fef9c3" stroke="#9f7914" stroke-width="2.8"/>
        <text x="210" y="198" font-size="17" font-weight="800" fill="#0b1f3a">REPUBLIKA VALDORIE (členský stát EU)</text>
        <text x="210" y="216" font-size="11.5" fill="#334155">11,2 mil. obyv. · ÚOHS Valdorie · Průmysl, ocel, datová centra</text>

        <circle cx="240" cy="245" r="5" fill="#9f7914"/>
        <text x="250" y="249" font-size="11.5" font-weight="700" fill="#0f172a">Valdoris: VMPIF, ValdoLab &amp; ValdoCloud</text>

        <circle cx="240" cy="276" r="5" fill="#9f7914"/>
        <text x="250" y="280" font-size="11.5" font-weight="700" fill="#0f172a">TransRail Valdoria &amp; ValdoTrack</text>

        <circle cx="240" cy="307" r="5" fill="#9f7914"/>
        <text x="250" y="311" font-size="11.5" font-weight="700" fill="#0f172a">HelionGrid Renewables &amp; ValdoSteel (VDB)</text>

        <circle cx="240" cy="338" r="5" fill="#9f7914"/>
        <text x="250" y="342" font-size="11.5" font-weight="700" fill="#0f172a">ValdoDrive Systems a.s. (elektromotory)</text>

        <!-- 3. ČLENSKÝ STÁT: BOREALIA (Východ) -->
        <path d="M 522 145 L 860 130 L 875 340 L 552 350 Z" fill="#e0e7ff" stroke="#1e3a8a" stroke-width="2.2"/>
        <text x="565" y="168" font-size="16" font-weight="800" fill="#0b1f3a">BOREALIA (členský stát EU)</text>
        <text x="565" y="186" font-size="11.5" fill="#334155">5,4 mil. obyv. · Regionální trh propojený s Valdorii</text>

        <circle cx="585" cy="222" r="5" fill="#003399"/>
        <text x="595" y="226" font-size="11.5" font-weight="700" fill="#0f172a">BorealMed Lab &amp; BorealHost s.r.o.</text>

        <circle cx="585" cy="256" r="5" fill="#003399"/>
        <text x="595" y="260" font-size="11.5" font-weight="700" fill="#0f172a">BorealCargo s.r.o. (železniční uzel)</text>

        <circle cx="585" cy="292" r="5" fill="#003399"/>
        <text x="595" y="296" font-size="11.5" font-weight="700" fill="#0f172a">BorealCell s.r.o. (bateriové články)</text>

        <!-- 4. ČLENSKÝ STÁT: AURELIA (Jih) -->
        <path d="M 195 385 L 660 365 L 685 525 L 175 525 Z" fill="#e2e8f0" stroke="#1e3a8a" stroke-width="2.2"/>
        <text x="220" y="414" font-size="16" font-weight="800" fill="#0b1f3a">AURELIA (členský stát EU)</text>
        <text x="220" y="432" font-size="11.5" fill="#334155">19,0 mil. obyv. · Automobilový, bateriový a zdravotnický průmysl</text>

        <circle cx="242" cy="464" r="5" fill="#003399"/>
        <text x="252" y="468" font-size="11.5" font-weight="700" fill="#0f172a">MedSupply Europe a.s. &amp; AurelData GmbH</text>

        <circle cx="242" cy="496" r="5" fill="#003399"/>
        <text x="252" y="500" font-size="11.5" font-weight="700" fill="#0f172a">AurelVolt Mobility SE (dominantní výrobce trakčních baterií)</text>

        <!-- OBCHODNÍ A INFRASTRUKTURNÍ KORIDORY -->
        <!-- Železniční koridor Nordmark - Valdorie - Borealia -->
        <path d="M 385 144 L 385 272 L 578 256" fill="none" stroke="#003399" stroke-width="3" stroke-dasharray="7,4" marker-end="url(#arrowBlue)"/>
        <!-- Vysokonapěťové propojení Sever - Jih -->
        <path d="M 265 124 L 265 300" fill="none" stroke="#9f7914" stroke-width="2.8" marker-end="url(#arrowGold)"/>
        <!-- Export oceli a bateriový řetězec Valdorie <-> Aurelia -->
        <path d="M 430 342 L 430 486" fill="none" stroke="#003399" stroke-width="2.8" marker-start="url(#arrowBlue)" marker-end="url(#arrowBlue)"/>

        <!-- Legenda (vpravo dole) -->
        <rect x="698" y="372" width="204" height="155" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="1.2"/>
        <text x="710" y="394" font-size="12" font-weight="800" fill="#0b1f3a">LEGENDA KORIDORŮ</text>

        <line x1="710" y1="414" x2="742" y2="414" stroke="#003399" stroke-width="3" stroke-dasharray="6,3"/>
        <text x="750" y="418" font-size="10.5" fill="#1e293b">Nákladní železniční koridor</text>

        <line x1="710" y1="438" x2="742" y2="438" stroke="#9f7914" stroke-width="2.8"/>
        <text x="750" y="442" font-size="10.5" fill="#1e293b">Přenosová soustava OZE</text>

        <line x1="710" y1="462" x2="742" y2="462" stroke="#003399" stroke-width="2.8"/>
        <text x="750" y="466" font-size="10.5" fill="#1e293b">Export oceli &amp; E-mobility</text>

        <rect x="710" y="482" width="14" height="14" fill="#fef9c3" stroke="#9f7914" stroke-width="1.5"/>
        <text x="732" y="493" font-size="10.5" fill="#1e293b">Hlavní jurisdikce: Valdorie</text>

        <text x="710" y="516" font-size="10" fill="#64748b">Všechny státy jsou členy vnitřního trhu EU.</text>
      </svg>
    `;
  }

  /**
   * Postupně odemykaná institucionální mapa soutěžního práva EU (čl. 10)
   */
  function renderInstitutionsView(institutionsList, unlockedIds) {
    const unlockedSet = new Set(unlockedIds || []);

    const diagramSVG = `
      <div class="chart-box" style="margin-bottom: 1.15rem;">
        <div class="chart-box__title">Schéma oddělení správních a soudních pravomocí v soutěžním právu EU</div>
        <svg viewBox="0 0 880 185" role="img" aria-label="Institucionální schéma EU">
          <!-- Správní prosazování (levá a střední část) -->
          <rect x="16" y="18" width="250" height="62" rx="6" fill="#0b1f3a" stroke="#c59b27" stroke-width="2"/>
          <text x="141" y="44" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">Evropská komise (Kolegium)</text>
          <text x="141" y="64" text-anchor="middle" font-size="11" fill="#fde68a">Formální rozhodnutí, pokuty, fúze, podpory</text>

          <rect x="16" y="106" width="250" height="62" rx="6" fill="#e8eef9" stroke="#003399" stroke-width="1.8"/>
          <text x="141" y="132" text-anchor="middle" font-size="13" font-weight="700" fill="#003399">DG COMP (Vyšetřovací aparát)</text>
          <text x="141" y="152" text-anchor="middle" font-size="11" fill="#1e293b">Šetření, inspekce, ekonomická analýza</text>

          <line x1="141" y1="106" x2="141" y2="82" stroke="#003399" stroke-width="2"/>

          <!-- ECN a NSA -->
          <rect x="315" y="18" width="240" height="62" rx="6" fill="#f8fafc" stroke="#475569" stroke-width="1.8"/>
          <text x="435" y="44" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">Evropská síť (ECN)</text>
          <text x="435" y="64" text-anchor="middle" font-size="11" fill="#475569">Koordinace a alokace případů (nař. 1/2003)</text>

          <rect x="315" y="106" width="240" height="62" rx="6" fill="#f8fafc" stroke="#475569" stroke-width="1.8"/>
          <text x="435" y="132" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">Vnitrostátní soutěžní orgány (NSA)</text>
          <text x="435" y="152" text-anchor="middle" font-size="11" fill="#475569">Paralelní aplikace čl. 101 a 102 SFEU</text>

          <line x1="266" y1="49" x2="315" y2="49" stroke="#475569" stroke-width="1.8" stroke-dasharray="4,3"/>
          <line x1="435" y1="106" x2="435" y2="80" stroke="#475569" stroke-width="1.8"/>

          <!-- Soudní přezkum (pravá část) -->
          <rect x="605" y="18" width="258" height="62" rx="6" fill="#fefce8" stroke="#9f7914" stroke-width="2"/>
          <text x="734" y="44" text-anchor="middle" font-size="13" font-weight="700" fill="#713f12">Tribunál (1. stupeň přezkumu)</text>
          <text x="734" y="64" text-anchor="middle" font-size="11" fill="#713f12">Žaloby na neplatnost (čl. 263) &amp; pokuty (čl. 261)</text>

          <rect x="605" y="106" width="258" height="62" rx="6" fill="#fefce8" stroke="#9f7914" stroke-width="2"/>
          <text x="734" y="132" text-anchor="middle" font-size="13" font-weight="700" fill="#713f12">Soudní dvůr Evropské unie (SDEU)</text>
          <text x="734" y="152" text-anchor="middle" font-size="11" fill="#713f12">Kasační opravné prostředky &amp; předběžné otázky</text>

          <line x1="555" y1="49" x2="605" y2="49" stroke="#9f7914" stroke-width="2"/>
          <line x1="734" y1="80" x2="734" y2="106" stroke="#9f7914" stroke-width="2"/>
        </svg>
      </div>
    `;

    const cardsHTML = (institutionsList || [])
      .map(function (inst) {
        const isUnlocked = unlockedSet.has(inst.id);
        if (!isUnlocked) {
          return `
            <article class="inst-node inst-node--locked">
              <div class="inst-node__header">
                <h3 class="inst-node__title">${escapeHTML(inst.name)}</h3>
                <span class="badge badge--neutral">Uzamčeno (odemyká se v dalších kapitolách)</span>
              </div>
              <p>Podrobnosti o pravomocech a právním základu této instituce se zpřístupní, jakmile se s ní setkáte v průběhu vyšetřování.</p>
            </article>
          `;
        }
        return `
          <article class="inst-node">
            <div class="inst-node__header">
              <h3 class="inst-node__title">${escapeHTML(inst.name)}</h3>
              <span class="badge badge--blue">Aktivní v spisu</span>
            </div>
            <p><strong>Role v systému EU:</strong> ${escapeHTML(inst.role)}</p>
            <p><strong>Pravomoci a limity:</strong> ${escapeHTML(inst.powers)}</p>
            <p><strong>Právní základ:</strong> <code>${escapeHTML(inst.legalBasis)}</code></p>
            <p><strong>Vztah k ostatním orgánům:</strong> ${escapeHTML(inst.relations)}</p>
          </article>
        `;
      })
      .join('');

    return diagramSVG + `<div class="institutions-grid">${cardsHTML}</div>`;
  }

  /**
   * Generátor analytických ekonomických SVG grafů v dokumentech archivu (čl. 10)
   */
  function renderChartSVG(chartConfig) {
    if (!chartConfig || typeof chartConfig !== 'object') return '';

    if (chartConfig.type === 'bar_shares') {
      const items = Array.isArray(chartConfig.items) ? chartConfig.items : [];
      const rowHeight = 34;
      const svgHeight = 36 + items.length * rowHeight;
      const palette = ['#003399', '#c59b27', '#2b6cb0', '#64748b', '#94a3b8'];

      const rows = items
        .map(function (item, idx) {
          const y = 24 + idx * rowHeight;
          const pct = Math.max(0, Math.min(100, Number(item.value) || 0));
          const barWidth = Math.round((pct / 100) * 360);
          const color = palette[idx % palette.length];
          return `
            <text x="12" y="${y + 15}" font-size="12" font-weight="600" fill="#0f172a">${escapeHTML(item.label)}</text>
            <rect x="230" y="${y + 2}" width="360" height="18" rx="3" fill="#e2e8f0"/>
            <rect x="230" y="${y + 2}" width="${barWidth}" height="18" rx="3" fill="${color}"/>
            <text x="602" y="${y + 15}" font-size="12" font-weight="700" fill="#0b1f3a">${pct.toFixed(1)} %</text>
          `;
        })
        .join('');

      return `
        <div class="chart-box">
          <div class="chart-box__title">${escapeHTML(chartConfig.title || 'Struktura tržních podílů')}</div>
          <svg viewBox="0 0 670 ${svgHeight}" role="img" aria-label="${escapeHTML(chartConfig.title || 'Graf tržních podílů')}">
            ${rows}
          </svg>
          ${chartConfig.caption ? `<p class="chart-box__caption">${escapeHTML(chartConfig.caption)}</p>` : ''}
        </div>
      `;
    }

    if (chartConfig.type === 'cost_benchmarks') {
      const items = Array.isArray(chartConfig.items) ? chartConfig.items : [];
      const maxVal = Math.max.apply(
        null,
        items.map(function (i) {
          return Number(i.value) || 0;
        }).concat([100])
      );
      const rowHeight = 36;
      const svgHeight = 36 + items.length * rowHeight;

      const rows = items
        .map(function (item, idx) {
          const y = 24 + idx * rowHeight;
          const val = Number(item.value) || 0;
          const barWidth = Math.round((val / maxVal) * 330);
          const color = item.highlight === 'danger' ? '#b91c1c' : item.highlight === 'gold' ? '#b45309' : '#003399';
          return `
            <text x="12" y="${y + 15}" font-size="11.5" font-weight="600" fill="#0f172a">${escapeHTML(item.label)}</text>
            <rect x="255" y="${y + 2}" width="330" height="18" rx="3" fill="#e2e8f0"/>
            <rect x="255" y="${y + 2}" width="${barWidth}" height="18" rx="3" fill="${color}"/>
            <text x="595" y="${y + 15}" font-size="11.5" font-weight="700" fill="#0b1f3a">${escapeHTML(item.displayValue || val + ' EUR')}</text>
          `;
        })
        .join('');

      return `
        <div class="chart-box">
          <div class="chart-box__title">${escapeHTML(chartConfig.title || 'Nákladové a cenové srovnání (EUR / jednotka)')}</div>
          <svg viewBox="0 0 680 ${svgHeight}" role="img" aria-label="${escapeHTML(chartConfig.title || 'Nákladový graf')}">
            ${rows}
          </svg>
          ${chartConfig.caption ? `<p class="chart-box__caption">${escapeHTML(chartConfig.caption)}</p>` : ''}
        </div>
      `;
    }

    return '';
  }

  global.DGVisuals = {
    renderMarketMapSVG,
    renderInstitutionsView,
    renderChartSVG
  };
})(window);
