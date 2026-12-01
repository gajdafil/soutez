/**
 * DG COMP: Strážci vnitřního trhu
 * Vizualizace institucionálního rámce EU a přehledná mapa vnitřního trhu
 */
(function (global) {
  'use strict';

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderInstitutionsView(institutions, unlockedIds) {
    const list = Array.isArray(institutions)
      ? institutions
      : institutions && Array.isArray(institutions.institutions)
        ? institutions.institutions
        : [];
    const unlockedSet = new Set(Array.isArray(unlockedIds) ? unlockedIds : []);

    if (list.length === 0) {
      return '<div class="empty-state"><p>Seznam institucí není k dispozici.</p></div>';
    }

    const cardsHTML = list
      .map(function (inst) {
        const isUnlocked = unlockedSet.size === 0 || unlockedSet.has(inst.id);
        if (!isUnlocked) {
          return [
            '<article class="pillar-box" style="opacity:0.7;">',
            '<span class="badge badge--gold">Odemkne se v pozdější kapitole</span>',
            '<h3 style="margin-top:0.45rem;">' + escapeHTML(inst.name) + '</h3>',
            '<p>' + escapeHTML(inst.role) + '</p>',
            '</article>'
          ].join('');
        }

        return [
          '<article class="pillar-box">',
          '<span class="badge badge--blue">Aktivní orgán / instance</span>',
          '<h3 style="margin-top:0.45rem;">' + escapeHTML(inst.name) + '</h3>',
          '<p style="margin-bottom:0.55rem;">' + escapeHTML(inst.role) + '</p>',
          '<p style="margin-bottom:0.55rem;"><strong>Pravomoci:</strong> ' + escapeHTML(inst.powers) + '</p>',
          '<p style="margin-bottom:0.55rem;"><strong>Právní základ:</strong> ' + escapeHTML(inst.legalBasis) + '</p>',
          '<p style="margin:0;"><strong>Vztahy v systému:</strong> ' + escapeHTML(inst.relations) + '</p>',
          '</article>'
        ].join('');
      })
      .join('');

    return [
      '<div style="margin-bottom:1rem;padding:0.85rem 1rem;background:#eef4fc;border-left:4px solid #004494;border-radius:4px;">',
      '<strong>Architektura prosazování soutěžního práva EU:</strong> Evropská komise (DG COMP) rozhoduje o porušení čl. 101 a 102 SFEU, fúzích a státních podporách, spolupracuje s národními orgány v síti ECN a její rozhodnutí přezkoumávají Tribunál a Soudní dvůr EU.',
      '</div>',
      '<div class="home-pillars">' + cardsHTML + '</div>'
    ].join('');
  }

  function renderMarketMapSVG() {
    return [
      '<div class="market-map-interactive" data-dg-map-upgraded="1">',
      '<div class="market-map-canvas-wrap" style="overflow-x:auto;">',
      '<svg viewBox="0 0 1040 620" width="100%" height="auto" role="img" aria-label="Schematická mapa členských států vnitřního trhu EU" style="display:block;min-width:680px;max-height:540px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;">',
      '<defs>',
      '<pattern id="marketGridPattern" width="26" height="26" patternUnits="userSpaceOnUse">',
      '<path d="M 26 0 L 0 0 0 26" fill="none" stroke="#e2e8f0" stroke-width="0.7" />',
      '</pattern>',
      '<marker id="arrowBlue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">',
      '<path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#004494" />',
      '</marker>',
      '<marker id="arrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">',
      '<path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#b45309" />',
      '</marker>',
      '<marker id="arrowNavy" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">',
      '<path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#002366" />',
      '</marker>',
      '</defs>',

      '<rect width="1040" height="620" fill="url(#marketGridPattern)" />',

      '<g>',
      '<rect x="24" y="20" width="224" height="54" rx="8" fill="#eff6ff" stroke="#93c5fd" stroke-width="1.5" />',
      '<text x="136" y="42" text-anchor="middle" font-size="12" font-weight="700" fill="#1e40af" letter-spacing="0.06em">SEVERNÍ PRŮLIV</text>',
      '<text x="136" y="59" text-anchor="middle" font-size="10.5" fill="#3b82f6">Námořní a energetický uzel EU</text>',
      '</g>',

      '<g class="map-zone" data-map-info="nordmark" style="cursor:pointer;">',
      '<rect x="276" y="20" width="440" height="166" rx="10" fill="#eef4fc" stroke="#004494" stroke-width="2" />',
      '<text x="296" y="46" font-size="13.5" font-weight="700" fill="#002366">NORDMARK · Členský stát EU</text>',
      '<text x="296" y="65" font-size="10.8" fill="#475569">8,5 mil. obyv. · Přístavy, větrná energetika, logistika</text>',
      '<line x1="296" y1="76" x2="696" y2="76" stroke="#cbd5e1" stroke-width="1" />',
      '<circle cx="303" cy="96" r="4.5" fill="#004494" />',
      '<text x="316" y="100" font-size="11.5" font-weight="600" fill="#0f172a">NordWind Energy ASA (větrné elektrárny)</text>',
      '<circle cx="303" cy="122" r="4.5" fill="#004494" />',
      '<text x="316" y="126" font-size="11.5" font-weight="600" fill="#0f172a">NordExpress Logistics AB &amp; NordChem</text>',
      '<circle cx="303" cy="148" r="4.5" fill="#004494" />',
      '<text x="316" y="152" font-size="11.5" font-weight="600" fill="#0f172a">Distribuce ValdoTrack (severní region)</text>',
      '</g>',

      '<g class="map-zone" data-map-info="valdorie" style="cursor:pointer;">',
      '<rect x="24" y="232" width="540" height="204" rx="10" fill="#fffbeb" stroke="#b45309" stroke-width="2.5" />',
      '<text x="44" y="258" font-size="13.5" font-weight="700" fill="#78350f">REPUBLIKA VALDORIE · Členský stát EU (hlavní spis)</text>',
      '<text x="44" y="277" font-size="10.8" fill="#78350f">11,2 mil. obyv. · ÚOHS Valdorie · Ocelářství, cloud, zdravotnictví</text>',
      '<line x1="44" y1="288" x2="544" y2="288" stroke="#fcd34d" stroke-width="1.2" />',
      '<circle cx="51" cy="308" r="4.5" fill="#b45309" />',
      '<text x="64" y="312" font-size="11.5" font-weight="600" fill="#0f172a">VMPIF (veřejné pojištění) · ValdoLab &amp; ValdoCloud SE</text>',
      '<circle cx="51" cy="334" r="4.5" fill="#b45309" />',
      '<text x="64" y="338" font-size="11.5" font-weight="600" fill="#0f172a">TransRail Valdoria a.s. · ValdoTrack a.s.</text>',
      '<circle cx="51" cy="360" r="4.5" fill="#b45309" />',
      '<text x="64" y="364" font-size="11.5" font-weight="600" fill="#0f172a">HelionGrid Renewables · ValdoSteel a.s. · VDB</text>',
      '<circle cx="51" cy="386" r="4.5" fill="#b45309" />',
      '<text x="64" y="390" font-size="11.5" font-weight="600" fill="#0f172a">ValdoDrive Systems a.s. (elektromotory) · ValdoCathode</text>',
      '<circle cx="51" cy="412" r="4.5" fill="#b45309" />',
      '<text x="64" y="416" font-size="11.5" font-weight="600" fill="#0f172a">Optický uzel Valdoris (páteřní datové trasy)</text>',
      '</g>',

      '<g class="map-zone" data-map-info="borealia" style="cursor:pointer;">',
      '<rect x="604" y="232" width="412" height="180" rx="10" fill="#eef4fc" stroke="#004494" stroke-width="2" />',
      '<text x="624" y="258" font-size="13.5" font-weight="700" fill="#002366">BOREALIA · Členský stát EU</text>',
      '<text x="624" y="277" font-size="10.8" fill="#475569">5,4 mil. obyv. · Přeshraniční tendry, železnice, baterie</text>',
      '<line x1="624" y1="288" x2="996" y2="288" stroke="#cbd5e1" stroke-width="1" />',
      '<circle cx="631" cy="312" r="4.5" fill="#004494" />',
      '<text x="644" y="316" font-size="11.5" font-weight="600" fill="#0f172a">BorealMed Lab s.r.o. &amp; BorealHost s.r.o.</text>',
      '<circle cx="631" cy="342" r="4.5" fill="#004494" />',
      '<text x="644" y="346" font-size="11.5" font-weight="600" fill="#0f172a">BorealCargo s.r.o. (železniční uzel)</text>',
      '<circle cx="631" cy="372" r="4.5" fill="#004494" />',
      '<text x="644" y="376" font-size="11.5" font-weight="600" fill="#0f172a">BorealCell s.r.o. (startup · obrat 14 mil. EUR)</text>',
      '</g>',

      '<g class="map-zone" data-map-info="aurelia" style="cursor:pointer;">',
      '<rect x="24" y="480" width="676" height="118" rx="10" fill="#f1f5f9" stroke="#002366" stroke-width="2" />',
      '<text x="44" y="506" font-size="13.5" font-weight="700" fill="#002366">AURELIA · Členský stát EU</text>',
      '<text x="44" y="525" font-size="10.8" fill="#475569">19,0 mil. obyv. · Automobilový, bateriový a zdravotnický průmysl</text>',
      '<line x1="44" y1="536" x2="680" y2="536" stroke="#cbd5e1" stroke-width="1" />',
      '<circle cx="51" cy="558" r="4.5" fill="#002366" />',
      '<text x="64" y="562" font-size="11.5" font-weight="600" fill="#0f172a">MedSupply Europe a.s. · AurelData GmbH · AurelMinerals</text>',
      '<circle cx="51" cy="582" r="4.5" fill="#002366" />',
      '<text x="64" y="586" font-size="11.5" font-weight="600" fill="#0f172a">AurelVolt Mobility SE (71 % na trhu trakčních baterií)</text>',
      '</g>',

      '<circle cx="380" cy="186" r="4" fill="#b45309" />',
      '<line x1="380" y1="186" x2="380" y2="226" stroke="#b45309" stroke-width="2.6" marker-end="url(#arrowAmber)" />',
      '<circle cx="640" cy="186" r="4" fill="#004494" />',
      '<polyline points="640,186 640,209 810,209 810,226" fill="none" stroke="#004494" stroke-width="2.4" stroke-dasharray="6,4" marker-end="url(#arrowBlue)" />',
      '<line x1="568" y1="334" x2="598" y2="334" stroke="#004494" stroke-width="2.4" stroke-dasharray="5,3" marker-start="url(#arrowBlue)" marker-end="url(#arrowBlue)" />',
      '<line x1="340" y1="440" x2="340" y2="474" stroke="#002366" stroke-width="2.6" marker-start="url(#arrowNavy)" marker-end="url(#arrowNavy)" />',

      '<g class="map-zone" data-map-info="legend">',
      '<rect x="724" y="432" width="292" height="166" rx="10" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5" />',
      '<text x="742" y="456" font-size="11.5" font-weight="700" fill="#002366" letter-spacing="0.04em">LEGENDA KORIDORŮ</text>',
      '<line x1="742" y1="478" x2="782" y2="478" stroke="#004494" stroke-width="2.4" stroke-dasharray="5,3" />',
      '<text x="792" y="482" font-size="11" fill="#0f172a">Železniční koridor &amp; trasy</text>',
      '<line x1="742" y1="502" x2="782" y2="502" stroke="#b45309" stroke-width="2.6" />',
      '<text x="792" y="506" font-size="11" fill="#0f172a">Energetika &amp; fúze OZE</text>',
      '<line x1="742" y1="526" x2="782" y2="526" stroke="#002366" stroke-width="2.6" />',
      '<text x="792" y="530" font-size="11" fill="#0f172a">Export oceli &amp; E-mobilita</text>',
      '<rect x="742" y="546" width="15" height="15" rx="3" fill="#fffbeb" stroke="#b45309" stroke-width="2" />',
      '<text x="766" y="558" font-size="10.8" fill="#334155">Hlavní spisová jurisdikce</text>',
      '<text x="742" y="582" font-size="10" fill="#64748b">Všechny státy jsou členy vnitřního trhu EU.</text>',
      '</g>',
      '</svg>',
      '</div>',

      '<div class="market-map-details" style="margin-top:0.85rem;padding:0.85rem 1rem;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;font-size:0.92rem;">',
      '<strong>Přehled přeshraničních vazeb (kliknutím na stát v mapě zvýrazníte související kapitoly):</strong>',
      '<ul style="margin:0.4rem 0 0;padding-left:1.2rem;">',
      '<li data-map-detail="nordmark valdorie borealia aurelia"><strong>Kapitoly 1–2 (Kartely, ECN a vertikální omezení):</strong> přeshraniční tendry a nákladní koridor mezi Nordmarkem, Valdorii, Borealií a Aurelií; dotčena pravomoc Komise i sítě ECN.</li>',
      '<li data-map-detail="valdorie borealia"><strong>Kapitola 3 (Zneužití dominance):</strong> trhy cloudové infrastruktury (IaaS), databázových modulů a optických tras mezi Valdorisem a Borealií.</li>',
      '<li data-map-detail="nordmark valdorie"><strong>Kapitola 4 (Kontrola spojování podniků):</strong> akvizice HelionGrid Renewables společností NordWind Energy ASA (obraty nad prahy čl. 1 odst. 2 nařízení č. 139/2004).</li>',
      '<li data-map-detail="valdorie borealia aurelia"><strong>Kapitoly 5–6 (Státní podpory a komplexní případ elektromobility):</strong> exportní toky speciální oceli a ekosystém trakčních baterií napříč Valdorii, Borealií a Aurelií.</li>',
      '</ul>',
      '</div>',
      '</div>'
    ].join('');
  }

  document.addEventListener('click', function (e) {
    const zone = e.target.closest('.map-zone[data-map-info]');
    if (!zone) return;
    const key = zone.getAttribute('data-map-info');
    if (!key || key === 'legend') return;

    const wrap = zone.closest('.market-map-interactive');
    if (!wrap) return;

    wrap.querySelectorAll('[data-map-detail]').forEach(function (li) {
      const states = (li.getAttribute('data-map-detail') || '').split(/\s+/);
      const match = states.includes(key);
      li.style.background = match ? '#eef4fc' : 'transparent';
      li.style.padding = match ? '0.25rem 0.4rem' : '0';
      li.style.borderRadius = '4px';
    });
  });

  global.DGVisuals = {
    renderInstitutionsView: renderInstitutionsView,
    renderMarketMapSVG: renderMarketMapSVG,
    renderMarketMap: renderMarketMapSVG
  };
})(window);
