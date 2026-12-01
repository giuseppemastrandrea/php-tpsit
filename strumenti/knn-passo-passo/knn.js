/* ==========================================================================
   knn.js — "KNN passo passo"
   L'esecuzione della funzione knn() viene calcolata tutta all'inizio come
   un elenco di PASSI (fotografie dello stato). I pulsanti si spostano solo
   avanti e indietro in questo elenco: ogni passo si disegna da zero.
   ========================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     1. Dati: 10 Pokémon presi da pokemon.csv (colonne HP e Attack)
        etX/etY: dove scrivere il nome rispetto al punto (in pixel)
     ------------------------------------------------------------------------ */
  const POKEMON = [
    { nome: "Squirtle",   hp: 44,  attack: 48,  etX: 12,  etY: 14 },
    { nome: "Caterpie",   hp: 45,  attack: 30,  etX: 12,  etY: 5 },
    { nome: "Pidgey",     hp: 40,  attack: 45,  etX: -12, etY: 18 },
    { nome: "Pikachu",    hp: 35,  attack: 55,  etX: -12, etY: -8 },
    { nome: "Geodude",    hp: 40,  attack: 80,  etX: 12,  etY: 5 },
    { nome: "Jigglypuff", hp: 115, attack: 45,  etX: 12,  etY: 5 },
    { nome: "Machamp",    hp: 90,  attack: 130, etX: -12, etY: 5 },
    { nome: "Gyarados",   hp: 95,  attack: 125, etX: 12,  etY: 14 },
    { nome: "Snorlax",    hp: 160, attack: 110, etX: -12, etY: -10 },
    { nome: "Magikarp",   hp: 20,  attack: 10,  etX: 12,  etY: 5 }
  ];

  // Il codice mostrato (una riga per elemento, numerate da 1)
  const CODICE = [
    "<?php",
    "function knn($punto, $k) {",
    "    global $pokemon;                     // il dataset",
    "    $distanze = [];                      // lista vuota",
    "    foreach ($pokemon as $nome => $p) {",
    "        $d = distanceNDimension($punto, $p);",
    "        $distanze[] = [\"nome\" => $nome, \"distanza\" => $d];",
    "    }",
    "    $distanze = ordinaPerDistanza($distanze); // da scrivere",
    "    return array_slice($distanze, 0, $k); // i primi $k",
    "}"
  ];

  /* ------------------------------------------------------------------------
     2. Geometria del grafico: 1 unità = 4 px su tutti e due gli assi
     ------------------------------------------------------------------------ */
  const U = 4;
  const MAX_HP = 170, MAX_ATK = 140;
  const SX = 60, SY = 20;                       // margine sinistro e superiore
  const LARGH = MAX_HP * U, ALT = MAX_ATK * U;  // area del grafico
  const px = function (hp) { return SX + hp * U; };
  const py = function (atk) { return SY + ALT - atk * U; };
  const SVGNS = "http://www.w3.org/2000/svg";

  /* ------------------------------------------------------------------------
     3. Stato della pagina
     ------------------------------------------------------------------------ */
  let punto = { hp: 70, attack: 95 };
  let k = 3;
  let passi = [];
  let indice = 0;
  let timer = null;

  const $ = function (id) { return document.getElementById(id); };
  const ridotto = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // numeri come li scrive la pagina: 2 decimali, punto decimale come in PHP
  function fmt(n) { return (Math.round(n * 100) / 100).toFixed(2); }
  // numeri negativi con il segno meno tipografico nelle spiegazioni
  function seg(n) { return n < 0 ? "−" + Math.abs(n) : String(n); }
  function par(n) { return n < 0 ? "(" + seg(n) + ")" : String(n); }

  /* ------------------------------------------------------------------------
     4. Esecuzione simulata: genera l'elenco dei passi
     ------------------------------------------------------------------------ */
  function generaPassi() {
    const elenco = [];
    let lista = null;               // null = $distanze non esiste ancora

    function foto(dati) {
      elenco.push(Object.assign({
        lista: lista === null ? null : lista.map(function (r) { return Object.assign({}, r); }),
        i: -1, fase: "", ordinata: false
      }, dati));
    }

    foto({
      riga: 2, fase: "chiamata",
      testo: "Chiamiamo knn(): <code>$punto</code> è il vettore [" + punto.hp + ", " + punto.attack +
        "] (HP, Attack) e <code>$k</code> vale " + k + ". Vogliamo i " + k + " Pokémon più vicini."
    });

    foto({
      riga: 3, fase: "global",
      testo: "Il dataset <code>$pokemon</code> è già caricato fuori dalla funzione. In PHP una funzione " +
        "non vede le variabili di fuori: con <code>global</code> le diciamo di usare proprio quella."
    });

    lista = [];
    foto({
      riga: 4, fase: "vuota",
      testo: "Creiamo la lista vuota <code>$distanze</code>: qui metteremo, per ogni Pokémon, il nome e la distanza."
    });

    POKEMON.forEach(function (p, i) {
      const dx = p.hp - punto.hp;
      const dy = p.attack - punto.attack;
      const somma = dx * dx + dy * dy;
      const d = Math.sqrt(somma);
      const giro = "Giro " + (i + 1) + " di " + POKEMON.length + ": ";

      foto({
        riga: 5, fase: "prendi", i: i,
        testo: giro + "<code>$nome</code> è <strong>\"" + p.nome + "\"</strong> e <code>$p</code> è il suo vettore [" +
          p.hp + ", " + p.attack + "] (HP, Attack), nello stesso ordine di <code>$punto</code>."
      });
      foto({
        riga: 6, fase: "d", i: i, dx: dx, dy: dy, d: d,
        testo: giro + "<code>distanceNDimension($punto, $p)</code> = √(" + par(dx) + "² + " + par(dy) + "²) = √" + somma + " ≈ <strong>" + fmt(d) +
          "</strong>: la distanza tra i due punti (Pitagora)."
      });
      lista.push({ nome: p.nome, distanza: d, pokemon: i });
      foto({
        riga: 7, fase: "aggiungi", i: i, dx: dx, dy: dy, d: d, nuovo: lista.length - 1,
        testo: giro + "aggiungiamo in fondo a <code>$distanze</code> l'array [\"nome\" → \"" + p.nome +
          "\", \"distanza\" → " + fmt(d) + "]. Ora la lista ha " + lista.length +
          (lista.length === 1 ? " elemento." : " elementi.")
      });
    });

    foto({
      riga: 8, fase: "fine-ciclo",
      testo: "Il ciclo è finito: abbiamo la distanza di tutti i " + POKEMON.length +
        " Pokémon. La lista però è ancora nell'ordine del file, non in ordine di distanza."
    });

    // ordinamento stabile: a parità di distanza resta l'ordine del file
    lista.sort(function (a, b) { return a.distanza - b.distanza; });
    foto({
      riga: 9, fase: "ordina", ordinata: true,
      testo: "<code>ordinaPerDistanza()</code> rimette in fila gli elementi dalla distanza più piccola " +
        "alla più grande. Le chiavi ripartono da 0: in cima c'è il più vicino."
    });

    const ultimo = lista[k - 1];
    const pari = lista.filter(function (r) { return fmt(r.distanza) === fmt(ultimo.distanza); }).length > 1;
    foto({
      riga: 10, fase: "taglia", ordinata: true,
      testo: "<code>array_slice($distanze, 0, " + k + ")</code> " +
        '(<a href="https://www.php.net/manual/en/function.array-slice.php" target="_blank" rel="noopener">documentazione</a>) tiene solo i primi ' + k +
        (k === 1 ? " elemento (chiave 0)" : " elementi (chiavi da 0 a " + (k - 1) + ")") +
        ": sono i vicini. Il cerchio passa per il " + k + "° più vicino." +
        (pari ? " ⚠ Attenzione: c'è un pareggio sul bordo del cerchio, vince chi viene prima nella lista." : "")
    });
    foto({
      riga: 10, fase: "restituisci", ordinata: true,
      testo: "La funzione restituisce i " + k + (k === 1 ? " vicino" : " vicini") +
        ": un array con " + k + (k === 1 ? " elemento" : " elementi") + ", ognuno con nome e distanza. Fine."
    });

    return elenco;
  }

  /* ------------------------------------------------------------------------
     5. Disegno del grafico
     ------------------------------------------------------------------------ */
  function el(nome, attr, figli) {
    const e = document.createElementNS(SVGNS, nome);
    Object.keys(attr || {}).forEach(function (a) { e.setAttribute(a, attr[a]); });
    (figli || []).forEach(function (f) { e.appendChild(f); });
    return e;
  }
  function testo(str, attr) {
    const t = el("text", attr);
    t.textContent = str;
    return t;
  }

  // Assi e griglia: si disegnano una volta sola
  function disegnaSfondo(svg) {
    const g = el("g", { "class": "assi" });
    for (let hp = 0; hp <= MAX_HP; hp += 10) {
      const forte = hp % 20 === 0;
      g.appendChild(el("line", { x1: px(hp), y1: py(0), x2: px(hp), y2: py(MAX_ATK), "class": forte ? "griglia" : "griglia griglia-fine" }));
      if (forte) g.appendChild(testo(String(hp), { x: px(hp), y: py(0) + 20, "class": "tacca", "text-anchor": "middle" }));
    }
    for (let atk = 0; atk <= MAX_ATK; atk += 10) {
      const forte = atk % 20 === 0;
      g.appendChild(el("line", { x1: px(0), y1: py(atk), x2: px(MAX_HP), y2: py(atk), "class": forte ? "griglia" : "griglia griglia-fine" }));
      if (forte) g.appendChild(testo(String(atk), { x: px(0) - 8, y: py(atk) + 5, "class": "tacca", "text-anchor": "end" }));
    }
    g.appendChild(el("line", { x1: px(0), y1: py(0), x2: px(MAX_HP), y2: py(0), "class": "asse" }));
    g.appendChild(el("line", { x1: px(0), y1: py(0), x2: px(0), y2: py(MAX_ATK), "class": "asse" }));
    g.appendChild(testo("HP →", { x: px(MAX_HP), y: py(0) + 44, "class": "nome-asse", "text-anchor": "end" }));
    g.appendChild(testo("Attack ↑", { x: 14, y: py(MAX_ATK) + 4, "class": "nome-asse", transform: "rotate(-90 14 " + (py(MAX_ATK) + 4) + ")", "text-anchor": "end" }));
    svg.appendChild(g);
    svg.appendChild(el("g", { id: "strato" }));
  }

  function disegnaGrafico(s) {
    const strato = $("strato");
    strato.textContent = "";
    const fasiFinali = s.fase === "taglia" || s.fase === "restituisci";
    const qx = px(punto.hp), qy = py(punto.attack);

    // posizione in classifica (solo dopo l'ordinamento)
    const classifica = {};
    if (s.ordinata && s.lista) s.lista.forEach(function (r, pos) { classifica[r.pokemon] = pos; });
    const giaCalcolati = {};
    if (s.lista) s.lista.forEach(function (r) { giaCalcolati[r.pokemon] = r.distanza; });

    // cerchio dei vicini
    if (fasiFinali) {
      const raggio = s.lista[k - 1].distanza * U;
      strato.appendChild(el("circle", { cx: qx, cy: qy, r: Math.max(raggio, 0.5), "class": "cerchio" + (ridotto ? "" : " anima-cerchio") }));
    }

    // segmenti già calcolati (tenui), quelli dei vicini più marcati
    const linee = el("g", { "class": "linee" });
    POKEMON.forEach(function (p, i) {
      if (!(i in giaCalcolati) || i === s.i) return;
      const vicino = fasiFinali && classifica[i] < k;
      linee.appendChild(el("line", {
        x1: qx, y1: qy, x2: px(p.hp), y2: py(p.attack),
        "class": vicino ? "linea linea-vicino" : "linea" + (fasiFinali ? " linea-scartata" : "")
      }));
    });
    strato.appendChild(linee);

    // cateti e ipotenusa del giro attuale
    if (s.i >= 0) {
      const p = POKEMON[s.i];
      const cx = px(p.hp), cy = py(p.attack);
      const nuovo = function (fase) { return !ridotto && s.fase === fase ? " anima-linea" : ""; };
      if ("dx" in s) {
        strato.appendChild(el("line", { x1: qx, y1: qy, x2: cx, y2: qy, "class": "cateto" + nuovo("d") }));
        if (s.dx !== 0) strato.appendChild(testo(seg(s.dx), { x: (qx + cx) / 2, y: qy + (s.dy > 0 ? 20 : -9), "class": "misura", "text-anchor": "middle" }));
      }
      if ("dy" in s) {
        strato.appendChild(el("line", { x1: cx, y1: qy, x2: cx, y2: cy, "class": "cateto" + nuovo("d") }));
        if (s.dy !== 0) strato.appendChild(testo(seg(s.dy), { x: cx + (s.dx >= 0 ? 8 : -8), y: (qy + cy) / 2 + 5, "class": "misura", "text-anchor": s.dx >= 0 ? "start" : "end" }));
      }
      if ("d" in s) {
        strato.appendChild(el("line", { x1: qx, y1: qy, x2: cx, y2: cy, pathLength: 1, "class": "ipotenusa" + nuovo("d") }));
        strato.appendChild(testo("$d ≈ " + fmt(s.d), { x: (qx + cx) / 2 + (s.dx * s.dy < 0 ? 10 : -10), y: (qy + cy) / 2 - 8, "class": "misura misura-d", "text-anchor": s.dx * s.dy < 0 ? "start" : "end" }));
      }
    }

    // i 10 Pokémon
    POKEMON.forEach(function (p, i) {
      const x = px(p.hp), y = py(p.attack);
      const vicino = fasiFinali && classifica[i] < k;
      const corrente = i === s.i;
      let classe = "pkm";
      if (i in giaCalcolati) classe += " pkm-calcolato";
      if (corrente) classe += " pkm-corrente";
      if (vicino) classe += " pkm-vicino";
      if (fasiFinali && !vicino) classe += " pkm-scartato";
      const g = el("g", { "class": classe });
      const titolo = el("title");
      titolo.textContent = p.nome + " — HP " + p.hp + ", Attack " + p.attack +
        (i in giaCalcolati ? ", distanza " + fmt(giaCalcolati[i]) : "");
      g.appendChild(titolo);
      if (corrente) g.appendChild(el("circle", { cx: x, cy: y, r: 15, "class": "pkm-alone" }));
      g.appendChild(el("circle", { cx: x, cy: y, r: vicino ? 11 : 7, "class": "pkm-punto" }));
      if (vicino) g.appendChild(testo(String(classifica[i] + 1), { x: x, y: y + 4.5, "class": "pkm-rango", "text-anchor": "middle" }));
      g.appendChild(testo(p.nome, {
        x: x + p.etX * (vicino ? 1.3 : 1), y: y + p.etY,
        "class": "pkm-nome", "text-anchor": p.etX < 0 ? "end" : "start"
      }));
      strato.appendChild(g);
    });

    // il punto da confrontare (rombo)
    const r = 10;
    strato.appendChild(el("polygon", {
      points: [qx, qy - r, qx + r, qy, qx, qy + r, qx - r, qy].join(" "),
      "class": "punto"
    }));
    const sotto = "dx" in s && s.dy < 0;     // il cateto orizzontale ha l'etichetta sopra
    strato.appendChild(testo("? (" + punto.hp + ", " + punto.attack + ")", {
      x: qx + 14, y: sotto ? qy + 26 : qy - 12, "class": "punto-nome"
    }));
  }

  /* ------------------------------------------------------------------------
     6. Codice, variabili, lista
     ------------------------------------------------------------------------ */
  let righeCodice = [];

  function preparaCodice() {
    const code = $("codice");
    const html = window.CodicePHP ? window.CodicePHP.evidenzia(CODICE.join("\n"), "php") : CODICE.join("\n");
    code.innerHTML = html.split("\n").map(function (riga, n) {
      return '<span class="riga" data-n="' + (n + 1) + '">' + (riga || " ") + "</span>";
    }).join("");
    righeCodice = Array.prototype.slice.call(code.querySelectorAll(".riga"));
  }

  function mostraCodice(s) {
    righeCodice.forEach(function (r, n) {
      const attiva = n + 1 === s.riga;
      r.classList.toggle("attiva", attiva);
      if (attiva) r.setAttribute("aria-current", "step"); else r.removeAttribute("aria-current");
    });
  }

  function cella(html, classe) {
    const td = document.createElement("td");
    if (classe) td.className = classe;
    td.innerHTML = html;
    return td;
  }
  function riga(celle) {
    const tr = document.createElement("tr");
    celle.forEach(function (c) { tr.appendChild(c); });
    return tr;
  }
  function arr(coppie) {
    return "[" + coppie.map(function (c) { return '"' + c[0] + '" → ' + c[1]; }).join(", ") + "]";
  }

  function mostraVariabili(s) {
    const tb = $("tab-variabili");
    tb.textContent = "";
    const vuoto = '<span class="tenue">—</span>';
    const p = s.i >= 0 ? POKEMON[s.i] : null;
    const righe = [
      ["$punto", "[0 → " + punto.hp + ", 1 → " + punto.attack + "]", false],
      ["$k", String(k), false],
      ["$nome", p ? '"' + p.nome + '"' : vuoto, s.fase === "prendi"],
      ["$p", p ? "[0 → " + p.hp + ", 1 → " + p.attack + "]" : vuoto, s.fase === "prendi"],
      ["$d", "d" in s ? fmt(s.d) : vuoto, s.fase === "d"]
    ];
    righe.forEach(function (r) {
      const tr = riga([cella("<code>" + r[0] + "</code>"), cella("<code>" + r[1] + "</code>")]);
      if (r[2]) tr.className = "cambiata";
      tb.appendChild(tr);
    });
  }

  // posizioni delle righe prima di ridisegnare (per animare l'ordinamento)
  function posizioniRighe() {
    const pos = {};
    $("tab-lista").querySelectorAll("tr[data-nome]").forEach(function (tr) {
      pos[tr.getAttribute("data-nome")] = tr.getBoundingClientRect().top;
    });
    return pos;
  }

  function mostraLista(s) {
    const prima = posizioniRighe();
    const tb = $("tab-lista");
    tb.textContent = "";
    const fasiFinali = s.fase === "taglia" || s.fase === "restituisci";

    $("lista-vuota").hidden = s.lista !== null && s.lista.length > 0;
    $("lista-vuota").textContent = s.lista === null ? "La lista non esiste ancora." : "La lista è vuota: [ ]";
    $("lista-stato").textContent = s.lista === null ? "" :
      s.lista.length + (s.lista.length === 1 ? " elemento" : " elementi") +
      (s.ordinata ? " · ordinata per distanza" : " · nell'ordine del ciclo");

    if (s.lista) {
      s.lista.forEach(function (r, chiave) {
        let stato = "";
        if (fasiFinali) stato = chiave < k ? '✓<span class="stato-testo"> vicino</span>' : '✗<span class="stato-testo"> scartato</span>';
        const tr = riga([
          cella("<code>" + chiave + "</code>", "chiave"),
          cella('<code>"' + r.nome + '"</code>'),
          cella("<code>" + fmt(r.distanza) + "</code>", "num"),
          cella(stato, "stato")
        ]);
        tr.setAttribute("data-nome", r.nome);
        if (chiave === s.nuovo) tr.classList.add("nuova");
        if (fasiFinali) tr.classList.add(chiave < k ? "tenuta" : "scartata");
        if (!fasiFinali && s.i >= 0 && r.pokemon === s.i) tr.classList.add("nuova");
        tb.appendChild(tr);
      });
    }

    // FLIP: ogni riga parte da dove era e scivola nella nuova posizione
    if (ridotto) return;
    tb.querySelectorAll("tr[data-nome]").forEach(function (tr) {
      const nome = tr.getAttribute("data-nome");
      if (!(nome in prima)) return;
      const salto = prima[nome] - tr.getBoundingClientRect().top;
      if (Math.abs(salto) < 1) return;
      tr.style.transition = "none";
      tr.style.transform = "translateY(" + salto + "px)";
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          tr.style.transition = "transform 0.7s ease";
          tr.style.transform = "";
        });
      });
    });
  }

  function mostraRisultato(s) {
    const box = $("risultato");
    box.hidden = s.fase !== "restituisci";
    if (box.hidden) return;
    const righe = s.lista.slice(0, k).map(function (r, chiave) {
      return "    " + chiave + ' → ["nome" → "' + r.nome + '", "distanza" → ' + fmt(r.distanza) + "]";
    });
    $("risultato-codice").textContent = "[\n" + righe.join(",\n") + "\n]";
  }

  function mostraDati(s) {
    const tb = $("tab-dati");
    if (!tb.firstChild) {
      POKEMON.forEach(function (p, i) {
        tb.appendChild(riga([cella('<code>"' + p.nome + '"</code>'),
          cella("<code>[0 → " + p.hp + ", 1 → " + p.attack + "]</code>")]));
      });
    }
    Array.prototype.forEach.call(tb.rows, function (tr, i) { tr.classList.toggle("nuova", i === s.i); });
  }

  /* ------------------------------------------------------------------------
     7. Navigazione tra i passi
     ------------------------------------------------------------------------ */
  function mostra() {
    const s = passi[indice];
    $("spiegazione").innerHTML = s.testo;
    $("progresso").textContent = "Passo " + (indice + 1) + " di " + passi.length;
    mostraCodice(s);
    mostraVariabili(s);
    mostraLista(s);
    mostraRisultato(s);
    mostraDati(s);
    disegnaGrafico(s);
    $("btn-indietro").disabled = indice === 0;
    $("btn-inizio").disabled = indice === 0;
    $("btn-avanti").disabled = indice === passi.length - 1;
    $("btn-fine").disabled = indice === passi.length - 1;
    $("btn-iterazione").disabled = indice === passi.length - 1;
  }

  function vai(n) {
    indice = Math.max(0, Math.min(passi.length - 1, n));
    mostra();
  }

  function prossimaIterazione() {
    for (let n = indice + 1; n < passi.length; n++) {
      if (passi[n].fase === "prendi" || passi[n].fase === "fine-ciclo") return vai(n);
    }
    vai(passi.length - 1);
  }

  function ferma() {
    if (timer !== null) clearInterval(timer);
    timer = null;
    $("btn-play").textContent = "▶ Riproduci";
  }
  function riproduci() {
    if (timer !== null) return ferma();
    if (indice === passi.length - 1) vai(0);
    $("btn-play").textContent = "⏸ Pausa";
    timer = setInterval(function () {
      if (indice >= passi.length - 1) return ferma();
      vai(indice + 1);
    }, Number($("sel-velocita").value));
  }

  // rilegge i campi e fa ripartire la funzione
  function riparti() {
    ferma();
    const hp = parseInt($("in-hp").value, 10);
    const atk = parseInt($("in-attack").value, 10);
    const kk = parseInt($("in-k").value, 10);
    if (!isNaN(hp)) punto.hp = Math.max(0, Math.min(MAX_HP, hp));
    if (!isNaN(atk)) punto.attack = Math.max(0, Math.min(MAX_ATK, atk));
    if (!isNaN(kk)) k = Math.max(1, Math.min(POKEMON.length, kk));
    passi = generaPassi();
    vai(0);
  }

  /* ------------------------------------------------------------------------
     8. Avvio
     ------------------------------------------------------------------------ */
  function avvia() {
    const svg = $("grafico");
    disegnaSfondo(svg);
    preparaCodice();

    // clic sul grafico: sposta il punto
    svg.addEventListener("click", function (ev) {
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = ev.clientX; pt.y = ev.clientY;
      const p = pt.matrixTransform(ctm.inverse());
      const hp = Math.round((p.x - SX) / U);
      const atk = Math.round((SY + ALT - p.y) / U);
      if (hp < 0 || hp > MAX_HP || atk < 0 || atk > MAX_ATK) return;
      $("in-hp").value = hp;
      $("in-attack").value = atk;
      riparti();
    });

    ["in-hp", "in-attack", "in-k"].forEach(function (id) {
      $(id).addEventListener("change", riparti);
    });
    $("input").addEventListener("submit", function (ev) { ev.preventDefault(); riparti(); });

    $("btn-inizio").addEventListener("click", function () { ferma(); vai(0); });
    $("btn-indietro").addEventListener("click", function () { ferma(); vai(indice - 1); });
    $("btn-avanti").addEventListener("click", function () { ferma(); vai(indice + 1); });
    $("btn-iterazione").addEventListener("click", function () { ferma(); prossimaIterazione(); });
    $("btn-fine").addEventListener("click", function () { ferma(); vai(passi.length - 1); });
    $("btn-play").addEventListener("click", riproduci);
    $("sel-velocita").addEventListener("change", function () {
      if (timer !== null) { ferma(); riproduci(); }
    });

    // tastiera: frecce, Home, Fine (non mentre si scrive in un campo)
    document.addEventListener("keydown", function (ev) {
      const t = ev.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
      if (ev.key === "ArrowRight") { ferma(); vai(indice + 1); ev.preventDefault(); }
      else if (ev.key === "ArrowLeft") { ferma(); vai(indice - 1); ev.preventDefault(); }
      else if (ev.key === "Home") { ferma(); vai(0); ev.preventDefault(); }
      else if (ev.key === "End") { ferma(); vai(passi.length - 1); ev.preventDefault(); }
    });

    riparti();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", avvia);
  else avvia();
})();
