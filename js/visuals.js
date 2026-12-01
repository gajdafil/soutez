/**
 * DG COMP: Strážci vnitřního trhu
 * Vizualizace institucionálního rámce EU a přehledná mapa vnitřního trhu
 * (bez přetékání textů a křížení linek přes popisky subjektů)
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

  function renderInstitutionsView(institutions, unlockedIds) {
    const list = Array.isArray(institutions) ? institutions : [];
    const unlockedSet = new Set(Array.isArray(unlockedIds) ? unlockedIds : []);

    if (list.length === 0) {
      return '<div class="empty-state"><p>Seznam institucí není k dispozici.</p></div>';
    }

    const cardsHTML = list
      .map(function (inst) {
        const isUnlocked = unlockedSet.size === 0 || unlockedSet.has(inst.id);
        if (!isUnlocked) {
          return `
            <article class="pillar-box" style="opacity:0.7;">
              <span class="badge badge--gold">Odemkne se v pozdější kapitole</span>
              <h3 style="margin-top:0.45rem;">${escapeHTML(inst.name)}</h3>
              <p>${escapeHTML(inst.role)}</p>
            </article>
          `;
        }

        return `
          <article class="pillar-box">
            <span class="badge badge--blue">Aktivní orgán / instance</span>
            <h3 style="margin-top:0.45rem;">${escapeHTML(inst.name)}</h3>
            <p style="margin-bottom:0.55rem;">${escapeHTML(inst.role)}</p>
            <p style="margin-bottom:0.55rem;"><strong>Pravomoci:</strong> ${escapeHTML(inst.powers)}</p>
            <p style="margin-bottom:0.55rem;"><strong>Právní základ:</strong> ${escapeHTML(inst.legalBasis)}</p>
            <p style="margin:0;"><strong>Vztahy v systému:</strong> ${escapeHTML(inst.relations)}</p>
          </article>
        `;
      })
      .join('');

    return `
      <div style="margin-bottom:1rem;padding:0.85rem 1rem;background:#eef4fc;border-left:4px solid #004494;border-radius:4px;">
        <strong>Architektura prosazování soutěžního práva EU:</strong> Evropská komise (DG COMP) rozhoduje o porušení čl. 101 a 102 SFEU, fúzích a státních podporách, spolupracuje s národními orgány v síti ECN a její rozhodnutí přezkoumávají Tribunál a Soudní dvůr EU.
      </div>
      <div class="home-pillars">${cardsHTML}</div>
    `;
  }

  function renderMarketMapSVG() {
    return `
      <div class="market-map-interactive">
        <div class="market-map-canvas-wrap">
          <svg
            viewBox="0 0 980 560"
            width="100%"
            height="auto"
            role="img"
            aria-label="Schematická mapa členských států vnitřního trhu EU a přeshraničních koridorů v simulaci DG COMP"
            style="display:block;max-height:460px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;"
          >
            <defs>
              <pattern id="marketGridPattern" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#e2e8f0" stroke-width="0.7" />
              </pattern>

              <marker id="arrowBlue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#004494" />
              </marker>

              <marker id="arrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#b45309" />
              </marker>

              <marker id="arrowNavy" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#002366" />
              </marker>
            </defs>

            <!-- Podkladová síť a mořská oblast Severního průlivu -->
            <rect width="980" height="560" fill="url(#marketGridPattern)" />
            <rect x="18" y="16" width="215" height="44" rx="6" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="125" y="35" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1e40af" letter-spacing="0.06em">SEVERNÍ PRŮLIV</text>
            <text x="125" y="50" text-anchor="middle" font-size="10" fill="#3b82f6">Námořní a energetický uzel EU</text>

            <!-- 1. NORDMARK (nahoře uprostřed) -->
            <g class="map-zone" data-map-info="nordmark">
              <polygon
                points="285,22 545,22 572,158 258,158"
                fill="#eef4fc"
                stroke="#004494"
                stroke-width="2"
              />
              <text x="415" y="45" text-anchor="middle" font-size="13" font-weight="700" fill="#002366">NORDMARK (členský stát EU)</text>
              <text x="415" y="62" text-anchor="middle" font-size="10.5" fill="#475569">8,5 mil. obyv. · Přístavy, větrná energetika, logistika</text>

              <circle cx="282" cy="88" r="4.5" fill="#004494" />
              <text x="293" y="92" font-size="11" font-weight="600" fill="#0f172a">NordWind Energy ASA (větrné elektrárny)</text>

              <circle cx="282" cy="112" r="4.5" fill="#004494" />
              <text x="293" y="116" font-size="11" font-weight="600" fill="#0f172a">NordExpress Logistics AB &amp; NordChem</text>

              <circle cx="282" cy="136" r="4.5" fill="#004494" />
              <text x="293" y="140" font-size="11" font-weight="600" fill="#0f172a">Distribuce ValdoTrack (severní region)</text>
            </g>

            <!-- 2. REPUBLIKA VALDORIE (vlevo uprostřed – hlavní jurisdikce) -->
            <g class="map-zone" data-map-info="valdorie">
              <polygon
                points="32,188 552,188 574,412 32,412"
                fill="#fffbeb"
                stroke="#b45309"
                stroke-width="2.5"
              />
              <text x="54" y="213" font-size="13.5" font-weight="700" fill="#78350f">REPUBLIKA VALDORIE (členský stát EU · hlavní spis)</text>
              <text x="54" y="230" font-size="10.5" fill="#78350f">11,2 mil. obyv. · ÚOHS Valdorie · Ocelářství, cloud, zdravotnictví</text>

              <circle cx="58" cy="256" r="4.5" fill="#b45309" />
              <text x="70" y="260" font-size="11" font-weight="600" fill="#0f172a">VMPIF (veřejné pojištění) · ValdoLab &amp; ValdoCloud SE</text>

              <circle cx="58" cy="284" r="4.5" fill="#b45309" />
              <text x="70" y="288" font-size="11" font-weight="600" fill="#0f172a">TransRail Valdoria a.s. · ValdoTrack a.s.</text>

              <circle cx="58" cy="312" r="4.5" fill="#b45309" />
              <text x="70" y="316" font-size="11" font-weight="600" fill="#0f172a">HelionGrid Renewables · ValdoSteel a.s. · VDB</text>

              <circle cx="58" cy="340" r="4.5" fill="#b45309" />
              <text x="70" y="344" font-size="11" font-weight="600" fill="#0f172a">ValdoDrive Systems a.s. (elektromotory) · ValdoCathode</text>

              <circle cx="58" cy="368" r="4.5" fill="#b45309" />
              <text x="70" y="372" font-size="11" font-weight="600" fill="#0f172a">Optický uzel Valdoris (páteřní trasy)</text>
            </g>

            <!-- 3. BOREALIA (vpravo nahoře / uprostřed) -->
            <g class="map-zone" data-map-info="borealia">
              <polygon
                points="606,188 958,188 958,368 606,368"
                fill="#eef4fc"
                stroke="#004494"
                stroke-width="2"
              />
              <text x="626" y="213" font-size="13" font-weight="700" fill="#002366">BOREALIA (členský stát EU)</text>
              <text x="626" y="230" font-size="10.5" fill="#475569">5,4 mil. obyv. · Přeshraniční tendry, železnice, baterie</text>

              <circle cx="630" cy="258" r="4.5" fill="#004494" />
              <text x="642" y="262" font-size="11" font-weight="600" fill="#0f172a">BorealMed Lab s.r.o. &amp; BorealHost s.r.o.</text>

              <circle cx="630" cy="288" r="4.5" fill="#004494" />
              <text x="642" y="292" font-size="11" font-weight="600" fill="#0f172a">BorealCargo s.r.o. (železniční uzel)</text>

              <circle cx="630" cy="318" r="4.5" fill="#004494" />
              <text x="642" y="322" font-size="11" font-weight="600" fill="#0f172a">BorealCell s.r.o. (startup · obrat 14 mil. EUR)</text>
            </g>

            <!-- 4. AURELIA (dole vlevo) -->
            <g class="map-zone" data-map-info="aurelia">
              <polygon
                points="32,438 688,438 688,542 32,542"
                fill="#f1f5f9"
                stroke="#002366"
                stroke-width="2"
              />
              <text x="54" y="463" font-size="13" font-weight="700" fill="#002366">AURELIA (členský stát EU)</text>
              <text x="54" y="480" font-size="10.5" fill="#475569">19,0 mil. obyv. · Automobilový, bateriový a zdravotnický průmysl</text>

              <circle cx="58" cy="504" r="4.5" fill="#002366" />
              <text x="70" y="508" font-size="11" font-weight="600" fill="#0f172a">MedSupply Europe a.s. · AurelData GmbH · AurelMinerals</text>

              <circle cx="58" cy="526" r="4.5" fill="#002366" />
              <text x="70" y="530" font-size="11" font-weight="600" fill="#0f172a">AurelVolt Mobility SE (71 % na trhu trakčních baterií)</text>
            </g>

            <!-- Čisté koridorové spojnice vedené mimo textová pole -->
            <!-- Koridor 1 (čárkovaná modrá): Železniční koridor Nordmark -> Valdorie -> Borealia (veden vpravo uvnitř Valdoří a přes hranici) -->
            <polyline
              points="528,158 528,288 602,288"
              fill="none"
              stroke="#004494"
              stroke-width="2.2"
              stroke-dasharray="6,4"
              marker-end="url(#arrowBlue)"
            />

            <!-- Koridor 2 (plná jantarová): Přenosová soustava OZE Nordmark -> Valdorie (veden v pravém okraji polygonu) -->
            <line
              x1="485"
              y1="158"
              x2="485"
              y2="312"
              stroke="#b45309"
              stroke-width="2.4"
              marker-end="url(#arrowAmber)"
            />

            <!-- Koridor 3 (plná tmavě modrá): Obchodní a dodavatelské vazby Valdorie <-> Aurelia -->
            <line
              x1="435"
              y1="412"
              x2="435"
              y2="436"
              stroke="#002366"
              stroke-width="2.4"
              marker-start="url(#arrowNavy)"
              marker-end="url(#arrowNavy)"
            />

            <!-- LEGENDA KORIDORŮ (vpravo dole, přehledně oddělená) -->
            <g class="map-zone" data-map-info="legend">
              <rect x="712" y="388" width="246" height="154" rx="8" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5" />
              <text x="728" y="410" font-size="11.5" font-weight="700" fill="#002366" letter-spacing="0.04em">LEGENDA KORIDORŮ</text>

              <line x1="728" y1="430" x2="764" y2="430" stroke="#004494" stroke-width="2.2" stroke-dasharray="5,3" />
              <text x="774" y="434" font-size="10.5" fill="#0f172a">Železniční koridor &amp; trasy</text>

              <line x1="728" y1="452" x2="764" y2="452" stroke="#b45309" stroke-width="2.4" />
              <text x="774" y="456" font-size="10.5" fill="#0f172a">Energetika &amp; fúze OZE</text>

              <line x1="728" y1="474" x2="764" y2="474" stroke="#002366" stroke-width="2.4" />
              <text x="774" y="478" font-size="10.5" fill="#0f172a">Export oceli &amp; E-mobilita</text>

              <rect x="728" y="492" width="14" height="14" rx="2" fill="#fffbeb" stroke="#b45309" stroke-width="1.8" />
              <text x="750" y="503" font-size="10" fill="#334155">Hlavní spisová jurisdikce</text>

              <text x="728" y="527" font-size="9.5" fill="#64748b">Všechny státy jsou součástí vnitřního trhu EU.</text>
            </g>
          </svg>
        </div>

        <div class="market-map-details" style="margin-top:0.85rem;padding:0.85rem 1rem;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;font-size:0.92rem;">
          <strong>Přehled přeshraničních vazeb:</strong>
          <ul style="margin:0.4rem 0 0;padding-left:1.2rem;">
            <li><strong>Kapitoly 1–2 (Kartely, ECN a vertikální omezení):</strong> přeshraniční tendry a nákladní koridor mezi Nordmarkem, Valdorii, Borealií a Aurelií; dotčena pravomoc Komise i sítí ECN.</li>
            <li><strong>Kapitola 3 (Zneužití dominance):</strong> trhy cloudové infrastruktury (IaaS), databázových modulů a optických tras mezi Valdorisem a Borealií.</li>
            <li><strong>Kapitola 4 (Kontrola spojování podniků):</strong> akvizice HelionGrid Renewables společností NordWind Energy ASA (obraty nad prahy čl. 1 odst. 2 nařízení č. 139/2004).</li>
            <li><strong>Kapitoly 5–6 (Státní podpory a komplexní případ elektromobility):</strong> exportní toky speciální oceli a ekosystém trakčních baterií napříč Valdorii, Borealií a Aurelií.</li>
          </ul>
        </div>
      </div>
    `;
  }

  global.DGVisuals = {
    renderInstitutionsView,
    renderMarketMapSVG
  };
})(window);
