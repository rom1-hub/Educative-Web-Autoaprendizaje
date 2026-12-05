/* COQ — Vocabulario: catálogo, filtros compartidos y búsqueda bilingüe */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const normalize = value => String(value ?? "").toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const normalizeExactTerm = value => String(value ?? "").trim().normalize("NFC").toLocaleLowerCase("fr");
  let catalog = [], selectedWord = null;

  function frenchLabel(entry) {
    const article = String(entry.articleFr || "").trim();
    const word = String(entry.word || "").trim();
    if (!article) return word;
    if (!word) return article;
    if (/['’]$/.test(article)) return article + word;
    return article + " " + word;
  }
  function normalizePartOfSpeech(value) {
    const valueNormalized = normalize(value).replace(/[._-]/g, " ");
    const aliases = {
      noun: "sustantivo", nom: "sustantivo", sustantivo: "sustantivo",
      verb: "verbo", verbe: "verbo", verbo: "verbo",
      adjective: "adjetivo", adjectif: "adjetivo", adjetivo: "adjetivo",
      adverb: "adverbio", adverbe: "adverbio", adverbio: "adverbio",
      expression: "expresión", phrase: "expresión", expresion: "expresión",
      interjection: "interjección", interjeccion: "interjección",
      connector: "conector", connecteur: "conector", conector: "conector"
    };
    return aliases[valueNormalized] || "";
  }
  function inferPartOfSpeech(entry, source, sub) {
    const explicit = normalizePartOfSpeech(entry.partOfSpeech || entry.wordType || entry.grammaticalCategory || entry.pos || "");
    if (explicit) return explicit;

    const article = normalize(entry.articleFr || "").replace(/’/g, "'");
    if (/^(un|une|des|du|de la|de l'|l')$/.test(article)) return "sustantivo";

    const context = normalize([source.id, source.title, sub.id, sub.title].join(" "));
    if (source.id === "common-adverbs" || /\badverbs?\b|\badverbios?\b/.test(context)) return "adverbio";
    if (source.id === "connectors" || /\bconnectors?\b|\bconectores?\b/.test(context)) return "conector";

    const word = String(entry.word || "").trim();
    const translation = normalize(entry.translation || "");
    if (/\s/.test(word)) return "expresión";
    if (/[（(](masculino|femenino)[）)]/.test(translation) ||
        /\b(masculino|femenino)\b/.test(translation) ||
        /\b(adjetivo|adjective|adjectif)\b/.test(translation)) return "adjetivo";

    // Infinitives are detected using both the French form and the Spanish infinitive translation.
    const spanishInfinitive = /(?:^|\s)[^\s]+(?:ar|er|ir)(?:$|\s)/u.test(String(entry.translation || "").toLowerCase());
    const irregularVerbTranslations = /^(ser|estar|tener|hacer|poder|deber|querer|saber|poner|salir|venir|ver|ir|dar|decir|traer|conocer|vivir|morir|abrir|cubrir|escribir|describir|descubrir|ofrecer|recibir|seguir|dormir|sentir|pedir|servir|huir|oír|leer|reír|sonreír)$/iu.test(normalize(entry.translation || ""));
    if (!/\s/.test(word) && /^(se\s+)?[a-zà-ÿ]+(?:er|ir|re|oir)$/iu.test(word) && (spanishInfinitive || irregularVerbTranslations)) return "verbo";

    // Color names without an article are normally being used adjectivally in the color vocabulary.
    if (!/\s/.test(word) && /colou?r|couleur|colores|couleurs/.test(context)) return "adjetivo";

    const knownAdjectives = new Set([
      "beau","belle","bon","bonne","mauvais","mauvaise","grand","grande","petit","petite",
      "jeune","vieux","vieille","nouveau","nouvelle","noir","noire","blanc","blanche",
      "rouge","bleu","bleue","vert","verte","jaune","gris","grise","rose","violet","violette",
      "orange","marron","rapide","facile","difficile","important","importante","possible","impossible",
      "utile","pratique","cher","chère","content","contente","triste","fatigué","fatiguée",
      "heureux","heureuse","malheureux","malheureuse","actif","active","sportif","sportive",
      "enchanté","enchantée","ravi","ravie","désolé","désolée","sérieux","sérieuse"
    ]);
    if (!/\s/.test(word) && knownAdjectives.has(normalize(word))) return "adjetivo";

    // Adjectives with common French endings, only for single-word entries without noun articles.
    if (!/\s/.test(word) && /(?:eux|euse|if|ive|able|ible|el|elle|ien|ienne|ant|ante|ent|ente|al|ale|ique|iste|oire)$/iu.test(word)) {
      return "adjetivo";
    }
    // Multiword terms without a noun article are expressions, not presumed nouns.
    if (/\s/.test(word) || /[!?…]/.test(word)) return "expresión";
    return "palabra";
  }
  function mapCategory(source) {
    return {
      id: source.id, name: source.title,
      subcategories: source.subcategories.map(sub => ({
        id: sub.id, name: sub.title, scene: sub.scene || null,
        words: sub.entries.map(entry => {
          const partOfSpeech = inferPartOfSpeech(entry, source, sub);
          return {
            id: entry.id, french: frenchLabel(entry), lemma: entry.word, spanish: entry.translation,
            articleFr: entry.articleFr || "", articleEs: entry.articleEs || "", genderVariants: entry.genderVariants || null, emoji: entry.emoji || "",
            numberBadge: entry.numberBadge || "",
            partOfSpeech, pluralFr: entry.pluralFr || entry.plural || "",
            adjectiveForms: entry.adjectiveForms || null,
            adjectiveSpanishForms: entry.adjectiveSpanishForms || null,
            detailCategoryLabel: entry.detailCategoryLabel || '',
            categoryId: source.id, categoryName: source.title, subcategoryId: sub.id, subcategoryName: sub.title
          };
        })
      }))
    };
  }
  const getCategory = () => catalog.find(item => item.id === $("vocabulary-category-select").value);
  const getSubcategory = () => getCategory()?.subcategories.find(item => item.id === $("vocabulary-subcategory-select").value);
  const allWords = () => catalog.flatMap(category => category.subcategories.flatMap(subcategory => subcategory.words));
  const selectedWords = () => getSubcategory()?.words || [];

  function populateCategorySelect() {
    const select = $("vocabulary-category-select");
    select.innerHTML = '<option value="" disabled selected>Selecciona una categoría</option>' + catalog.map(item =>
      `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`
    ).join("");
    select.value = "";
    populateSubcategorySelect();
  }
  function populateSubcategorySelect() {
    const category = getCategory();
    const select = $("vocabulary-subcategory-select");
    select.innerHTML = category
      ? '<option value="" disabled selected>Selecciona una subcategoría</option>' + category.subcategories.map(item =>
          `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`
        ).join("")
      : '<option value="" disabled selected>Selecciona una subcategoría</option>';
    select.disabled = !category || !category.subcategories.length;
    select.value = "";
    selectedWord = null;
  }
  function wordKey(word) { return [word.categoryId, word.subcategoryId, word.id].join("::"); }
  const adjectiveExceptions = {
    heureux: { feminine: "heureuse", masculinePlural: "heureux" }, vieux: { feminine: "vieille", masculinePlural: "vieux" },
    nouveau: { feminine: "nouvelle", masculinePlural: "nouveaux" }, beau: { feminine: "belle", masculinePlural: "beaux" },
    fou: { feminine: "folle", masculinePlural: "fous" }, mou: { feminine: "molle", masculinePlural: "mous" },
    doux: { feminine: "douce", masculinePlural: "doux" }, faux: { feminine: "fausse", masculinePlural: "faux" },
    roux: { feminine: "rousse", masculinePlural: "roux" }, frais: { feminine: "fraîche", masculinePlural: "frais" },
    blanc: { feminine: "blanche" }, sec: { feminine: "sèche" }, public: { feminine: "publique" },
    long: { feminine: "longue" }, gentil: { feminine: "gentille" }, bon: { feminine: "bonne" },
    mignon: { feminine: "mignonne" }, ancien: { feminine: "ancienne" }, premier: { feminine: "première" },
    dernier: { feminine: "dernière" }, léger: { feminine: "légère" }, cher: { feminine: "chère" },
    fier: { feminine: "fière" }, cruel: { feminine: "cruelle" }, naturel: { feminine: "naturelle" },
    pareil: { feminine: "pareille" }, nul: { feminine: "nulle" }, actif: { feminine: "active" },
    sportif: { feminine: "sportive" }, sérieux: { feminine: "sérieuse" }, paresseux: { feminine: "paresseuse" },
    dangereux: { feminine: "dangereuse" }, enchanté: { feminine: "enchantée" }, ravi: { feminine: "ravie" },
    désolé: { feminine: "désolée" }, content: { feminine: "contente" }, heureux: { feminine: "heureuse", masculinePlural: "heureux" }
  };
  function adjectiveInflections(word) {
    if (word.adjectiveForms && typeof word.adjectiveForms === "object") {
      return {
        ms: word.adjectiveForms.masculineSingular || word.adjectiveForms.ms || word.lemma,
        fs: word.adjectiveForms.feminineSingular || word.adjectiveForms.fs || "",
        mp: word.adjectiveForms.masculinePlural || word.adjectiveForms.mp || "",
        fp: word.adjectiveForms.femininePlural || word.adjectiveForms.fp || ""
      };
    }
    let base = String(word.lemma || word.french || "").trim();
    const translation = normalize(word.spanish || "");
    if (/\bfemenino\b/.test(translation)) {
      const reverse = Object.entries(adjectiveExceptions).find(([, forms]) => normalize(forms.feminine) === normalize(base));
      if (reverse) base = reverse[0];
      else if (/ée$/iu.test(base)) base = base.slice(0, -1);
      else if (/ie$/iu.test(base)) base = base.slice(0, -1);
      else if (/e$/iu.test(base) && !/(?:euse|esse|ette|elle|nne)$/iu.test(base)) base = base.slice(0, -1);
    }
    const key = normalize(base);
    const exceptionKey = Object.keys(adjectiveExceptions).find(candidate => normalize(candidate) === key);
    let feminine = "";
    if (exceptionKey) feminine = adjectiveExceptions[exceptionKey].feminine;
    else if (/(?:e|ée|ie|ue|ée|ique|able|ible|iste)$/iu.test(base)) feminine = base;
    else if (/eux$/iu.test(base)) feminine = base.replace(/eux$/iu, "euse");
    else if (/if$/iu.test(base)) feminine = base.replace(/if$/iu, "ive");
    else if (/er$/iu.test(base)) feminine = base.replace(/er$/iu, "ère");
    else if (/el$/iu.test(base)) feminine = base + "le";
    else if (/en$/iu.test(base)) feminine = base + "ne";
    else if (/on$/iu.test(base)) feminine = base + "ne";
    else if (/et$/iu.test(base)) feminine = base + "te";
    else if (/f$/iu.test(base)) feminine = base.replace(/f$/iu, "ve");
    else if (/x$/iu.test(base)) feminine = base.replace(/x$/iu, "se");
    else feminine = base + "e";
    const masculinePlural = (exceptionKey && adjectiveExceptions[exceptionKey].masculinePlural) || (/(?:s|x)$/iu.test(base) ? base : base + "s");
    const femininePlural = /(?:s|x)$/iu.test(feminine) ? feminine : feminine + "s";
    return { ms: base, fs: feminine, mp: masculinePlural, fp: femininePlural };
  }
  function nounPlural(word) {
    if (word.pluralFr) return String(word.pluralFr).trim();
    const article = normalize(word.articleFr || "");
    const base = String(word.lemma || "").trim();
    if (!base || !/^(un|une|des)$/.test(article)) return "";
    if (/\s/.test(base)) return "";
    const irregular = {
      oeil: "yeux", œil: "yeux", ciel: "cieux", travail: "travaux", cheval: "chevaux",
      animal: "animaux", journal: "journaux", bijou: "bijoux", genou: "genoux", caillou: "cailloux",
      chou: "choux", hibou: "hiboux", joujou: "joujoux", pou: "poux"
    };
    const key = normalize(base);
    let plural = irregular[key] || "";
    if (!plural) {
      if (/(?:s|x|z)$/iu.test(base)) plural = base;
      else if (/(?:eau|au|eu)$/iu.test(base)) plural = base + "x";
      else if (/al$/iu.test(base) && !/^(bal|carnaval|festival|récital|régal)$/iu.test(base)) plural = base.replace(/al$/iu, "aux");
      else plural = base + "s";
    }
    return "les " + plural;
  }
  function detailMarkup(word) {
    const type = word.partOfSpeech || "palabra";
    let details = "";
    if (type === "sustantivo") {
      const article = String(word.articleFr || "").trim();
      const normalizedArticle = normalize(article);
      const plural = nounPlural(word);
      if (word.genderVariants) {
        const variants = word.genderVariants;
        const genderCell = (label, variant) => `<div class="vocabulary-detail-cell"><span>${label}</span><strong>${escapeHTML(variant.article + " " + (variant.word || word.lemma))}</strong><small>${escapeHTML(variant.translation || "")}</small></div>`;
        const pluralCells = variants.masculine.plural === variants.feminine.plural
          ? `<div class="vocabulary-detail-cell"><span>Plural</span><strong>${escapeHTML("les " + variants.masculine.plural)}</strong></div>`
          : `<div class="vocabulary-detail-cell"><span>Plural masculino</span><strong>${escapeHTML("les " + variants.masculine.plural)}</strong></div><div class="vocabulary-detail-cell"><span>Plural femenino</span><strong>${escapeHTML("les " + variants.feminine.plural)}</strong></div>`;
        details = `<div class="vocabulary-detail-grid vocabulary-gender-variants">${genderCell("Masculino", variants.masculine)}${genderCell("Femenino", variants.feminine)}${pluralCells}</div>`;
      } else {
        const gender = normalizedArticle === "un" ? "masculino" : normalizedArticle === "une" ? "femenino" : "";
        const definedArticle = gender && /^[aeiouyàâäéèêëîïôöùûüÿ]/iu.test(word.lemma || "") ? "l’" : (gender === "masculino" ? "le" : gender === "femenino" ? "la" : "");
        const articleLabel = article && gender ? `${definedArticle} / ${article} (${gender})` : "";
        details = `<div class="vocabulary-detail-grid">${articleLabel ? `<div class="vocabulary-detail-cell"><span>Artículo</span><strong>${escapeHTML(articleLabel)}</strong></div>` : ""}${plural ? `<div class="vocabulary-detail-cell"><span>Plural</span><strong>${escapeHTML(plural)}</strong></div>` : ""}</div>`;
      }
    } else if (type === "adjetivo" || word.adjectiveForms) {
      const forms = adjectiveInflections(word);
      const spanishForms = word.adjectiveSpanishForms || {};
      details = `<div class="vocabulary-detail-grid vocabulary-adjective-grid">
        <div class="vocabulary-detail-cell"><span>Masculino singular</span><strong>${escapeHTML(forms.ms || "")}</strong><small>${escapeHTML(spanishForms.masculineSingular || "")}</small></div>
        <div class="vocabulary-detail-cell"><span>Femenino singular</span><strong>${escapeHTML(forms.fs || "No disponible")}</strong><small>${escapeHTML(spanishForms.feminineSingular || "")}</small></div>
        <div class="vocabulary-detail-cell"><span>Masculino plural</span><strong>${escapeHTML(forms.mp || "No disponible")}</strong><small>${escapeHTML(spanishForms.masculinePlural || "")}</small></div>
        <div class="vocabulary-detail-cell"><span>Femenino plural</span><strong>${escapeHTML(forms.fp || "No disponible")}</strong><small>${escapeHTML(spanishForms.femininePlural || "")}</small></div>
      </div>`;
    } else if (type === "verbo" || type === "adverbio") {
      details = `<div class="vocabulary-detail-grid"><div class="vocabulary-detail-cell"><span>Variación</span><strong>Invariable</strong></div></div>`;
    }
    return `<section class="vocabulary-detail" aria-label="Ficha de vocabulario">
      <div class="vocabulary-detail-head"><div><span class="eyebrow">Ficha de vocabulario</span><h3>${escapeHTML(word.french)}</h3><p>${escapeHTML(word.spanish)}</p></div></div>
      ${details}
    </section>`;
  }
  function wordCard(word) {
    const key = wordKey(word);
    const initial = (word.lemma || word.french).replace(/^(?:le|la|l['’]|les|un|une)\s*/iu, "").trim().charAt(0).toLocaleUpperCase("fr") || "É";
    return `<div class="vocabulary-word-entry"><article class="vocabulary-word ${selectedWord === key ? "is-expanded" : ""}" data-word-card="${escapeHTML(key)}" tabindex="0" role="button" aria-expanded="${selectedWord === key}" aria-label="Abrir o cerrar ficha de ${escapeHTML(word.french)}"><div class="vocabulary-word-main"><span class="vocabulary-word-initial" aria-hidden="true">${escapeHTML(word.numberBadge || word.emoji || initial)}</span><div class="vocabulary-word-text"><div class="vocabulary-word-french">${escapeHTML(word.french)}</div><div class="vocabulary-word-spanish">${escapeHTML(word.spanish)}</div></div></div><div class="vocabulary-word-actions"><span class="vocabulary-expand-indicator" aria-hidden="true">${selectedWord === key ? "−" : "+"}</span></div></article>${selectedWord === key ? detailMarkup(word) : ""}</div>`;
  }
  function renderHouseScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Coordenadas ajustadas a la fotografía nueva (1536 × 1024; viewBox 900 × 600).
    // Cada marcador se sitúa dentro del espacio que nombra.
    const hotspots = [
      {id:"house-home",x:120,y:95},          // Casa: estructura central
      {id:"house-apartment",x:785,y:95},      // Edificio del círculo superior derecho
      {id:"house-attic",x:455,y:110},         // Ático bajo el tejado
      {id:"house-bedroom",x:290,y:220},       // Dormitorio superior izquierdo
      {id:"house-bathroom",x:410,y:220},      // Cuarto de baño con bañera
      {id:"house-balcony",x:165,y:225},       // Balcón superior izquierdo
      {id:"house-room",x:660,y:220},          // Despacho / estancia superior derecha
      {id:"house-dining-room",x:625,y:365},   // Comedor inferior derecho
      {id:"house-living-room",x:295,y:365},   // Salón inferior izquierdo
      {id:"house-hallway",x:590,y:220},       // Distribuidor central
      {id:"house-kitchen",x:710,y:365},       // Cocina inferior derecha
      {id:"house-toilet",x:525,y:365},        // Aseo junto a la zona central
      {id:"house-entrance",x:390,y:390},      // Entrada principal
      {id:"house-terrace",x:95,y:365},        // Terraza exterior izquierda
      {id:"house-garage",x:815,y:365},        // Garaje derecho
      {id:"house-garden",x:260,y:555},        // Jardín delantero
      {id:"house-cellar",x:455,y:485},        // Sótano
      {id:"house-stairs",x:485,y:320}         // Escalera central
    ];    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot, index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="12"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 4) + '">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot, index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 900 * 100) + '%;--scene-y:' + (selectedSpot.y / 600 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la palabra en francés y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una palabra de la columna.</p><span>18 espacios interactivos</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/casa-interactiva-moderna.webp" alt="Casa moderna en corte con ático, dormitorio, baño, salón, comedor, cocina, sótano, garaje y jardín" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 900 600" preserveAspectRatio="none" role="group" aria-label="Zonas interactivas de la casa">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario de la casa"><h3>Vocabulario <span>18 términos</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }

  function renderLivingRoomScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Coordenadas sobre la imagen original «Salón moderno cálido con chimenea.png» (1671 × 941).
    // Cada punto se sitúa en el centro visual del objeto correspondiente.
    const hotspots = [
      {id:"house-living-sofa",x:300,y:565},
      {id:"house-living-armchair",x:1480,y:690},
      {id:"house-living-coffee-table",x:785,y:700},
      {id:"house-living-television",x:1060,y:370},
      {id:"house-living-remote",x:940,y:690},
      {id:"house-living-lamp",x:545,y:330},
      {id:"house-living-carpet",x:790,y:820},
      {id:"house-living-curtain",x:475,y:170},
      {id:"house-living-cushion",x:410,y:490},
      {id:"house-living-blanket",x:145,y:690},
      {id:"house-living-shelf",x:1480,y:255},
      {id:"house-living-bookcase",x:1460,y:405},
      {id:"house-living-furniture",x:1080,y:565},
      {id:"house-living-vase",x:810,y:650},
      {id:"house-living-plant",x:685,y:445},
      {id:"house-living-frame",x:745,y:260},
      {id:"house-living-wall-clock",x:1135,y:180},
      {id:"house-living-decoration",x:1550,y:420},
      {id:"house-living-fireplace",x:1550,y:570},
      {id:"house-living-fan",x:865,y:205},
      {id:"house-living-air-conditioning",x:1130,y:55},
      {id:"house-living-speaker",x:1265,y:460},
      {id:"house-living-outlet",x:1320,y:600},
      {id:"house-living-switch",x:600,y:370},
      {id:"house-living-window",x:245,y:240}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1671 * 100) + '%;--scene-y:' + (selectedSpot.y / 941 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la palabra en francés y su traducción.</div>';
    // El vocabulario incluye «ventilateur», que no aparece en la fotografía; se representa
    // con un pequeño ventilador vectorial en una zona libre de pared para mantener los 25 términos.
    const fanIllustration = '<g class="living-room-fan-illustration" aria-label="Ventilador ilustrado">' +
      '<circle cx="865" cy="205" r="25" fill="#f4f0e8" fill-opacity=".9" stroke="#705b48" stroke-width="4"/>' +
      '<circle cx="865" cy="205" r="6" fill="#705b48"/>' +
      '<path d="M865 199 C850 183 852 170 863 174 C875 178 871 192 868 200 Z M871 205 C889 193 900 199 895 210 C890 220 878 213 870 209 Z M862 211 C860 232 849 237 844 227 C840 216 853 210 861 207 Z" fill="#b88a55" stroke="#705b48" stroke-width="2"/>' +
      '<path d="M865 230 L865 263 M849 264 H881" stroke="#705b48" stroke-width="5" stroke-linecap="round"/></g>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una palabra de la columna.</p><span>25 términos interactivos</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-living-room-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/Salón moderno cálido con chimenea.webp" alt="Salón moderno y cálido con sofá, sillón, mesa, televisión, estanterías, chimenea y decoración" width="1671" height="941" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1671 941" preserveAspectRatio="none" role="group" aria-label="Vocabulario interactivo del salón">' +
      fanIllustration + svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario del salón"><h3>Vocabulario <span>25 términos</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }

      function renderPersonalEverydayScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Coordenadas sobre la imagen original (1602 × 982), centradas en cada objeto.
    const hotspots = [
      {id:"house-personal-wallet",x:600,y:455},
      {id:"house-personal-tissue-pack",x:355,y:425},
      {id:"house-personal-tissue",x:275,y:585},
      {id:"house-personal-lighter",x:1255,y:430},
      {id:"house-personal-coin-purse",x:810,y:455},
      {id:"house-personal-keyring-bunch",x:1050,y:465},
      {id:"house-personal-keyring",x:950,y:455},
      {id:"house-personal-umbrella",x:1450,y:210},
      {id:"house-personal-glasses",x:590,y:580},
      {id:"house-personal-watch",x:920,y:580},
      {id:"house-personal-mobile",x:1170,y:585},
      {id:"house-personal-charger",x:1370,y:535},
      {id:"house-personal-power-bank",x:1430,y:700},
      {id:"house-personal-handbag",x:245,y:165},
      {id:"house-personal-plastic-bag",x:1100,y:155},
      {id:"house-personal-pen",x:325,y:800},
      {id:"house-personal-notebook",x:155,y:790},
      {id:"house-personal-mirror",x:445,y:790},
      {id:"house-personal-brush",x:625,y:790},
      {id:"house-personal-comb",x:790,y:790},
      {id:"house-personal-paper-tissue",x:160,y:345},
      {id:"house-personal-water-bottle",x:690,y:180},
      {id:"house-personal-reusable-bottle",x:850,y:180},
      {id:"house-personal-box",x:1005,y:780},
      {id:"house-personal-package",x:1370,y:800}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1602 * 100) + '%;--scene-y:' + (selectedSpot.y / 982 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la palabra en francés y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una palabra de la columna.</p><span>25 términos interactivos</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-personal-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/Bodegón cálido de objetos cotidianos.webp" alt="Objetos personales y cotidianos organizados sobre una mesa: cartera, pañuelos, llaves, gafas, reloj, teléfono, cargador, bolsos, bolígrafo, libreta, espejo, cepillo, peine, botellas y paquetes" width="1602" height="982" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1602 982" preserveAspectRatio="none" role="group" aria-label="Vocabulario interactivo de objetos personales y cotidianos">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario de objetos personales y cotidianos"><h3>Vocabulario <span>25 términos</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }

function renderEntryHallwaysScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Imagen 1602 × 982. Los marcadores se centran en los objetos visibles.
    // Escalera, ascensor y buzón se muestran como pictogramas complementarios.
    const hotspots = [
      {id:"house-entry",x:180,y:590},
      {id:"house-entry-hallway",x:1030,y:440},
      {id:"house-entry-doormat",x:285,y:855},
      {id:"house-entry-coat-rack",x:610,y:250},
      {id:"house-entry-hanger",x:700,y:240},
      {id:"house-entry-mirror",x:385,y:245},
      {id:"house-entry-console",x:405,y:620},
      {id:"house-entry-lamp",x:360,y:445},
      {id:"house-entry-carpet",x:930,y:750},
      {id:"house-entry-door",x:150,y:455},
      {id:"house-entry-lock",x:210,y:525},
      {id:"house-entry-key",x:565,y:550},
      {id:"house-entry-handle",x:215,y:470},
      {id:"house-entry-doorbell",x:1215,y:265},
      {id:"house-entry-switch",x:800,y:420},
      {id:"house-entry-outlet",x:1135,y:830},
      {id:"house-entry-stairs",x:1335,y:175},
      {id:"house-entry-elevator",x:1425,y:175},
      {id:"house-entry-mailbox",x:1515,y:175},
      {id:"house-entry-shoe-cabinet",x:600,y:755}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const pictograms = [
      '<g transform="translate(1300 95)"><rect x="0" y="0" width="72" height="64" rx="7" fill="#f7f1e8" stroke="#765b43" stroke-width="3"/><path d="M10 52h14V40h14V28h14V16h10" fill="none" stroke="#765b43" stroke-width="5" stroke-linejoin="round"/></g>',
      '<g transform="translate(1390 95)"><rect x="0" y="0" width="64" height="64" rx="6" fill="#f7f1e8" stroke="#765b43" stroke-width="3"/><rect x="17" y="8" width="30" height="48" rx="2" fill="none" stroke="#765b43" stroke-width="3"/><path d="M23 14h18M23 22h18M23 30h18M23 38h18" stroke="#765b43" stroke-width="2"/><circle cx="41" cy="49" r="2" fill="#765b43"/></g>',
      '<g transform="translate(1480 95)"><rect x="0" y="0" width="72" height="64" rx="6" fill="#f7f1e8" stroke="#765b43" stroke-width="3"/><path d="M8 18h56v36H8zM8 18l28 20 28-20" fill="none" stroke="#765b43" stroke-width="3"/><path d="M26 10h20" stroke="#765b43" stroke-width="3"/></g>'
    ].join("");
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1602 * 100) + '%;--scene-y:' + (selectedSpot.y / 982 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la palabra en francés y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una palabra de la columna.</p><span>20 términos interactivos</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-entry-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/Recibidor escandinavo bañado por el sol.webp" alt="Entrada y pasillo de una vivienda con puerta, perchero, espejo, consola, lámpara, alfombra y zapatero" width="1602" height="982" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1602 982" preserveAspectRatio="none" role="group" aria-label="Vocabulario interactivo de la entrada y los pasillos">' +
      pictograms + svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario de entrada y pasillos"><h3>Vocabulario <span>20 términos</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }

function renderBathroomScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Coordenadas sobre la imagen original (1580 × 944), centradas en cada objeto visible.
    const hotspots = [
      {id:"house-bathroom-sink",x:430,y:510},
      {id:"house-bathroom-shower",x:1450,y:400},
      {id:"house-bathroom-bathtub",x:1085,y:580},
      {id:"house-bathroom-toilet",x:825,y:590},
      {id:"house-bathroom-mirror",x:385,y:205},
      {id:"house-bathroom-towel",x:430,y:675},
      {id:"house-bathroom-mat",x:1230,y:865},
      {id:"house-bathroom-shower-curtain",x:1550,y:500},
      {id:"house-bathroom-bathrobe",x:75,y:300},
      {id:"house-bathroom-soap",x:535,y:455},
      {id:"house-bathroom-shampoo",x:625,y:290},
      {id:"house-bathroom-shower-gel",x:1395,y:300},
      {id:"house-bathroom-toothbrush",x:250,y:470},
      {id:"house-bathroom-toothpaste",x:310,y:555},
      {id:"house-bathroom-comb",x:675,y:260},
      {id:"house-bathroom-hairbrush",x:705,y:315},
      {id:"house-bathroom-hairdryer",x:620,y:510},
      {id:"house-bathroom-razor",x:755,y:285},
      {id:"house-bathroom-toilet-paper",x:900,y:490},
      {id:"house-bathroom-bin",x:780,y:790},
      {id:"house-bathroom-towel-rack",x:900,y:150},
      {id:"house-bathroom-faucet",x:430,y:430},
      {id:"house-bathroom-flush",x:820,y:465},
      {id:"house-bathroom-cabinet",x:420,y:745}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1602 * 100) + '%;--scene-y:' + (selectedSpot.y / 982 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la palabra en francés y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una palabra de la columna.</p><span>24 términos interactivos</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-bathroom-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/Salle de bains moderne beige.webp" alt="Baño moderno con lavabo, espejo, bañera, inodoro, ducha, mueble y accesorios de higiene" width="1602" height="982" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1602 982" preserveAspectRatio="none" role="group" aria-label="Vocabulario interactivo del baño">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario del baño"><h3>Vocabulario <span>24 términos</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }

  function renderBedroomScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Coordenadas sobre la imagen original (1670 × 942). Los marcadores se sitúan
    // sobre el centro de cada objeto o sobre una zona inequívoca de cada textil.
    const hotspots = [
      {id:"house-bedroom-room",x:820,y:42},
      {id:"house-bedroom-bed",x:565,y:765},
      {id:"house-bedroom-mattress",x:555,y:650},
      {id:"house-bedroom-pillow",x:300,y:460},
      {id:"house-bedroom-pillowcase",x:465,y:455},
      {id:"house-bedroom-sheet",x:470,y:610},
      {id:"house-bedroom-duvet-cover",x:785,y:555},
      {id:"house-bedroom-duvet",x:650,y:590},
      {id:"house-bedroom-blanket",x:930,y:715},
      {id:"house-bedroom-bedside-table",x:115,y:720},
      {id:"house-bedroom-bedside-lamp",x:75,y:465},
      {id:"house-bedroom-wardrobe",x:895,y:285},
      {id:"house-bedroom-chest",x:1260,y:565},
      {id:"house-bedroom-hanger",x:945,y:205},
      {id:"house-bedroom-mirror",x:1290,y:260},
      {id:"house-bedroom-alarm-clock",x:165,y:610},
      {id:"house-bedroom-curtain",x:500,y:170},
      {id:"house-bedroom-carpet",x:800,y:860},
      {id:"house-bedroom-window",x:645,y:220},
      {id:"house-bedroom-shutter",x:645,y:110},
      {id:"house-bedroom-door",x:1560,y:365},
      {id:"house-bedroom-handle",x:1510,y:455},
      {id:"house-bedroom-switch",x:1440,y:350},
      {id:"house-bedroom-pyjamas",x:1605,y:300},
      {id:"house-bedroom-laundry-basket",x:1540,y:700},
      {id:"house-bedroom-jewelry-box",x:1275,y:405}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1670 * 100) + '%;--scene-y:' + (selectedSpot.y / 942 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la palabra en francés y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una palabra de la columna.</p><span>26 términos interactivos</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-bedroom-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/Dormitorio acogedor con detalles botánicos.webp" alt="Dormitorio acogedor con cama vestida con varias capas de ropa de cama, mesita, lámpara, armario, cómoda, ventana con persiana y cortinas" width="1670" height="942" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1670 942" preserveAspectRatio="none" role="group" aria-label="Vocabulario interactivo del dormitorio">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario del dormitorio"><h3>Vocabulario <span>26 términos</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }

  function renderKitchenScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Coordenadas sobre la imagen original (1648 × 1024). Marcadores 25 y 21 ajustados según indicaciones.
    const hotspots = [
      {id:"house-kitchen-refrigerator",x:145,y:275},{id:"house-kitchen-fridge",x:205,y:405},
      {id:"house-kitchen-freezer",x:150,y:610},{id:"house-kitchen-oven",x:930,y:520},
      {id:"house-kitchen-microwave",x:1140,y:340},{id:"house-kitchen-cooktop",x:895,y:425},
      {id:"house-kitchen-dishwasher",x:1195,y:590},{id:"house-kitchen-coffeemaker",x:360,y:365},
      {id:"house-kitchen-kettle",x:455,y:370},{id:"house-kitchen-toaster",x:555,y:375},
      {id:"house-kitchen-blender",x:675,y:365},{id:"house-kitchen-sink",x:1410,y:420},
      {id:"house-kitchen-faucet",x:1500,y:315},{id:"house-kitchen-trash-bin",x:1575,y:720},
      {id:"house-kitchen-saucepan",x:840,y:350},{id:"house-kitchen-frying-pan",x:980,y:365},
      {id:"house-kitchen-plate",x:355,y:735},{id:"house-kitchen-bowl",x:540,y:700},
      {id:"house-kitchen-glass",x:740,y:675},{id:"house-kitchen-cup",x:850,y:685},
      {id:"house-kitchen-knife",x:1100,y:770},{id:"house-kitchen-fork",x:620,y:800},
      {id:"house-kitchen-spoon",x:735,y:805},{id:"house-kitchen-spatula",x:575,y:535},
      {id:"house-kitchen-cutting-board",x:985,y:845}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1648 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la palabra en francés y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una palabra de la columna.</p><span>25 términos interactivos</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-kitchen-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/Cocina-moderna-llena-de-detalles.webp" alt="Cocina moderna con electrodomésticos, fregadero, utensilios, vajilla y cubiertos" width="1648" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1648 1024" preserveAspectRatio="none" role="group" aria-label="Vocabulario interactivo de la cocina">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario de la cocina"><h3>Vocabulario <span>25 términos</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderGreetingsBasicScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Imagen 1200 × 675: nueve escenas en una cuadrícula 3 × 3.
    // Los marcadores se colocan en el centro de cada situación.
    const hotspots = [
      {id:"greeting-bonjour",x:200,y:145},
      {id:"greeting-salut",x:600,y:145},
      {id:"greeting-bonsoir",x:1000,y:145},
      {id:"greeting-bonne-nuit",x:200,y:337},
      {id:"greeting-bienvenue",x:600,y:337},
      {id:"greeting-enchante-m",x:1000,y:337},
      {id:"greeting-ravi-de-vous-rencontrer-m",x:200,y:555},
      {id:"greeting-heureux-de-vous-rencontrer-m",x:600,y:555},
      {id:"greeting-coucou",x:1000,y:555}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1200 * 100) + '%;--scene-y:' + (selectedSpot.y / 675 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la expresión y sus formas.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una expresión de la columna.</p><span>9 expresiones interactivas</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-greetings-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/saludos-basicos-interactivo.webp" alt="Nueve situaciones cotidianas de saludos, encuentros, presentaciones, bienvenida y despedida antes de dormir" width="1200" height="675" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1200 675" preserveAspectRatio="none" role="group" aria-label="Expresiones interactivas de saludos básicos">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario de saludos básicos"><h3>Vocabulario <span>9 expresiones</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderGreetingsFarewellsScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Imagen 1536 × 1024: doce situaciones en una cuadrícula de 3 × 4.
    const hotspots = [
      {id:"farewell-au-revoir",x:256,y:128},
      {id:"farewell-a-bientot",x:768,y:128},
      {id:"farewell-a-plus-tard",x:1280,y:128},
      {id:"farewell-a-tout-a-lheure",x:256,y:384},
      {id:"farewell-a-demain",x:768,y:384},
      {id:"farewell-a-lundi",x:1280,y:384},
      {id:"farewell-a-la-prochaine",x:256,y:640},
      {id:"farewell-bonne-journee",x:768,y:640},
      {id:"farewell-bonne-soiree",x:1280,y:640},
      {id:"farewell-bon-week-end",x:256,y:896},
      {id:"farewell-a-plus",x:768,y:896},
      {id:"farewell-salut",x:1280,y:896}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la expresión y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una expresión de la columna.</p><span>12 expresiones interactivas</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-farewells-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/despedidas-55.webp" alt="Doce situaciones cotidianas de despedida entre amigos, familiares y compañeros" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Expresiones interactivas de despedida">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario de despedidas"><h3>Vocabulario <span>12 expresiones</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderGreetingsHowAreYouScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Imagen 1536 × 1024: seis escenas en una cuadrícula de 3 × 2.
    // Dos marcadores por escena para asociar las doce expresiones.
    const hotspots = [
      {id:"how-comment-vas-tu",x:190,y:245},
      {id:"how-comment-ca-va",x:330,y:245},
      {id:"how-comment-allez-vous",x:700,y:245},
      {id:"how-vous-allez-bien",x:840,y:245},
      {id:"how-ca-va",x:1210,y:245},
      {id:"how-tu-vas-bien",x:1350,y:245},
      {id:"how-ca-va-tres-bien",x:190,y:765},
      {id:"how-ca-va-bien",x:330,y:765},
      {id:"how-comme-ci-comme-ca",x:700,y:765},
      {id:"how-bof",x:840,y:765},
      {id:"how-ca-va-mal",x:1210,y:765},
      {id:"how-pas-mal",x:1350,y:765}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la expresión y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una expresión de la columna.</p><span>12 expresiones interactivas</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-farewells-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/saludos-como-estas-interactivo.webp" alt="Seis situaciones de conversación que muestran saludos, preguntas sobre el estado de ánimo y respuestas positivas, neutras y negativas" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Expresiones interactivas para preguntar y decir cómo está alguien">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario para preguntar y decir cómo está alguien"><h3>Vocabulario <span>12 expresiones</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderGreetingsIntroduceYourselfScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Imagen 1536 × 1024: nueve situaciones en una cuadrícula de 3 × 3.
    const hotspots = [
      {id:"intro-je-mappelle",x:256,y:170},
      {id:"intro-mon-nom-est",x:768,y:170},
      {id:"intro-moi-cest",x:1280,y:170},
      {id:"intro-je-suis",x:256,y:512},
      {id:"intro-permettez-moi-de-me-presenter",x:768,y:512},
      {id:"intro-je-vous-presente",x:1280,y:512},
      {id:"intro-je-te-presente",x:256,y:854},
      {id:"intro-voici",x:768,y:854},
      {id:"intro-enchante-faire-votre-connaissance",x:1280,y:854}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la expresión y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una expresión de la columna.</p><span>9 expresiones interactivas</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-greetings-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/presentarse-interactivo.webp" alt="Nueve situaciones de presentación personal, presentación formal e informal y encuentros entre personas" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Expresiones interactivas para presentarse en francés">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario para presentarse"><h3>Vocabulario <span>9 expresiones</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderGreetingsNameIdentityScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Imagen 1536 × 1024: diez situaciones en una cuadrícula de 5 × 2.
    const hotspots = [
      {id:"identity-comment-vous-appelez-vous",x:153,y:256},
      {id:"identity-comment-tu-tappelles",x:460,y:256},
      {id:"identity-quel-est-votre-nom",x:768,y:256},
      {id:"identity-quel-est-ton-nom",x:1076,y:256},
      {id:"identity-quel-est-votre-prenom",x:1383,y:256},
      {id:"identity-quel-est-ton-prenom",x:153,y:768},
      {id:"identity-qui-etes-vous",x:460,y:768},
      {id:"identity-qui-es-tu",x:768,y:768},
      {id:"identity-vous-etes-qui",x:1076,y:768},
      {id:"identity-tu-es-qui",x:1383,y:768}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la pregunta y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una pregunta de la columna.</p><span>10 expresiones interactivas</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-greetings-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/preguntar-nombre-identidad-interactivo.webp" alt="Diez situaciones de conversación en las que se pregunta por el nombre, el apellido y la identidad, con trato formal e informal" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Preguntas en francés sobre el nombre y la identidad">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Preguntas sobre el nombre y la identidad"><h3>Vocabulario <span>10 expresiones</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderGreetingsPresentOthersScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Imagen 1536 × 1024: diez situaciones en una cuadrícula de 5 × 2.
    const hotspots = [
      {id:"present-voici-mon-ami",x:153,y:256},
      {id:"present-voici-mon-amie",x:460,y:256},
      {id:"present-je-vous-presente-mon-ami",x:768,y:256},
      {id:"present-je-vous-presente-mon-amie",x:1076,y:256},
      {id:"present-je-te-presente-mon-ami",x:1383,y:256},
      {id:"present-je-te-presente-mon-amie",x:153,y:768},
      {id:"present-cest-mon-frere",x:460,y:768},
      {id:"present-cest-ma-soeur",x:768,y:768},
      {id:"present-cest-mon-collegue",x:1076,y:768},
      {id:"present-cest-ma-collegue",x:1383,y:768}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la expresión y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una expresión de la columna.</p><span>10 expresiones interactivas</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-greetings-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/presentar-a-otras-personas-interactivo.webp" alt="Diez situaciones en las que se presenta a amigos, familiares y compañeros de trabajo en contextos formales e informales" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Expresiones para presentar a otras personas en francés">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Expresiones para presentar a otras personas"><h3>Vocabulario <span>10 expresiones</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderGreetingsMeetContactScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Imagen 1536 × 1024: ocho situaciones en una cuadrícula de 4 × 2.
    const hotspots = [
      {id:"contact-faire-connaissance",x:192,y:256},
      {id:"contact-ravi-faire-votre-connaissance",x:576,y:256},
      {id:"contact-ravi-faire-ta-connaissance",x:960,y:256},
      {id:"contact-content-vous-rencontrer",x:1344,y:256},
      {id:"contact-content-te-rencontrer",x:192,y:768},
      {id:"contact-ca-fait-plaisir-de-vous-voir",x:576,y:768},
      {id:"contact-ca-fait-plaisir-de-te-voir",x:960,y:768},
      {id:"contact-on-se-connait",x:1344,y:768}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la expresión y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una expresión de la columna.</p><span>8 expresiones interactivas</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-greetings-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/conocer-y-establecer-contacto-interactivo.webp" alt="Ocho situaciones de encuentro y contacto social o profesional: saludos, apretones de manos, conversaciones y reencuentros" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Expresiones en francés para conocer a alguien y establecer contacto">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Expresiones para conocer y establecer contacto"><h3>Vocabulario <span>8 expresiones</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderGreetingsCourtesyContactScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Imagen 1536 × 1024: quince situaciones en una cuadrícula de 5 × 3.
    const hotspots = [
      {id:"courtesy-sil-vous-plait",x:154,y:171},
      {id:"courtesy-sil-te-plait",x:461,y:171},
      {id:"courtesy-merci",x:768,y:171},
      {id:"courtesy-merci-beaucoup",x:1075,y:171},
      {id:"courtesy-de-rien",x:1382,y:171},
      {id:"courtesy-avec-plaisir",x:154,y:512},
      {id:"courtesy-je-vous-en-prie",x:461,y:512},
      {id:"courtesy-excusez-moi",x:768,y:512},
      {id:"courtesy-excuse-moi",x:1075,y:512},
      {id:"courtesy-pardon",x:1382,y:512},
      {id:"courtesy-desole-m",x:154,y:853},
      {id:"courtesy-desolee-f",x:461,y:853},
      {id:"courtesy-tu-habites-ou",x:768,y:853},
      {id:"courtesy-vous-habitez-ou",x:1075,y:853},
      {id:"courtesy-jhabite-a",x:1382,y:853}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="17"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la fórmula y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una fórmula de la columna.</p><span>15 expresiones interactivas</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-greetings-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/formulas-cortesia-contacto-interactivo.webp" alt="Quince situaciones de cortesía: pedir por favor, agradecer, disculparse, ofrecer ayuda y preguntar dónde vive alguien" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Fórmulas de cortesía y contacto en francés">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Fórmulas de cortesía y contacto"><h3>Vocabulario <span>15 expresiones</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderFamilyCloseScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Imagen genealógica 1536 × 1024: retratos circulares en tres generaciones.
    const hotspots = [
      {id:"family-grandfather",x:545,y:145},
      {id:"family-grandmother",x:1005,y:145},
      {id:"person-father",x:295,y:475},
      {id:"person-mother",x:600,y:475},
      {id:"family-parents",x:450,y:645},
      {id:"person-brother",x:130,y:800},
      {id:"person-sister",x:355,y:800},
      {id:"family-son",x:570,y:800},
      {id:"person-girl",x:790,y:800},
      {id:"family-grandson",x:1090,y:800},
      {id:"family-granddaughter",x:1330,y:800}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="26"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="19"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar el miembro de la familia en francés y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o una palabra de la columna.</p><span>11 miembros de la familia</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-family-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/familia-cercana-arbol-genealogico.webp" alt="Árbol genealógico con abuelos, padres, hermanos, hijos y nietos" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Miembros de la familia cercana">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario de la familia cercana"><h3>Vocabulario <span>11 palabras</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderFamilyExtendedScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Imagen genealógica 1536 × 1024: cuatro generaciones de familia extensa.
    const hotspots = [
      // Bisabuelos: pareja de la primera fila.
      {id:"family-great-grandfather",x:580,y:130},
      {id:"family-great-grandmother",x:955,y:130},
      // Tío y tía: pareja adulta de la rama izquierda.
      {id:"family-uncle",x:295,y:630},
      {id:"family-aunt",x:580,y:630},
      // Primos: hijos de esa pareja, en la rama inferior izquierda.
      {id:"family-cousin-m",x:265,y:885},
      {id:"family-cousin-f",x:530,y:885},
      // Sobrino y sobrina: hijos de la pareja de la rama derecha.
      {id:"family-nephew",x:980,y:895},
      {id:"family-niece",x:1245,y:895},
      // Los mismos bisnietos vistos desde la generación de los bisabuelos.
      {id:"family-great-grandson",x:305,y:920},
      {id:"family-great-granddaughter",x:570,y:920}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="26"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="19"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar el vínculo familiar en francés y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o un término de la columna.</p><span>10 miembros de la familia extensa</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-family-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/familia-extensa-arbol-genealogico.webp" alt="Árbol genealógico de cuatro generaciones con bisabuelos, tíos, primos, sobrinos y bisnietos" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Vocabulario de la familia extensa">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario de la familia extensa"><h3>Vocabulario <span>10 palabras</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderFamilyInLawScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Imagen 1536 × 1024: siete relaciones familiares en siete retratos.
    const hotspots = [
      {id:"family-father-in-law",x:125,y:275},
      {id:"family-mother-in-law",x:275,y:275},
      {id:"family-brother-in-law",x:1195,y:275},
      {id:"family-sister-in-law",x:1335,y:275},
      {id:"family-step-son",x:155,y:735},
      {id:"family-son-in-law",x:625,y:735},
      {id:"family-daughter-in-law",x:1090,y:735}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="26"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="19"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 6) + '" style="font-size:18px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar el vínculo familiar en francés y su traducción.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número de la imagen o un término de la columna.</p><span>7 términos interactivos</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-family-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/familia-politica-interactiva.webp" alt="Siete escenas de relaciones por matrimonio y familias ensambladas: suegros, cuñados, yerno, nuera e hijastro" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Vocabulario de la familia política">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario de la familia política"><h3>Vocabulario <span>7 términos</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderBodyHeadFaceScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Die partes principales se marcan sobre el rostro; los detalles usan llamadas laterales.
    // Marcadores sobre zonas claras y llamadas laterales para detalles; bigote eliminado porque no aparece en la imagen.
    const directMarkers = [
      {id:"body-hair",x:770,y:105},
      {id:"body-forehead",x:770,y:275},
      {id:"body-eye",x:680,y:435},
      {id:"body-nose",x:770,y:535},
      {id:"body-cheek",x:612,y:551},
      {id:"body-mouth",x:770,y:650},
      {id:"body-chin",x:770,y:755}
    ];
    const leftCallouts = [
      {id:"body-head",x:100,y:90,tx:770,ty:175,side:"left"},
      {id:"body-eyebrow",x:100,y:300,tx:640,ty:365,side:"left"},
      {id:"body-eyelash",x:100,y:405,tx:635,ty:430,side:"left"},
      {id:"body-ear",x:100,y:510,tx:495,ty:510,side:"left"},
      {id:"body-jaw",x:100,y:720,tx:680,ty:715,side:"left"},
      {id:"body-skull",x:100,y:195,tx:790,ty:190,side:"left"},
      {id:"body-nape",x:100,y:825,tx:940,ty:805,side:"left"},
      {id:"body-skin",x:100,y:615,tx:570,ty:580,side:"left"}
    ];
    const rightCallouts = [
      {id:"body-face",x:1435,y:345,tx:980,ty:555,side:"right"},
      {id:"body-eyelid",x:1435,y:125,tx:881,ty:398,side:"right"},
      {id:"body-lip",x:1435,y:455,tx:770,ty:675,side:"right"},
      {id:"body-tooth",x:1435,y:565,tx:1210,ty:744,side:"right"},
      {id:"body-tongue",x:1435,y:675,tx:1210,ty:820,side:"right"},
      {id:"body-wrinkle",x:1435,y:235,tx:920,ty:455,side:"right"},
      {id:"body-throat",x:1435,y:785,tx:770,ty:855,side:"right"}
    ];
    const hotspots = [...directMarkers, ...leftCallouts, ...rightCallouts].sort((a, b) =>
      words.findIndex(word => word.id === a.id) - words.findIndex(word => word.id === b.id)
    );
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      const isCallout = Number.isFinite(spot.tx) && Number.isFinite(spot.ty);
      const elbowX = spot.side === "left" ? 285 : 1250;
      const leader = isCallout
        ? '<path d="M ' + spot.x + ' ' + spot.y + ' L ' + elbowX + ' ' + spot.y + ' L ' + spot.tx + ' ' + spot.ty +
          '" fill="none" stroke="#0E5260" stroke-width="' + (active ? "3.5" : "2.5") + '" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="' + (active ? "1" : "0.82") + '"></path>' +
          '<circle cx="' + spot.tx + '" cy="' + spot.ty + '" r="4.5" fill="#0E5260" stroke="#ECFEFF" stroke-width="2"></circle>'
        : "";
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        leader +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="' + (isCallout ? "22" : "25") + '"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="' + (isCallout ? "17" : "20") + '"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 5) + '" style="font-size:15px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número para consultar la parte de la cabeza o la cara en francés.</div>';
    return '<div class="vocabulary-scene-intro"><p>Selecciona un número del retrato o una palabra de la columna.</p><span>' + words.length + ' partes de la cabeza y la cara</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-body-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/cabeza-y-cara-sin-numeros.webp" alt="Retrato frontal sin números, con detalle circular de la boca abierta para identificar dientes y lengua" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Partes de la cabeza y la cara">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario de la cabeza y la cara"><h3>Vocabulario <span>' + words.length + ' palabras</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }



  function renderPersonScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Composición 1536 × 1024: figuras individuales arriba y grupos abajo.
    // Los números quedan en márgenes blancos y cada línea termina sobre la figura correspondiente.
    const hotspots = [
      {id:"person-person",x:55,y:500,tx:190,ty:250},
      {id:"person-man",x:45,y:260,tx:190,ty:250},
      {id:"person-woman",x:390,y:500,tx:390,ty:255},
      {id:"person-child",x:540,y:500,tx:570,ty:260},
      {id:"person-girl",x:900,y:500,tx:965,ty:260},
      {id:"person-child-female",x:1165,y:500,tx:1160,ty:275},
      {id:"person-baby",x:1490,y:310,tx:1370,ty:320},
      {id:"person-boy",x:755,y:90,tx:770,ty:250},
      {id:"person-adult",x:600,y:930,tx:600,ty:650},
      {id:"person-young-person",x:880,y:90,tx:770,ty:250},
      {id:"person-elderly-person",x:55,y:760,tx:295,ty:650},
      {id:"person-neighbor",x:500,y:760,tx:600,ty:650},
      {id:"person-neighbor-female",x:850,y:760,tx:800,ty:650},
      {id:"person-couple",x:1490,y:760,tx:1130,ty:700},
      {id:"person-individual",x:1490,y:500,tx:800,ty:650}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      const leader = '<path d="M ' + spot.x + ' ' + spot.y + ' L ' + spot.tx + ' ' + spot.ty +
        '" fill="none" stroke="#0E5260" stroke-width="' + (active ? "2.8" : "1.8") +
        '" stroke-linecap="round" stroke-opacity="' + (active ? "1" : "0.78") + '"></path>' +
        '<circle cx="' + spot.tx + '" cy="' + spot.ty + '" r="3.5" fill="#0E5260" stroke="#ECFEFF" stroke-width="1.5"></circle>';
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        leader +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="21"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="16"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 5) + '" style="font-size:14px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número de la imagen o un término de la columna para consultar su significado.</div>';
    return '<div class="vocabulary-scene-intro"><p>Los números identifican personas y grupos de edad. También puedes seleccionar un término de la columna.</p><span>' + words.length + ' palabras</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-body-scene vocabulary-person-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/persona-interactivo-v2.webp" alt="Composición de hombres, mujeres, niños, niñas, bebés, personas adultas, mayores y una pareja" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Vocabulario de personas">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario de personas"><h3>Vocabulario <span>' + words.length + ' palabras</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderBodyHandsFeetScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Coordenadas sobre la imagen 1536 × 1024. Los números se colocan en zonas blancas
    // próximas a cada estructura; cada línea termina en un punto pequeño y preciso.
    const hotspots = [
      {id:"body-arm",x:95,y:115,tx:210,ty:185},
      {id:"body-forearm",x:610,y:440,tx:650,ty:335},
      {id:"body-elbow",x:85,y:405,tx:265,ty:390},
      {id:"body-wrist",x:900,y:440,tx:985,ty:365},
      {id:"body-hand",x:1460,y:445,tx:1220,ty:330},
      {id:"body-palm",x:1110,y:440,tx:1160,ty:260},
      {id:"body-hand-back",x:55,y:940,tx:210,ty:835},
      {id:"body-finger",x:1480,y:145,tx:1375,ty:225},
      {id:"body-thumb",x:40,y:660,tx:75,ty:730},
      {id:"body-index-finger",x:145,y:485,tx:150,ty:565},
      {id:"body-middle-finger",x:235,y:485,tx:225,ty:550},
      {id:"body-ring-finger",x:325,y:495,tx:295,ty:565},
      {id:"body-little-finger",x:405,y:600,tx:350,ty:635},
      {id:"body-fingernail",x:185,y:505,tx:220,ty:525},
      {id:"body-fist",x:740,y:680,tx:565,ty:755},
      {id:"body-foot",x:755,y:535,tx:950,ty:800},
      {id:"body-sole",x:1490,y:650,tx:1370,ty:785},
      {id:"body-heel",x:1180,y:965,tx:1150,ty:900},
      {id:"body-toe",x:750,y:975,tx:815,ty:945},
      {id:"body-foot-nail",x:680,y:850,tx:765,ty:930}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      const leader = '<path d="M ' + spot.x + ' ' + spot.y + ' L ' + spot.tx + ' ' + spot.ty +
        '" fill="none" stroke="#0E5260" stroke-width="' + (active ? "2.8" : "1.8") +
        '" stroke-linecap="round" stroke-opacity="' + (active ? "1" : "0.78") + '"></path>' +
        '<circle cx="' + spot.tx + '" cy="' + spot.ty + '" r="3.5" fill="#0E5260" stroke="#ECFEFF" stroke-width="1.5"></circle>';
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        leader +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="21"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="16"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 5) + '" style="font-size:14px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número de la imagen o un término de la columna para consultar su significado.</div>';
    return '<div class="vocabulary-scene-intro"><p>Los números señalan las partes de brazos, manos y pies. También puedes seleccionar un término de la columna.</p><span>' + words.length + ' partes del cuerpo</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-body-scene vocabulary-body-limbs-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/a_clean_high_resolution_isolated_white_backgroun.webp" alt="Brazo extendido con la palma hacia delante, mano abierta, puño y vistas del pie" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Partes de las manos, los brazos y los pies">' +
      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario de manos, brazos y pies"><h3>Vocabulario <span>' + words.length + ' palabras</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }


  function renderBodyGeneralScene(words) {
    const byId = new Map(words.map(word => [word.id, word]));
    // Los números se distribuyen en los márgenes. Las líneas ortogonales terminan
    // con una punta de flecha y mantienen el mismo orden vertical para no cruzarse.
    const hotspots = [
      // Figura frontal: columna izquierda, de arriba abajo.
      {id:"body-neck",x:34,y:175,tx:365,ty:174,lane:145},
      {id:"body-shoulder",x:34,y:245,tx:445,ty:220,lane:165},
      {id:"body-chest",x:34,y:315,tx:365,ty:292,lane:185},
      {id:"body-body",x:34,y:385,tx:365,ty:355,lane:205},
      {id:"body-abdomen",x:34,y:455,tx:365,ty:410,lane:225},
      {id:"body-belly",x:34,y:525,tx:365,ty:438,lane:245},
      {id:"body-navel",x:34,y:595,tx:365,ty:463,lane:265},
      {id:"body-waist",x:34,y:665,tx:365,ty:492,lane:285},
      // Figura posterior y extremidades: columna central-derecha.
      {id:"body-breast",x:970,y:210,tx:420,ty:310,lane:905},
      {id:"body-back",x:970,y:285,tx:770,ty:315,lane:925},
      {id:"body-muscle",x:970,y:360,tx:495,ty:365,lane:885},
      {id:"body-hip",x:970,y:435,tx:420,ty:530,lane:865},
      {id:"body-pelvis",x:970,y:510,tx:365,ty:565,lane:845},
      // Órganos: columna derecha, ordenados según su altura en la ilustración.
      {id:"body-blood",x:1500,y:180,tx:1100,ty:220,lane:1450},
      {id:"body-lung",x:1500,y:300,tx:1360,ty:260,lane:1470},
      {id:"body-heart",x:1500,y:420,tx:1100,ty:300,lane:1430},
      {id:"body-liver",x:1500,y:540,tx:1115,ty:500,lane:1410},
      {id:"body-stomach",x:1500,y:660,tx:1360,ty:500,lane:1390},
      {id:"body-kidney",x:1500,y:780,tx:1080,ty:760,lane:1370},
      {id:"body-intestine",x:1500,y:900,tx:1360,ty:760,lane:1350}
    ];
    const selected = words.find(word => wordKey(word) === selectedWord);
    const selectedSpot = selected ? hotspots.find(spot => spot.id === selected.id) : null;
    const svgHotspots = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      const leader = '<path class="body-scene-arrow ' + (active ? "is-active" : "") +
        '" d="M ' + spot.x + ' ' + spot.y + ' L ' + spot.lane + ' ' + spot.y +
        ' L ' + spot.lane + ' ' + spot.ty + ' L ' + spot.tx + ' ' + spot.ty +
        '" fill="none" stroke="#0E5260" stroke-width="' + (active ? "3.5" : "2.5") +
        '" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="' + (active ? "1" : "0.82") +
        '"></path><circle cx="' + spot.tx + '" cy="' + spot.ty +
        '" r="4.5" fill="#0E5260" stroke="#ECFEFF" stroke-width="2"></circle>';
      return '<g class="vocabulary-scene-hotspot ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" role="button" tabindex="0" aria-label="' +
        escapeHTML(word.french + " — " + word.spanish) + '" aria-pressed="' + active + '">' +
        leader +
        '<circle class="scene-marker-halo" cx="' + spot.x + '" cy="' + spot.y + '" r="23"></circle>' +
        '<circle class="scene-marker" cx="' + spot.x + '" cy="' + spot.y + '" r="18"></circle>' +
        '<text x="' + spot.x + '" y="' + (spot.y + 5) + '" style="font-size:15px">' + (index + 1) + '</text></g>';
    }).join("");
    const sceneLegend = hotspots.map((spot,index) => {
      const word = byId.get(spot.id);
      if (!word) return "";
      const active = selectedWord === wordKey(word);
      return '<button type="button" class="vocabulary-scene-legend-item ' + (active ? "is-selected" : "") +
        '" data-scene-word="' + escapeHTML(wordKey(word)) + '" aria-pressed="' + active + '">' +
        '<span class="vocabulary-scene-legend-number">' + (index + 1) + '</span>' +
        '<span><strong>' + escapeHTML(word.french) + '</strong><small>' + escapeHTML(word.spanish) + '</small></span></button>';
    }).join("");
    const floatingCard = selected && selectedSpot
      ? '<div class="vocabulary-scene-popover" style="--scene-x:' + (selectedSpot.x / 1536 * 100) + '%;--scene-y:' + (selectedSpot.y / 1024 * 100) + '%" role="status">' +
        '<button type="button" class="vocabulary-scene-popover-close" data-scene-close aria-label="Cerrar ficha">×</button>' +
        detailMarkup(selected) + '</div>'
      : '<div class="vocabulary-scene-selection">Selecciona un número o un término de la columna para consultar su significado.</div>';
    return '<div class="vocabulary-scene-intro"><p>Los números señalan cada zona mediante flechas. También puedes seleccionar un término de la columna.</p><span>' + words.length + ' partes del cuerpo</span></div>' +
      '<div class="vocabulary-scene-layout"><div class="vocabulary-scene-visual">' +
      '<div class="vocabulary-house-scene vocabulary-body-general-scene">' +
      '<img class="vocabulary-house-image" src="assets/images/cuerpo-interactivo.webp" alt="Ilustración anatómica educativa con dos figuras humanas vestidas, vistas de frente y de espaldas, y órganos internos representados a la derecha" width="1536" height="1024" loading="lazy" decoding="async">' +
      '<svg class="scene-hotspot-overlay" viewBox="0 0 1536 1024" preserveAspectRatio="none" role="group" aria-label="Partes del cuerpo y órganos">' +

      svgHotspots + '</svg></div>' + floatingCard + '</div>' +
      '<aside class="vocabulary-scene-sidebar" aria-label="Vocabulario del cuerpo"><h3>Vocabulario <span>' + words.length + ' palabras</span></h3><div class="vocabulary-scene-legend">' + sceneLegend + '</div></aside></div>';
  }

  function renderBrowse() {
    const category = getCategory(), subcategory = getSubcategory();
    const query = $("vocabulary-search-input").value.trim();
    const q = normalize(query);

    // Una búsqueda activa recorre todo el catálogo y elimina solo términos franceses exactos repetidos.
    if (query) {
      const seenTerms = new Set();
      const words = allWords().filter(word => {
        const matches = normalize(word.french).includes(q) ||
          normalize(word.lemma).includes(q) ||
          normalize(word.spanish).includes(q);
        if (!matches) return false;
        const key = normalizeExactTerm(word.french);
        if (seenTerms.has(key)) return false;
        seenTerms.add(key);
        return true;
      });
      $("vocabulary-status").textContent = words.length + " coincidencia(s)";
      const heading = `<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> <strong>Resultados de búsqueda</strong></div><div class="vocabulary-heading"><div><h2>Resultados de búsqueda</h2><p>Coincidencias en francés y español para «${escapeHTML(query)}».</p></div><span class="vocabulary-count">${words.length} resultado(s)</span></div>`;
      if (!words.length) return heading + '<div class="vocabulary-empty"><h3>No encontramos coincidencias.</h3><p>Prueba otra palabra o cambia los filtros.</p></div>';
      return heading + `<div class="vocabulary-word-list">${words.map(wordCard).join("")}</div>`;
    }

    if (!category || !subcategory) {
      $("vocabulary-status").textContent = "Explorando categorías";
      return '<div class="vocabulary-empty"><h3>Selecciona una categoría y una subcategoría.</h3><p>Los términos aparecerán aquí. También puedes buscar una palabra en francés o español.</p></div>';
    }

    const words = selectedWords();
    $("vocabulary-status").textContent = category.name + " · " + subcategory.name;
    if (subcategory.scene === "greetings-courtesy-contact-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Aprende a pedir las cosas con cortesía, agradecer, disculparte y establecer contacto en francés.</p></div><span class="vocabulary-count">' + words.length + ' expresiones</span></div>';
      return sceneHeading + renderGreetingsCourtesyContactScene(words);
    }
    if (subcategory.scene === "greetings-meet-contact-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Aprende a expresar el placer de conocer a alguien, reencontrarte y establecer contacto en situaciones formales e informales.</p></div><span class="vocabulary-count">' + words.length + ' expresiones</span></div>';
      return sceneHeading + renderGreetingsMeetContactScene(words);
    }
    if (subcategory.scene === "greetings-present-others-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Aprende a presentar a amigos, familiares y compañeros de trabajo en francés, con expresiones formales e informales.</p></div><span class="vocabulary-count">' + words.length + ' expresiones</span></div>';
      return sceneHeading + renderGreetingsPresentOthersScene(words);
    }
    if (subcategory.scene === "greetings-name-identity-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Aprende a preguntar el nombre, el apellido y quién es una persona, con fórmulas formales e informales.</p></div><span class="vocabulary-count">' + words.length + ' expresiones</span></div>';
      return sceneHeading + renderGreetingsNameIdentityScene(words);
    }
    if (subcategory.scene === "greetings-introduce-yourself-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Aprende a presentarte, decir tu nombre y presentar a otras personas en francés.</p></div><span class="vocabulary-count">' + words.length + ' expresiones</span></div>';
      return sceneHeading + renderGreetingsIntroduceYourselfScene(words);
    }
    if (subcategory.scene === "greetings-how-are-you-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Aprende a preguntar cómo está alguien y a responder según cómo te sientas.</p></div><span class="vocabulary-count">' + words.length + ' expresiones</span></div>';
      return sceneHeading + renderGreetingsHowAreYouScene(words);
    }
    if (subcategory.scene === "greetings-farewells-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Aprende distintas formas de despedirte en francés según el momento y la situación.</p></div><span class="vocabulary-count">' + words.length + ' expresiones</span></div>';
      return sceneHeading + renderGreetingsFarewellsScene(words);
    }
    if (subcategory.scene === "greetings-basic-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Descubre cómo saludar, conocer a alguien y dar la bienvenida en francés.</p></div><span class="vocabulary-count">' + words.length + ' expresiones</span></div>';
      return sceneHeading + renderGreetingsBasicScene(words);
    }
    if (subcategory.scene === "person-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Identifica diferentes personas y grupos de edad en francés.</p></div><span class="vocabulary-count">' + words.length + ' palabras</span></div>';
      return sceneHeading + renderPersonScene(words);
    }
    if (subcategory.scene === "body-hands-feet-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Identifica las partes de los brazos, las manos y los pies en francés.</p></div><span class="vocabulary-count">' + words.length + ' palabras</span></div>';
      return sceneHeading + renderBodyHandsFeetScene(words);
    }
    if (subcategory.scene === "body-general-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Identifica las principales partes del cuerpo y algunos órganos internos en francés.</p></div><span class="vocabulary-count">' + words.length + ' palabras</span></div>';
      return sceneHeading + renderBodyGeneralScene(words);
    }
    if (subcategory.scene === "body-head-face-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Identifica las partes principales de la cabeza y la cara en francés.</p></div><span class="vocabulary-count">' + words.length + ' palabras</span></div>';
      return sceneHeading + renderBodyHeadFaceScene(words);
    }
    if (subcategory.scene === "family-in-law-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Aprende a identificar a los familiares que se incorporan a la familia por matrimonio o por una familia ensamblada.</p></div><span class="vocabulary-count">' + words.length + ' términos</span></div>';
      return sceneHeading + renderFamilyInLawScene(words);
    }
    if (subcategory.scene === "family-extended-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Aprende a identificar a los miembros de la familia extensa y las distintas generaciones en francés.</p></div><span class="vocabulary-count">' + words.length + ' palabras</span></div>';
      return sceneHeading + renderFamilyExtendedScene(words);
    }
    if (subcategory.scene === "family-close-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Aprende el vocabulario de los miembros de la familia más cercana en francés.</p></div><span class="vocabulary-count">' + words.length + ' palabras</span></div>';
      return sceneHeading + renderFamilyCloseScene(words);
    }
    if (subcategory.scene === "house-cutaway") {
      const sceneHeading = `<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ${escapeHTML(category.name)} <span>›</span> <strong>${escapeHTML(subcategory.name)}</strong></div><div class="vocabulary-heading"><div><h2>${escapeHTML(subcategory.name)}</h2><p>Explora la casa y selecciona sus habitaciones y objetos.</p></div><span class="vocabulary-count">${words.length} elementos</span></div>`;
      return sceneHeading + renderHouseScene(words);
    }
    if (subcategory.scene === "kitchen-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Explora la cocina y selecciona sus electrodomésticos, utensilios y objetos.</p></div><span class="vocabulary-count">' + words.length + ' elementos</span></div>';
      return sceneHeading + renderKitchenScene(words);
    }
            if (subcategory.scene === "personal-everyday-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Explora los objetos personales y los artículos de uso cotidiano.</p></div><span class="vocabulary-count">' + words.length + ' elementos</span></div>';
      return sceneHeading + renderPersonalEverydayScene(words);
    }
if (subcategory.scene === "entry-hallways-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Explora la entrada y el pasillo para aprender el nombre de sus objetos y elementos.</p></div><span class="vocabulary-count">' + words.length + ' elementos</span></div>';
      return sceneHeading + renderEntryHallwaysScene(words);
    }
if (subcategory.scene === "bathroom-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Explora el baño y descubre sus instalaciones, accesorios y productos de higiene.</p></div><span class="vocabulary-count">' + words.length + ' elementos</span></div>';
      return sceneHeading + renderBathroomScene(words);
    }
    if (subcategory.scene === "bedroom-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Explora el dormitorio y descubre los muebles, los objetos y las distintas capas de ropa de cama.</p></div><span class="vocabulary-count">' + words.length + ' elementos</span></div>';
      return sceneHeading + renderBedroomScene(words);
    }
    if (subcategory.scene === "living-room-hotspots") {
      const sceneHeading = '<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ' + escapeHTML(category.name) + ' <span>›</span> <strong>' + escapeHTML(subcategory.name) + '</strong></div><div class="vocabulary-heading"><div><h2>' + escapeHTML(subcategory.name) + '</h2><p>Explora el salón y selecciona sus muebles, aparatos y elementos decorativos.</p></div><span class="vocabulary-count">' + words.length + ' elementos</span></div>';
      return sceneHeading + renderLivingRoomScene(words);
    }
    const heading = `<div class="vocabulary-breadcrumb">Vocabulario <span>›</span> ${escapeHTML(category.name)} <span>›</span> <strong>${escapeHTML(subcategory.name)}</strong></div><div class="vocabulary-heading"><div><h2>${escapeHTML(subcategory.name)}</h2><p>Selecciona una palabra para consultar su ficha.</p></div><span class="vocabulary-count">${words.length} palabra(s)</span></div>`;
    if (!words.length) return heading + '<div class="vocabulary-empty"><h3>No encontramos palabras en esta subcategoría.</h3><p>Prueba otra subcategoría.</p></div>';
    return heading + `<div class="vocabulary-word-list">${words.map(wordCard).join("")}</div>`;
  }
  function render() { $("vocabulary-learning-panel").innerHTML = renderBrowse(); }
  async function init() {
    const api = window.COQ_VOCABULARY_DATABASE_API;
    if (!window.COQ_VOCABULARY_DATABASE || !api) throw new Error("No se ha cargado el registro de vocabulario.");
    catalog = (await api.loadAll()).map(mapCategory);
    populateCategorySelect();

    $("vocabulary-category-select").addEventListener("change", () => { populateSubcategorySelect(); render(); });
    $("vocabulary-subcategory-select").addEventListener("change", () => { selectedWord = null; render(); });
    $("vocabulary-reset-filters").addEventListener("click", () => {
      $("vocabulary-search-input").value = "";
      $("vocabulary-category-select").value = "";
      populateSubcategorySelect();
      selectedWord = null;
      render();
      $("vocabulary-status").textContent = "Explorando categorías";
    });
    // Conserva el scroll al seleccionar desde la lista y solo desplaza la lista
    // cuando la selección se origina en un marcador de la imagen.
    function renderSceneSelection(wordKey, source) {
      const panel = $("vocabulary-learning-panel");
      const oldLegend = panel.querySelector(".vocabulary-scene-legend");
      const previousScrollTop = oldLegend ? oldLegend.scrollTop : 0;
      selectedWord = selectedWord === wordKey ? null : wordKey;
      render();
      const newLegend = panel.querySelector(".vocabulary-scene-legend");
      if (!newLegend) return;
      if (source === "marker" && selectedWord) {
        const selectedItem = Array.from(newLegend.querySelectorAll(".vocabulary-scene-legend-item"))
          .find(item => item.dataset.sceneWord === selectedWord);
        if (selectedItem) {
          const listRect = newLegend.getBoundingClientRect();
          const itemRect = selectedItem.getBoundingClientRect();
          if (itemRect.top < listRect.top) {
            newLegend.scrollTop += itemRect.top - listRect.top;
          } else if (itemRect.bottom > listRect.bottom) {
            newLegend.scrollTop += itemRect.bottom - listRect.bottom;
          }
        }
      } else {
        newLegend.scrollTop = previousScrollTop;
      }
    }
    $("vocabulary-learning-panel").addEventListener("click", event => {
      if (event.target.closest("[data-scene-close]")) {
        const legend = $("vocabulary-learning-panel").querySelector(".vocabulary-scene-legend");
        const previousScrollTop = legend ? legend.scrollTop : 0;
        selectedWord = null;
        render();
        const newLegend = $("vocabulary-learning-panel").querySelector(".vocabulary-scene-legend");
        if (newLegend) newLegend.scrollTop = previousScrollTop;
        return;
      }
      const sceneWord = event.target.closest("[data-scene-word]");
      if (sceneWord) {
        const source = sceneWord.classList.contains("vocabulary-scene-hotspot") ? "marker" : "list";
        renderSceneSelection(sceneWord.dataset.sceneWord, source);
        return;
      }
      const card = event.target.closest("[data-word-card]");
      if (!card) return;
      selectedWord = selectedWord === card.dataset.wordCard ? null : card.dataset.wordCard;
      render();
    });
    $("vocabulary-learning-panel").addEventListener("keydown", event => {
      const sceneWord = event.target.closest("[data-scene-word]");
      if (sceneWord && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        const source = sceneWord.classList.contains("vocabulary-scene-hotspot") ? "marker" : "list";
        renderSceneSelection(sceneWord.dataset.sceneWord, source);
        return;
      }
      const card = event.target.closest("[data-word-card]");
      if (!card || (event.key !== "Enter" && event.key !== " ")) return;
      event.preventDefault();
      selectedWord = selectedWord === card.dataset.wordCard ? null : card.dataset.wordCard;
      render();
    });
    $("vocabulary-search-input").addEventListener("input", () => { selectedWord = null; render(); });
    $("vocabulary-clear").addEventListener("click", () => { $("vocabulary-search-input").value = ""; selectedWord = null; render(); $("vocabulary-search-input").focus(); });
    render();
  }
  init().catch(error => {
    console.error("Error al cargar el vocabulario:", error);
    $("vocabulary-status").textContent = "No se pudo cargar el catálogo";
    $("vocabulary-learning-panel").innerHTML = '<div class="vocabulary-empty"><h3>No se pudo cargar el vocabulario.</h3><p>Recarga la página. Si el problema continúa, revisaremos la carga de los módulos.</p></div>';
  });
})();
