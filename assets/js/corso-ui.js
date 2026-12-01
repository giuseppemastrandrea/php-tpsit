/* ==========================================================================
   corso-ui.js — genera, a partire da corso.js:
   - le schede della home (elementi con id "elenco-moduli" ed "elenco-strumenti");
   - l'indice del corso nella home (elemento con id "indice-corso");
   - i collegamenti "Modulo precedente / successivo" in fondo alle dispense
     (elemento con attributo data-navigazione-moduli).

   La pagina deve indicare nel <body>:
     data-radice="../../"         percorso verso la cartella principale del corso
     data-modulo="01-primi-passi" (solo nelle dispense) id del modulo in corso.js
   ========================================================================== */
(function () {
  "use strict";

  function radice() {
    return document.body.getAttribute("data-radice") || "";
  }

  // Crea un elemento con classe e testo (il testo non viene interpretato come HTML)
  function crea(tag, classe, testo) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (testo !== undefined) el.textContent = testo;
    return el;
  }

  // "01" per i moduli, "E1" per i moduli extra
  function sigla(voce, extra) {
    return extra ? "E" + voce.numero : String(voce.numero).padStart(2, "0");
  }
  function ordinati(elenco) {
    return (elenco || []).slice().sort(function (a, b) { return a.numero - b.numero; });
  }

  function creaScheda(voce, numerata, extra) {
    const li = document.createElement("li");
    const pubblicato = voce.stato === "pubblicato";
    const scheda = crea("article", "scheda" + (pubblicato ? "" : " scheda-preparazione"));

    if (!pubblicato) scheda.appendChild(crea("span", "etichetta-stato", "In preparazione"));
    if (numerata) {
      scheda.appendChild(crea("span", "scheda-numero", (extra ? "Modulo extra " : "Modulo ") + sigla(voce, extra)));
    }

    const h3 = crea("h3");
    if (pubblicato) {
      const a = crea("a", "scheda-link", voce.titolo);
      a.href = radice() + voce.percorso;
      h3.appendChild(a);
    } else {
      h3.textContent = voce.titolo;
    }
    scheda.appendChild(h3);
    scheda.appendChild(crea("p", "", voce.descrizione));

    if (voce.argomenti && voce.argomenti.length) {
      const ul = crea("ul", "scheda-argomenti");
      ul.setAttribute("aria-label", "Argomenti");
      voce.argomenti.forEach(function (arg) { ul.appendChild(crea("li", "", arg)); });
      scheda.appendChild(ul);
    }

    li.appendChild(scheda);
    return li;
  }

  function riempiHome() {
    const elencoModuli = document.getElementById("elenco-moduli");
    const elencoStrumenti = document.getElementById("elenco-strumenti");
    const elencoExtra = document.getElementById("elenco-extra");
    if (elencoModuli) {
      const moduli = CORSO.moduli.slice().sort(function (a, b) { return a.numero - b.numero; });
      moduli.forEach(function (m) { elencoModuli.appendChild(creaScheda(m, true)); });
    }
    if (elencoExtra) {
      const extra = ordinati(CORSO.extra);
      extra.forEach(function (m) { elencoExtra.appendChild(creaScheda(m, true, true)); });
      const sezione = elencoExtra.closest("section");
      if (!extra.length && sezione) sezione.hidden = true;
    }
    if (elencoStrumenti) {
      const strumenti = CORSO.strumenti || [];
      strumenti.forEach(function (s) { elencoStrumenti.appendChild(creaScheda(s, false)); });
      // nessuno strumento (ancora): nascondo tutta la sezione
      const sezione = elencoStrumenti.closest("section");
      if (!strumenti.length && sezione) sezione.hidden = true;
    }
  }

  // Indice del corso: ogni modulo con le sue sezioni (campo "sezioni" di corso.js)
  function riempiIndice() {
    const elenco = document.getElementById("indice-corso");
    if (!elenco) return;
    const voci = ordinati(CORSO.moduli).map(function (m) { return { m: m, extra: false }; })
      .concat(ordinati(CORSO.extra).map(function (m) { return { m: m, extra: true }; }));
    voci.forEach(function (v) {
      const m = v.m;
      const pubblicato = m.stato === "pubblicato";
      const li = crea("li", "indice-corso-modulo");
      const titolo = crea(pubblicato ? "a" : "span", "indice-corso-titolo");
      titolo.appendChild(crea("span", "indice-corso-numero", sigla(m, v.extra)));
      titolo.appendChild(document.createTextNode(" " + m.titolo + (pubblicato ? "" : " (in preparazione)")));
      if (pubblicato) titolo.href = radice() + m.percorso;
      li.appendChild(titolo);

      if (m.sezioni && m.sezioni.length) {
        const sotto = crea("ol", "indice-corso-sezioni");
        m.sezioni.forEach(function (s) {
          const voce = crea("li");
          if (pubblicato) {
            const a = crea("a", "", s.titolo);
            a.href = radice() + m.percorso + "#" + s.id;
            voce.appendChild(a);
          } else {
            voce.textContent = s.titolo;
          }
          sotto.appendChild(voce);
        });
        li.appendChild(sotto);
      }
      elenco.appendChild(li);
    });
  }

  function creaNavigazioneModuli() {
    const contenitore = document.querySelector("[data-navigazione-moduli]");
    const idModulo = document.body.getAttribute("data-modulo");
    if (!contenitore || !idModulo) return;

    const extra = ordinati(CORSO.extra).some(function (m) { return m.id === idModulo; });
    const moduli = extra ? ordinati(CORSO.extra) : ordinati(CORSO.moduli);
    const pos = moduli.findIndex(function (m) { return m.id === idModulo; });
    if (pos === -1) {
      contenitore.hidden = true; // modulo non (ancora) registrato in corso.js
      return;
    }

    function collegamento(voce, verso) {
      const etichetta = verso === "prec" ? "← Modulo precedente" : "Modulo successivo →";
      const box = crea("div", "nav-modulo nav-modulo-" + verso);
      box.appendChild(crea("span", "nav-modulo-etichetta", etichetta));
      if (voce.stato === "pubblicato") {
        const a = crea("a", "", (extra ? "E" : "") + voce.numero + ". " + voce.titolo);
        a.href = radice() + voce.percorso;
        box.appendChild(a);
      } else {
        box.appendChild(crea("span", "", (extra ? "E" : "") + voce.numero + ". " + voce.titolo + " (in preparazione)"));
      }
      return box;
    }

    if (pos > 0) contenitore.appendChild(collegamento(moduli[pos - 1], "prec"));
    if (pos < moduli.length - 1) contenitore.appendChild(collegamento(moduli[pos + 1], "succ"));
    if (!contenitore.children.length) contenitore.hidden = true;
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (!window.CORSO) {
      console.error("corso.js non è stato caricato: controlla il percorso nello <script>.");
      return;
    }
    riempiHome();
    riempiIndice();
    creaNavigazioneModuli();
  });
})();
