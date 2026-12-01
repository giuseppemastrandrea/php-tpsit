/* ==========================================================================
   app.js — i due terminali, la spiegazione di ogni scambio, le sfide
   e le carte "Cosa succede se…".
   Il comportamento del server sta in server.js.
   ========================================================================== */
(function () {
  "use strict";

  const S = window.ServerPhp;

  /* ------------------------------------------------------------------------
     Utilità
     ------------------------------------------------------------------------ */
  function crea(tag, classe, testo) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (testo !== undefined) el.textContent = testo;
    return el;
  }
  function html(tag, classe, contenuto) {
    const el = crea(tag, classe);
    el.innerHTML = contenuto;
    return el;
  }
  function esc(t) {
    return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  // Rende visibili gli a capo dentro un valore (per esempio "Luigi\n")
  function mostraInvisibili(t) {
    return esc(t).replace(/\r/g, "<span class=\"invisibile\">\\r</span>").replace(/\n/g, "<span class=\"invisibile\">\\n</span>");
  }
  function leggi(chiave) { try { return localStorage.getItem(chiave); } catch (e) { return null; } }
  function salva(chiave, valore) { try { localStorage.setItem(chiave, valore); } catch (e) { /* niente */ } }

  /* ------------------------------------------------------------------------
     Stato
     ------------------------------------------------------------------------ */
  const stato = {
    sistema: "unix",
    server: { acceso: true, porta: 8080 },
    client: { connesso: false, conn: null, porta: 0, indirizzo: "[::1]", storia: [], posStoria: 0 },
    portaCasuale: 52000 + Math.floor(Math.random() * 8000)
  };

  const el = {
    sistema: document.getElementById("sistema"),
    aiuti: document.getElementById("aiuti"),
    grandi: document.getElementById("grandi"),
    stato: document.getElementById("lab-stato"),
    analisi: document.getElementById("analisi"),
    client: document.getElementById("term-client"),
    server: document.getElementById("term-server")
  };

  function Terminale(radice) {
    this.radice = radice;
    this.uscita = radice.querySelector(".terminale-uscita");
    this.prompt = radice.querySelector(".terminale-prompt");
    this.input = radice.querySelector(".terminale-input");
  }
  Terminale.prototype.riga = function (testo, classe) {
    const r = crea("div", "t-riga" + (classe ? " " + classe : ""));
    if (testo instanceof Node) r.appendChild(testo); else r.textContent = testo === "" ? "\u200b" : testo;
    this.uscita.appendChild(r);
    this.uscita.scrollTop = this.uscita.scrollHeight;
    return r;
  };
  Terminale.prototype.pulisci = function () { this.uscita.textContent = ""; };

  let pronto = false;   // diventa true alla fine dell'avvio
  const client = new Terminale(el.client);
  const server = new Terminale(el.server);

  function promptClient() {
    return stato.sistema === "windows" ? "PS C:\\Users\\studente> " : "studente@pc:~$ ";
  }
  function promptServer() {
    return stato.sistema === "windows" ? "PS C:\\Users\\studente\\demo-http> " : "studente@pc:~/demo-http$ ";
  }
  function comandoConnessione(porta) {
    return stato.sistema === "windows" ? "curl.exe telnet://localhost:" + porta : "nc localhost " + porta;
  }

  function aggiornaPrompt() {
    client.prompt.textContent = stato.client.connesso ? "" : promptClient();
    server.prompt.textContent = stato.server.acceso ? "" : promptServer();
    server.input.disabled = stato.server.acceso;
    server.input.placeholder = stato.server.acceso ? "il server è acceso: il terminale è occupato" : "";
    client.input.placeholder = stato.client.connesso ? "" : (aiuti() ? comandoConnessione(stato.server.porta) : "");
  }

  function aiuti() { return el.aiuti.checked; }

  /* ------------------------------------------------------------------------
     Il server: php -S localhost:8080
     ------------------------------------------------------------------------ */
  function logServer(testo) { server.riga(S.dataLog(new Date()) + " " + testo, "log"); }

  function accendiServer(porta, mostraComando) {
    if (mostraComando) server.riga(promptServer() + "php -S localhost:" + porta, "comando");
    stato.server.acceso = true;
    stato.server.porta = porta;
    logServer("PHP " + S.VERSIONE_PHP + " Development Server (http://localhost:" + porta + ") started");
    if (pronto) disegnaCartella();   // gli indirizzi dei file cambiano con la porta
    aggiornaPrompt();
    aggiornaStato();
  }

  function spegniServer() {
    if (!stato.server.acceso) { server.riga(promptServer() + server.input.value + "^C", "comando"); server.input.value = ""; return; }
    if (stato.client.connesso) chiudiConnessione("server-spento");
    server.riga("^C", "ctrlc");
    stato.server.acceso = false;
    aggiornaPrompt();
    aggiornaStato();
    server.input.focus();
  }

  function comandoServer(testo) {
    server.riga(promptServer() + testo, "comando");
    const t = testo.trim();
    if (t === "") return;
    const m = t.match(/^php\s+-S\s+(localhost|127\.0\.0\.1):(\d{1,5})$/);
    if (m) { accendiServer(parseInt(m[2], 10), false); return; }
    if (/^(clear|cls)$/.test(t)) { server.pulisci(); return; }
    if (/^php\s+-S/.test(t)) { server.riga("Scrivi indirizzo e porta attaccati, per esempio: php -S localhost:8080", "nota"); return; }
    erroreComando(server, t);
  }

  function erroreComando(term, t) {
    const nome = t.split(/\s+/)[0];
    if (stato.sistema === "windows") {
      term.riga(nome + " : Termine '" + nome + "' non riconosciuto come nome di cmdlet, funzione, programma eseguibile o file script.", "errore");
    } else {
      term.riga(nome + ": command not found", "errore");
    }
  }

  /* ------------------------------------------------------------------------
     Il client: nc o curl.exe
     ------------------------------------------------------------------------ */
  function comandoClient(testo) {
    client.riga(promptClient() + testo, "comando");
    const t = testo.trim();
    if (t === "") return;
    if (/^(clear|cls)$/.test(t)) { client.pulisci(); return; }

    let host = null, porta = null;
    if (stato.sistema === "unix") {
      if (/^curl(\.exe)?\b/.test(t)) {
        client.riga("(Su Linux e Mac la guida usa nc: nc localhost 8080)", "nota");
        return;
      }
      const m = t.match(/^nc\s+(\S+)\s+(\S+)$/);
      if (/^nc\b/.test(t) && !m) { client.riga("usage: nc [-46CDdFhklNnrStUuvZz] [...] [destination] [port]", "errore"); return; }
      if (m) { host = m[1]; porta = m[2]; }
    } else {
      if (/^nc\b/.test(t)) { erroreComando(client, t); spiegaSemplice("nc-windows"); return; }
      if (/^curl\s/.test(t) || t === "curl") {
        client.riga("curl : Il prefisso URI non è riconosciuto.", "errore");
        spiegaSemplice("curl-alias");
        segnaSfida("curl-alias");
        return;
      }
      const m = t.match(/^curl\.exe\s+telnet:\/\/([^:/\s]+)(?::(\d+))?\/?$/);
      if (/^curl\.exe\b/.test(t) && !m) { client.riga("curl: (3) URL rejected: Malformed input to a URL function", "errore"); return; }
      if (m) { host = m[1]; porta = m[2] || "23"; }
    }
    if (host === null) { erroreComando(client, t); return; }

    if (["localhost", "127.0.0.1", "::1"].indexOf(host) === -1) {
      client.riga("(Il simulatore conosce solo il server sul tuo computer, localhost. I server su Internet provali dal vero.)", "nota");
      return;
    }
    porta = /^\d+$/.test(porta) ? parseInt(porta, 10) : NaN;
    if (!stato.server.acceso || porta !== stato.server.porta) {
      // nessuno ascolta su quella porta: connessione rifiutata
      if (stato.sistema === "windows") {
        client.riga("curl: (7) Failed to connect to " + host + " port " + porta + " after 2041 ms: Couldn't connect to server", "errore");
      }
      spiegaRifiuto(porta);
      segnaSfida("porta");
      return;
    }
    apriConnessione(host);
  }

  function apriConnessione(host) {
    stato.client.connesso = true;
    stato.client.conn = new S.Connessione();
    stato.client.porta = ++stato.portaCasuale;
    stato.client.indirizzo = host === "127.0.0.1" ? "127.0.0.1" : "[::1]";
    logServer(stato.client.indirizzo + ":" + stato.client.porta + " Accepted");
    segnaSfida("connessione");
    el.analisi.textContent = "";
    aggiornaPrompt();
    aggiornaStato({ tipo: "attesa", cosa: "riga" });
  }

  function chiudiConnessione(motivo) {
    logServer(stato.client.indirizzo + ":" + stato.client.porta + " Closing");
    stato.client.connesso = false;
    stato.client.conn = null;
    aggiornaPrompt();
    aggiornaStato();
    if (motivo === "server-spento") client.riga("(il server si è spento e la connessione si è chiusa)", "nota");
  }

  // Una riga spedita dentro la connessione
  function spedisci(testo) {
    client.riga(testo, "tu");
    const esito = stato.client.conn.ricevi(testo);
    if (esito.tipo === "attesa") { aggiornaStato(esito); return; }
    if (esito.tipo === "risposta") {
      stampaRisposta(esito);
      logServer(stato.client.indirizzo + ":" + stato.client.porta + " " + esito.log);
      chiudiConnessione();
      spiegaRisposta(esito);
      if (esito.file) illuminaFile(esito.file.nome);
      controllaSfide(esito);
      return;
    }
    if (esito.tipo === "malformata") {
      logServer(stato.client.indirizzo + ":" + stato.client.porta + " Invalid request (Malformed HTTP request)");
      chiudiConnessione();
      spiegaMalformata(esito);
      if (esito.motivo === "avanzo") segnaSfida("piccolo");
    }
  }

  function ctrlCClient() {
    if (!stato.client.connesso) {
      client.riga(promptClient() + client.input.value + "^C", "comando");
      client.input.value = "";
      return;
    }
    if (client.input.value) client.riga(client.input.value, "tu");
    client.input.value = "";
    client.riga("^C", "ctrlc");
    const conn = stato.client.conn;
    if (conn.haRicevutoQualcosa()) {
      logServer(stato.client.indirizzo + ":" + stato.client.porta + " Invalid request (Unexpected EOF)");
    }
    const fase = conn.fase;
    const r = conn.richiesta;
    chiudiConnessione();
    spiegaInterruzione(fase, r, conn);
    if (fase === "corpo") segnaSfida("attesa");
  }

  // La risposta nel terminale del client, con le parti evidenziate (se gli aiuti sono attivi)
  function stampaRisposta(e) {
    const prima = crea("span");
    prima.appendChild(crea("span", "r-versione", e.versione + " "));
    prima.appendChild(crea("span", "r-codice", String(e.codice)));
    prima.appendChild(crea("span", "r-testo", " " + e.testo));
    client.riga(prima, "server r-status");
    e.intestazioni.forEach(function (h) {
      const r = crea("span");
      r.appendChild(crea("span", "r-nome", h[0]));
      r.appendChild(document.createTextNode(": " + h[1]));
      client.riga(r, "server r-header");
    });
    client.riga("", "server r-vuota");
    if (e.corpo) {
      const righe = e.corpo.replace(/\n$/, "").split("\n");
      righe.forEach(function (t) { client.riga(t, "server r-corpo"); });
    }
  }

  /* ------------------------------------------------------------------------
     Riga di stato: cosa sta aspettando il server
     ------------------------------------------------------------------------ */
  function aggiornaStato(esito) {
    let testo = "";
    if (!stato.server.acceso) {
      testo = "Il server è spento: nel terminale 1 riaccendilo con php -S localhost:" + stato.server.porta + ".";
    } else if (!stato.client.connesso) {
      testo = "Nessuna connessione aperta. Per aprirla: " + comandoConnessione(stato.server.porta);
    } else if (esito && esito.cosa === "riga") {
      testo = "Connessione aperta. Il server aspetta la riga di richiesta: metodo, percorso, versione.";
    } else if (esito && esito.cosa === "header") {
      testo = "Il server legge gli header. Una riga vuota (Invio a vuoto) gli dice: ho finito, tocca a te.";
    } else if (esito && esito.cosa === "corpo") {
      testo = "Il server aspetta il corpo: ricevuti " + esito.ricevuti + " byte su " + esito.attesi +
        " (Content-Length). Anche l'Invio conta: è un byte.";
    }
    el.stato.textContent = testo;
    el.stato.dataset.tipo = !stato.server.acceso ? "spento" : (stato.client.connesso ? "connesso" : "libero");
  }

  /* ------------------------------------------------------------------------
     Spiegazioni sotto i terminali
     ------------------------------------------------------------------------ */
  function blocco(titolo, classe) {
    const b = crea("section", "analisi-blocco" + (classe ? " " + classe : ""));
    b.appendChild(crea("h3", "", titolo));
    return b;
  }
  function esito(titolo, simbolo, tipo, testoHtml) {
    el.analisi.textContent = "";
    const testa = crea("div", "analisi-esito analisi-" + tipo);
    testa.appendChild(crea("span", "analisi-simbolo", simbolo));
    const t = crea("div");
    t.appendChild(crea("p", "analisi-titolo", titolo));
    if (testoHtml) t.appendChild(html("div", "analisi-testo", testoHtml));
    testa.appendChild(t);
    el.analisi.appendChild(testa);
  }

  function spiegaSemplice(caso) {
    if (caso === "nc-windows") {
      esito("nc non c'è su Windows", "ⓘ", "info", "<p>Su Windows la guida usa <code>curl.exe telnet://localhost:8080</code>.</p>");
    } else if (caso === "curl-alias") {
      esito("In PowerShell curl non è curl", "✕", "errore",
        "<p>Scritto senza estensione, <code>curl</code> è un altro nome di <code>Invoke-WebRequest</code>, un comando " +
        "di PowerShell che non conosce <code>telnet://</code>. Scrivi <code>curl.exe</code>.</p>");
    }
  }

  function spiegaRifiuto(porta) {
    const motivo = !stato.server.acceso
      ? "Il server è spento: nessun programma ascolta su nessuna porta."
      : "Il server ascolta sulla porta <strong>" + stato.server.porta + "</strong>, tu hai bussato alla <strong>" +
        (isNaN(porta) ? "?" : porta) + "</strong>: lì non risponde nessuno.";
    esito("Connessione rifiutata", "✕", "errore",
      "<p>" + motivo + "</p>" +
      (stato.sistema === "unix" ? "<p><code>nc</code> non scrive niente: torna semplicemente al prompt.</p>" : ""));
  }

  // Le righe della richiesta, ognuna con la sua etichetta
  function anatomiaRichiesta(r, righe) {
    const b = blocco("La richiesta che hai spedito", "analisi-richiesta");
    const lista = crea("ol", "anatomia");
    let fase = "riga";
    let corpoVisto = false;
    righe.forEach(function (riga) {
      const li = crea("li");
      if (fase === "riga") {
        li.className = "an-riga";
        const pezzi = riga.trim().split(/ +/);
        const nomi = ["metodo", "percorso", "versione"];
        const cont = crea("span", "an-pezzi");
        pezzi.forEach(function (p, i) {
          const pz = crea("span", "an-pezzo");
          if (i === 1 && p.indexOf("?") !== -1) {
            pz.appendChild(document.createTextNode(p.slice(0, p.indexOf("?"))));
            pz.appendChild(crea("span", "an-query", p.slice(p.indexOf("?"))));
          } else pz.textContent = p;
          pz.appendChild(crea("small", "", nomi[i] || "pezzo in più!"));
          cont.appendChild(pz);
        });
        li.appendChild(cont);
        li.appendChild(crea("span", "an-etichetta", "riga di richiesta"));
        fase = "header";
      } else if (fase === "header" && riga !== "") {
        li.className = "an-header";
        const d = riga.indexOf(":");
        if (d === -1) {
          li.appendChild(crea("code", "", riga));
          li.appendChild(crea("span", "an-etichetta an-problema", "manca «:» — il server la ignora"));
        } else {
          const c = crea("code");
          c.appendChild(crea("span", "an-nome", riga.slice(0, d)));
          c.appendChild(document.createTextNode(riga.slice(d)));
          li.appendChild(c);
          li.appendChild(crea("span", "an-etichetta", "header"));
        }
      } else if (fase === "header") {
        li.className = "an-vuota";
        li.appendChild(crea("code", "", "⏎"));
        li.appendChild(crea("span", "an-etichetta", "riga vuota: fine degli header"));
        fase = "corpo";
      } else {
        li.className = "an-corpo";
        li.appendChild(crea("code", "", riga === "" ? "⏎" : riga));
        if (!corpoVisto) li.appendChild(crea("span", "an-etichetta", "corpo"));
        corpoVisto = true;
      }
      lista.appendChild(li);
    });
    b.appendChild(lista);

    if (r.contentLength !== null && r.contentLength !== undefined) {
      const spediti = S.byte(r.corpoGrezzo || "");
      let testo = "<p class=\"an-conto\">Content-Length: <strong>" + r.contentLength + "</strong> byte dichiarati · " +
        "spediti dopo la riga vuota: <strong>" + spediti + "</strong> byte" +
        (spediti ? " (compreso l'Invio finale)" : "") + "</p>";
      if (/[^\x00-\x7f]/.test(r.corpoGrezzo || "")) {
        testo += "<p class=\"an-conto\">Nel corpo ci sono lettere accentate: in UTF-8 ognuna vale 2 byte.</p>";
      }
      b.appendChild(html("div", "", testo));
    }
    return b;
  }

  function tabellaCoppie(nome, elenco) {
    const box = crea("div", "coppie");
    const titolo = crea("p", "coppie-titolo");
    titolo.appendChild(crea("code", "", nome));
    titolo.appendChild(document.createTextNode(elenco.length
      ? " contiene " + elenco.length + (elenco.length === 1 ? " coppia" : " coppie") + " chiave → valore"
      : " è vuoto"));
    box.appendChild(titolo);
    if (!elenco.length) return box;
    const t = crea("table");
    t.innerHTML = "<thead><tr><th>Chiave</th><th class=\"coppie-freccia\">→</th><th>Valore</th></tr></thead>";
    const tb = crea("tbody");
    elenco.forEach(function (c) {
      const tr = crea("tr");
      tr.innerHTML = "<td><code class=\"coppie-chiave\">\"" + esc(c[0]) + "\"</code></td><td class=\"coppie-freccia\">→</td>" +
        "<td><code class=\"coppie-valore\">\"" + mostraInvisibili(c[1]) + "\"</code></td>";
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    const scorri = crea("div", "tabella");
    scorri.appendChild(t);
    box.appendChild(scorri);
    return box;
  }

  // Il contenuto di un file della cartella, evidenziato
  const LINGUE = { php: ["php", "PHP"], html: ["html", "HTML"], txt: ["testo", "Testo"] };
  function codiceFile(file) {
    const est = file.nome.split(".").pop();
    const lingua = LINGUE[est] || ["testo", ""];
    const testo = file.contenuto.replace(/\n$/, "");
    const pre = crea("pre", "codice");
    if (lingua[1]) pre.setAttribute("data-lingua", lingua[1]);
    const code = crea("code");
    code.innerHTML = window.CodicePHP ? window.CodicePHP.evidenzia(testo, lingua[0]) : esc(testo);
    pre.appendChild(code);
    return pre;
  }

  /* ------------------------------------------------------------------------
     La cartella demo-http: elenco dei file e contenuto del file scelto
     ------------------------------------------------------------------------ */
  const ICONE = { php: "⚙", html: "🌐", txt: "📝" };
  let fileScelto = S.FILE[0];

  function disegnaCartella() {
    const ul = document.getElementById("cartella-elenco");
    ul.textContent = "";
    S.FILE.forEach(function (f) {
      const li = crea("li");
      const b = crea("button", "cartella-voce");
      b.type = "button";
      b.setAttribute("aria-pressed", f === fileScelto ? "true" : "false");
      b.dataset.file = f.nome;
      b.appendChild(crea("span", "cartella-icona", ICONE[f.nome.split(".").pop()] || "📄"));
      const testi = crea("span", "cartella-testi");
      testi.appendChild(crea("span", "cartella-nome", f.nome));
      testi.appendChild(crea("small", "", (f.tipo === "php" ? "script PHP · eseguito" : "statico · spedito così com'è") +
        " · " + S.byte(f.contenuto) + " byte"));
      b.appendChild(testi);
      b.addEventListener("click", function () { fileScelto = f; disegnaCartella(); });
      li.appendChild(b);
      ul.appendChild(li);
    });

    const box = document.getElementById("cartella-file");
    box.textContent = "";
    const f = fileScelto;
    const testa = crea("p", "cartella-percorso");
    testa.innerHTML = "<code>demo-http/" + esc(f.nome) + "</code> <span aria-hidden=\"true\">⇄</span> " +
      "<code>http://localhost:" + stato.server.porta + "/" + (f.nome === "index.php" ? "" : esc(f.nome)) + "</code>";
    box.appendChild(testa);
    box.appendChild(crea("p", "cartella-descrizione", f.descrizione));
    box.appendChild(codiceFile(f));
    const chiedi = crea("button", "pulsante", "▶ Chiedilo con una GET");
    chiedi.type = "button";
    chiedi.addEventListener("click", function () {
      scriviPerMe(comandoConnessione(stato.server.porta),
        ["GET /" + (f.nome === "index.php" ? "" : f.nome) + " HTTP/1.1", "Host: localhost", ""]);
      el.client.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    box.appendChild(chiedi);
  }

  // Quando una richiesta arriva a un file, il file si illumina nella cartella
  function illuminaFile(nome) {
    // il file chiesto diventa anche quello mostrato
    S.FILE.forEach(function (f) { if (f.nome === nome) fileScelto = f; });
    disegnaCartella();
    const b =document.querySelector('.cartella-voce[data-file="' + nome + '"]');
    if (!b) return;
    b.classList.remove("appena");
    void b.offsetWidth;
    b.classList.add("appena");
  }

  const FAMIGLIE = { 2: "2xx: tutto bene", 3: "3xx: la risorsa è altrove", 4: "4xx: errore del client (cioè tuo)", 5: "5xx: errore del server" };
  const NOTE_HEADER = {
    "host": "il server di PHP ripete l'Host che gli hai mandato",
    "date": "data e ora della risposta, sempre in GMT",
    "connection": "close: dopo questa risposta il server chiude. Per un'altra richiesta riapri la connessione",
    "x-powered-by": "chi ha prodotto la pagina: PHP",
    "content-type": "cosa c'è nel corpo",
    "content-length": "quanti byte è lungo il corpo"
  };

  function anatomiaRisposta(e) {
    const b = blocco("La risposta del server", "analisi-risposta");
    const status = html("p", "an-status",
      "<span class=\"an-pezzo\">" + esc(e.versione) + "<small>versione</small></span>" +
      "<span class=\"an-pezzo an-codice\">" + e.codice + "<small>codice</small></span>" +
      "<span class=\"an-pezzo\">" + esc(e.testo) + "<small>per gli umani</small></span>");
    b.appendChild(status);
    b.appendChild(html("p", "an-famiglia", "Prima cifra <strong>" + String(e.codice)[0] + "</strong> → " + FAMIGLIE[String(e.codice)[0]]));
    const ul = crea("ul", "an-header-risposta");
    e.intestazioni.forEach(function (h) {
      const li = crea("li");
      const c = crea("code");
      c.appendChild(crea("span", "an-nome", h[0]));
      c.appendChild(document.createTextNode(": " + h[1]));
      li.appendChild(c);
      const nota = NOTE_HEADER[h[0].toLowerCase()];
      if (nota) li.appendChild(crea("span", "an-nota", nota));
      ul.appendChild(li);
    });
    b.appendChild(ul);
    if (e.corpo) {
      b.appendChild(crea("p", "an-sottotitolo", "Corpo (dopo la riga vuota):"));
      const pre = crea("pre", "codice an-corpo-risposta");
      pre.appendChild(crea("code", "", e.corpo.replace(/\n$/, "")));
      b.appendChild(pre);
    } else if (e.richiesta.metodo === "HEAD") {
      b.appendChild(html("p", "an-nota-blocco", "Con <code>HEAD</code> il server manda solo status line e header, senza corpo."));
    }
    return b;
  }

  function spiegaRisposta(e) {
    const r = e.richiesta;
    let titolo, testo = "";
    if (e.motivo === "statico") {
      titolo = "Risposta 200 OK: il file " + e.file.nome;
      testo += "<p><code>" + e.file.nome + "</code> è un <strong>file statico</strong>: il server non esegue niente, " +
        "lo legge dalla cartella e lo spedisce così com'è. Per questo ne conosce subito la lunghezza " +
        "(<code>Content-Length</code>) e non c'è <code>X-Powered-By</code>: PHP non è intervenuto.</p>";
      if (r.percorso.indexOf("?") !== -1) testo += "<p>⚠ La query string non serve a niente: un file statico non la legge.</p>";
    } else if (e.file && e.file.nome === "conto.php") {
      titolo = "Risposta 200 OK: lo script conto.php";
      testo += "<p>Il server ha <strong>eseguito</strong> <code>conto.php</code> e ha spedito solo quello che lo script ha stampato " +
        "con <code>echo</code>: <code>&lt;p&gt;6 per 7 fa 42&lt;/p&gt;</code>. Il codice (<code>$a</code>, <code>$b</code>, il calcolo) " +
        "è rimasto sul server: il client non lo vede mai.</p>";
    } else if (e.codice === 200) {
      titolo = "Risposta " + e.codice + " " + e.testo + ": Ciao " + e.php.nome.replace(/\n/g, "↵") + "!";
      if (e.php.origine === "get") testo += "<p>Il nome è arrivato nella <strong>query string</strong>: PHP l'ha messo in <code>$_GET</code>.</p>";
      if (e.php.origine === "post") testo += "<p>Il nome è arrivato nel <strong>corpo</strong>: PHP l'ha messo in <code>$_POST</code>.</p>";
      if (e.php.origine === "predefinito") testo += "<p>Nessun dato <code>nome</code> né in <code>$_GET</code> né in <code>$_POST</code>: la pagina usa <code>'sconosciuto'</code>.</p>";
      if (e.php.origine === "get" && e.php.post.length) testo += "<p>C'era un <code>nome</code> anche in <code>$_POST</code>, ma la pagina guarda prima <code>$_GET</code>.</p>";
    } else if (e.codice === 404) {
      titolo = "Risposta 404 Not Found";
      testo = "<p>Il file <code>" + esc(r.percorso.split("?")[0]) + "</code> non esiste. Il server di PHP dà 404 ai file con estensione che non trova; i percorsi senza estensione li manda a <code>index.php</code>.</p>";
    } else if (e.codice === 501) {
      titolo = "Risposta 501 Not Implemented";
      testo = "<p>Il server non conosce il metodo <code>" + esc(r.metodo) + "</code>. I metodi si scrivono tutti in maiuscolo: <code>GET</code>, <code>POST</code>…</p>";
    }
    // Note sui casi particolari
    if (r.versione === "1.1" && !hasHeader(r, "host")) {
      testo += "<p>⚠ Manca <code>Host</code>, obbligatorio in HTTP/1.1. Il server di PHP è tollerante e risponde lo stesso; Apache risponderebbe <code>400 Bad Request</code>.</p>";
    }
    if (r.versione === "0.9") testo += "<p>⚠ Nella riga di richiesta manca la versione: il server la considera HTTP/0.9, la versione del 1991.</p>";
    if (r.metodo === "POST" && (r.contentLength === null || r.contentLength === undefined)) {
      testo += "<p>⚠ POST senza <code>Content-Length</code>: il server pensa che il corpo sia vuoto e risponde subito. Quello che scrivi dopo non arriva più.</p>";
    }
    if (e.php && e.php.postIgnorato) {
      testo += "<p>⚠ Il corpo è arrivato, ma <code>Content-Type</code> non è <code>application/x-www-form-urlencoded</code>: PHP non ha riempito <code>$_POST</code>.</p>";
    }
    if (e.php && /\n/.test(e.php.nome)) {
      testo += "<p>⚠ Content-Length comprendeva anche l'Invio: l'a capo è finito dentro il nome (guarda il valore in <code>$_POST</code>).</p>";
    }
    if (r.header.some(function (h) { return h.senzaDuePunti; })) {
      testo += "<p>⚠ Una riga di header senza <code>:</code> è stata ignorata.</p>";
    }
    esito(titolo, e.codice < 400 ? "✓" : "!", e.codice < 400 ? "ok" : "avviso", testo);

    const griglia = crea("div", "analisi-griglia");
    const sinistra = crea("div");
    sinistra.appendChild(anatomiaRichiesta(r, e.righe));
    if (e.file) {
      const b = blocco("Sul server: " + e.file.nome + (e.file.tipo === "php" ? " (eseguito)" : " (spedito così com'è)"));
      if (e.file.nome === "index.php") {
        b.appendChild(tabellaCoppie("$_GET", e.php.get));
        b.appendChild(tabellaCoppie("$_POST", e.php.post));
        b.appendChild(html("p", "an-nota-blocco", "<code>$_SERVER['REQUEST_METHOD']</code> vale <code>\"" + esc(r.metodo) + "\"</code>"));
      }
      b.appendChild(codiceFile(e.file));
      sinistra.appendChild(b);
    }
    griglia.appendChild(sinistra);
    griglia.appendChild(anatomiaRisposta(e));
    el.analisi.appendChild(griglia);
  }

  function hasHeader(r, nome) {
    return r.header.some(function (h) { return !h.senzaDuePunti && h.nome.toLowerCase() === nome; });
  }

  const MOTIVI = {
    "spazio-finale": "La riga di richiesta finisce con uno spazio: dopo <code>HTTP/1.1</code> non deve esserci niente.",
    "spazi": "Nella riga di richiesta i pezzi devono essere tre, separati da spazi: metodo, percorso, versione. " +
      "Uno spazio dentro il percorso crea un pezzo in più. Nella query string lo spazio si scrive <code>+</code> oppure <code>%20</code>.",
    "pezzi": "La riga di richiesta deve avere almeno metodo e percorso, separati da uno spazio.",
    "metodo": "Il metodo si scrive in maiuscolo: <code>GET</code>, <code>POST</code>.",
    "versione": "La versione si scrive esattamente così: <code>HTTP/1.1</code> (maiuscolo, con la barra e il punto).",
    "content-length-non-numero": "Il valore di <code>Content-Length</code> deve essere un numero di byte."
  };

  function spiegaMalformata(e) {
    let testo;
    if (e.motivo === "avanzo") {
      const r = e.richiesta;
      testo = "<p>Hai dichiarato <code>Content-Length: " + r.contentLength + "</code>, ma hai spedito " +
        S.byte(r.corpoGrezzo) + " byte. Il server ha preso i primi " + r.contentLength + " come corpo (<code>" +
        mostraInvisibili(r.corpo) + "</code>) e poi si è ritrovato <code>" + mostraInvisibili(e.dettaglio) +
        "</code>, che non è l'inizio di una richiesta valida.</p>";
      if (/[^\x00-\x7f]/.test(r.corpoGrezzo)) testo += "<p>Nel corpo ci sono lettere accentate: in UTF-8 ognuna vale 2 byte. Content-Length conta i byte, non i caratteri.</p>";
    } else {
      testo = "<p>" + (MOTIVI[e.motivo] || "") + (e.dettaglio ? " " + esc(e.dettaglio) : "") + "</p>";
    }
    testo += "<p>Il server non risponde nemmeno con un errore: chiude la connessione. Nel suo terminale scrive <code>Malformed HTTP request</code>.</p>";
    esito("Nessuna risposta: richiesta malformata", "✕", "errore", testo);
    const griglia = crea("div", "analisi-griglia");
    griglia.appendChild(anatomiaRichiesta(e.richiesta, e.righe));
    el.analisi.appendChild(griglia);
  }

  function spiegaInterruzione(fase, r, conn) {
    let testo;
    if (fase === "riga") testo = "<p>Hai chiuso la connessione prima di scrivere la riga di richiesta.</p>";
    else if (fase === "header") testo = "<p>Il server stava ancora leggendo gli header: mancava la <strong>riga vuota</strong> che dice «ho finito».</p>";
    else if (fase === "corpo") {
      const ricevuti = S.byte(r.corpoGrezzo);
      testo = "<p>Il server aspettava " + r.contentLength + " byte di corpo (Content-Length) e ne erano arrivati " + ricevuti +
        ": ne mancavano " + (r.contentLength - ricevuti) + ". Avrebbe aspettato per sempre.</p>";
    } else testo = "";
    if (conn.haRicevutoQualcosa()) testo += "<p>Nel terminale del server: <code>Unexpected EOF</code>, la connessione si è chiusa a metà richiesta.</p>";
    esito("Connessione interrotta con Ctrl+C", "■", "info", testo);
    if (conn.haRicevutoQualcosa()) {
      const griglia = crea("div", "analisi-griglia");
      griglia.appendChild(anatomiaRichiesta(r, conn.righe));
      el.analisi.appendChild(griglia);
    }
  }

  /* ------------------------------------------------------------------------
     Sfide: si spuntano da sole
     ------------------------------------------------------------------------ */
  const SFIDE = [
    { id: "connessione", testo: "Apri una connessione con il server" },
    { id: "get", testo: "Ricevi «Ciao sconosciuto!» con una GET (passo 1)" },
    { id: "query", testo: "Fatti salutare per nome con una GET (passo 2)" },
    { id: "due", testo: "Spedisci due dati nella query string" },
    { id: "spazio", testo: "Fatti salutare con un nome che contiene uno spazio" },
    { id: "post", testo: "Fatti salutare per nome con una POST (passo 3)" },
    { id: "attesa", testo: "Content-Length troppo grande: il server aspetta, esci con Ctrl+C" },
    { id: "piccolo", testo: "Content-Length troppo piccolo: il server chiude senza rispondere" },
    { id: "statico", testo: "Chiedi un file statico (ciao.html o note.txt)" },
    { id: "script", testo: "Fai eseguire conto.php: nella risposta c'è il codice?" },
    { id: "404", testo: "Ricevi un 404 Not Found" },
    { id: "porta", testo: "Bussa a una porta dove non ascolta nessuno" }
  ];
  const CHIAVE_SFIDE = "php-tpsit-http-sfide";
  let fatte = {};
  try { fatte = JSON.parse(leggi(CHIAVE_SFIDE) || "{}") || {}; } catch (e) { fatte = {}; }

  function segnaSfida(id) {
    if (!SFIDE.some(function (s) { return s.id === id; }) || fatte[id]) return;
    fatte[id] = true;
    salva(CHIAVE_SFIDE, JSON.stringify(fatte));
    disegnaSfide(id);
  }

  function controllaSfide(e) {
    if (e.codice === 404) segnaSfida("404");
    if (e.motivo === "statico") segnaSfida("statico");
    if (e.file && e.file.nome === "conto.php") segnaSfida("script");
    if (!e.php || !e.php.origine) return;
    const m = e.richiesta.metodo;
    if (m === "GET" && e.php.origine === "predefinito") segnaSfida("get");
    if (m === "GET" && e.php.origine === "get") segnaSfida("query");
    if (e.php.get.length >= 2) segnaSfida("due");
    if (e.php.origine !== "predefinito" && / /.test(e.php.nome)) segnaSfida("spazio");
    if (m === "POST" && e.php.origine === "post") segnaSfida("post");
  }

  function disegnaSfide(appena) {
    const ul = document.getElementById("sfide-elenco");
    ul.textContent = "";
    let n = 0;
    SFIDE.forEach(function (s) {
      const ok = !!fatte[s.id];
      if (ok) n++;
      const li = crea("li", ok ? "fatta" : "");
      li.appendChild(crea("span", "sfida-segno", ok ? "☑" : "☐"));
      li.appendChild(crea("span", "", s.testo));
      if (s.id === appena) li.classList.add("appena");
      ul.appendChild(li);
    });
    document.getElementById("sfide-conteggio").textContent = "(" + n + " su " + SFIDE.length + ")";
  }

  document.getElementById("sfide-azzera").addEventListener("click", function () {
    fatte = {};
    salva(CHIAVE_SFIDE, "{}");
    disegnaSfide();
  });

  /* ------------------------------------------------------------------------
     Tastiera dei terminali
     ------------------------------------------------------------------------ */
  function invioClient(testo) {
    if (stato.client.connesso) {
      spedisci(testo);
    } else {
      if (testo.trim()) { stato.client.storia.push(testo); }
      stato.client.posStoria = stato.client.storia.length;
      comandoClient(testo);
    }
  }

  client.input.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") {
      ev.preventDefault();
      fermaScrittura();
      const testo = client.input.value;
      client.input.value = "";
      invioClient(testo);
    } else if ((ev.ctrlKey || ev.metaKey) && (ev.key === "c" || ev.key === "C") && !haSelezione(client.input)) {
      ev.preventDefault();
      fermaScrittura();
      ctrlCClient();
    } else if (!stato.client.connesso && (ev.key === "ArrowUp" || ev.key === "ArrowDown")) {
      ev.preventDefault();
      const s = stato.client.storia;
      if (!s.length) return;
      stato.client.posStoria = Math.max(0, Math.min(s.length, stato.client.posStoria + (ev.key === "ArrowUp" ? -1 : 1)));
      client.input.value = s[stato.client.posStoria] || "";
    }
  });

  // Incollare più righe: ogni riga completa viene spedita, l'ultima resta da scrivere
  client.input.addEventListener("paste", function (ev) {
    const testo = (ev.clipboardData || window.clipboardData).getData("text");
    if (!/\n/.test(testo)) return;
    ev.preventDefault();
    const righe = testo.replace(/\r/g, "").split("\n");
    const ultima = righe.pop();
    righe[0] = client.input.value + righe[0];
    client.input.value = "";
    righe.forEach(function (r) { invioClient(r); });
    client.input.value = ultima;
  });

  server.input.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") {
      ev.preventDefault();
      const t = server.input.value;
      server.input.value = "";
      comandoServer(t);
    } else if ((ev.ctrlKey || ev.metaKey) && (ev.key === "c" || ev.key === "C") && !haSelezione(server.input)) {
      ev.preventDefault();
      spegniServer();
    }
  });

  function haSelezione(input) { return input.selectionStart !== input.selectionEnd; }

  document.querySelectorAll("[data-ctrlc]").forEach(function (b) {
    b.addEventListener("click", function () {
      fermaScrittura();
      if (b.getAttribute("data-ctrlc") === "client") { ctrlCClient(); client.input.focus(); }
      else spegniServer();
    });
  });

  // Un clic sul terminale porta il cursore nella riga da scrivere
  [client, server].forEach(function (t) {
    t.uscita.addEventListener("click", function () { if (!window.getSelection().toString() && !t.input.disabled) t.input.focus(); });
  });

  /* ------------------------------------------------------------------------
     "Scrivi per me": il testo compare lettera per lettera, come scritto a mano
     ------------------------------------------------------------------------ */
  let scrittura = 0;   // cambia per interrompere una scrittura in corso
  function fermaScrittura() { scrittura++; }

  function scriviPerMe(comando, righe) {
    fermaScrittura();
    const mio = scrittura;
    if (stato.client.connesso) ctrlCClient();
    if (!stato.server.acceso) accendiServer(stato.server.porta, true);
    const daScrivere = [comando].concat(righe);
    let i = 0;
    client.input.focus();
    function prossimaRiga() {
      if (mio !== scrittura || i >= daScrivere.length) return;
      const testo = daScrivere[i++];
      let k = 0;
      (function lettera() {
        if (mio !== scrittura) return;
        if (k < testo.length) {
          client.input.value += testo[k++];
          setTimeout(lettera, 22);
        } else {
          setTimeout(function () {
            if (mio !== scrittura) return;
            client.input.value = "";
            invioClient(testo);
            setTimeout(prossimaRiga, 350);
          }, 200);
        }
      })();
    }
    client.input.value = "";
    prossimaRiga();
  }

  const ESEMPI = {
    passo1: ["GET / HTTP/1.1", "Host: localhost", ""],
    passo2: ["GET /?nome=Mario HTTP/1.1", "Host: localhost", ""],
    passo3: ["POST / HTTP/1.1", "Host: localhost", "Content-Type: application/x-www-form-urlencoded", "Content-Length: 10", "", "nome=Luigi"]
  };
  document.querySelectorAll("[data-esempio]").forEach(function (b) {
    b.addEventListener("click", function () {
      scriviPerMe(comandoConnessione(stato.server.porta), ESEMPI[b.getAttribute("data-esempio")]);
    });
  });

  /* ------------------------------------------------------------------------
     Opzioni: sistema, aiuti, caratteri grandi
     ------------------------------------------------------------------------ */
  function applicaOpzioni() {
    document.body.classList.toggle("senza-aiuti", !el.aiuti.checked);
    document.body.classList.toggle("caratteri-grandi", el.grandi.checked);
    aggiornaPrompt();
  }
  el.aiuti.addEventListener("change", function () { salva("php-tpsit-http-aiuti", el.aiuti.checked ? "1" : "0"); applicaOpzioni(); });
  el.grandi.addEventListener("change", function () { salva("php-tpsit-http-grandi", el.grandi.checked ? "1" : "0"); applicaOpzioni(); });
  el.sistema.addEventListener("change", function () {
    fermaScrittura();
    if (stato.client.connesso) ctrlCClient();
    stato.sistema = el.sistema.value;
    salva("php-tpsit-http-sistema", stato.sistema);
    client.pulisci();
    aggiornaPrompt();
    aggiornaStato();
  });

  /* ------------------------------------------------------------------------
     Schede (tab)
     ------------------------------------------------------------------------ */
  const tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function attiva(tab) {
    tabs.forEach(function (t) {
      const sel = t === tab;
      t.setAttribute("aria-selected", sel ? "true" : "false");
      t.tabIndex = sel ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !sel;
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { attiva(t); });
    t.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
      const altro = tabs[(i + (ev.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      attiva(altro);
      altro.focus();
    });
  });

  /* ------------------------------------------------------------------------
     Carte "Cosa succede se…"
     ------------------------------------------------------------------------ */
  function comandoPerSistema(carta) {
    if (carta.sistema) return carta.comando;
    const m = carta.comando.match(/^nc localhost (\d+)$/);
    if (m && stato.sistema === "windows") return "curl.exe telnet://localhost:" + m[1];
    return carta.comando;
  }

  function disegnaPrevisioni() {
    const box = document.getElementById("previsioni");
    (window.PREVISIONI || []).forEach(function (c, i) {
      const art = crea("article", "carta");
      art.appendChild(crea("h3", "", (i + 1) + ". " + c.titolo));
      const pre = crea("pre", "codice carta-richiesta");
      const code = crea("code");
      pre.appendChild(code);
      function riempi() {
        code.textContent = "";
        code.appendChild(crea("span", "carta-comando", "$ " + comandoPerSistema(c)));
        c.righe.forEach(function (r) {
          code.appendChild(document.createTextNode("\n"));
          if (r === "") code.appendChild(crea("span", "carta-comando", "⏎ (Invio a vuoto)"));
          else code.appendChild(document.createTextNode(r));
        });
      }
      riempi();
      art.riempi = riempi;
      art.appendChild(pre);
      art.appendChild(crea("p", "carta-domanda", c.domanda));
      const det = crea("details", "carta-risposta");
      det.appendChild(crea("summary", "", "Gira la carta"));
      det.appendChild(html("div", "", "<p>" + c.risposta + "</p>"));
      art.appendChild(det);
      const prova = crea("button", "pulsante", "▶ Provala nel laboratorio");
      prova.type = "button";
      prova.addEventListener("click", function () {
        if (c.sistema && c.sistema !== stato.sistema) {
          el.sistema.value = c.sistema;
          el.sistema.dispatchEvent(new Event("change"));
        }
        if (!stato.server.acceso || stato.server.porta !== 8080) {
          if (stato.server.acceso) spegniServer();
          accendiServer(8080, true);
        }
        attiva(document.getElementById("tab-lab"));
        el.client.scrollIntoView({ behavior: "smooth", block: "start" });
        scriviPerMe(comandoPerSistema(c), c.righe);
      });
      art.appendChild(prova);
      box.appendChild(art);
    });
    el.sistema.addEventListener("change", function () {
      box.querySelectorAll(".carta").forEach(function (a) { a.riempi(); });
    });
  }

  /* ------------------------------------------------------------------------
     Avvio
     ------------------------------------------------------------------------ */
  function avvia() {
    const sistemaSalvato = leggi("php-tpsit-http-sistema");
    if (sistemaSalvato === "windows" || sistemaSalvato === "unix") {
      stato.sistema = sistemaSalvato;
    } else if (/Windows/i.test(navigator.userAgent)) {
      stato.sistema = "windows";
    }
    el.sistema.value = stato.sistema;
    if (leggi("php-tpsit-http-aiuti") === "0") el.aiuti.checked = false;
    if (leggi("php-tpsit-http-grandi") === "1") el.grandi.checked = true;

    disegnaCartella();
    pronto = true;
    accendiServer(8080, true);
    applicaOpzioni();
    disegnaSfide();
    disegnaPrevisioni();
  }
  avvia();
})();
