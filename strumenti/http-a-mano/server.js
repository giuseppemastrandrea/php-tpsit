/* ==========================================================================
   server.js — simulazione del server di sviluppo di PHP (php -S localhost:8080)
   nella cartella demo-http: la pagina index.php della guida "Parlare HTTP a mano"
   più tre file di esempio (conto.php, ciao.html, note.txt).

   I comportamenti sono stati registrati dal vero con PHP 8.3 e nc:
   - la richiesta viene letta riga per riga, come la spedisce netcat (una riga a ogni Invio);
   - una richiesta malformata non riceve risposta: il server chiude e basta;
   - con Content-Length il server aspetta esattamente quel numero di byte: se ne arrivano
     di più (oltre all'a capo finale) la richiesta è malformata, se ne arrivano di meno aspetta;
   - il server di PHP ripete l'header Host nella risposta e chiude sempre la connessione.
   ========================================================================== */
(function () {
  "use strict";

  const VERSIONE_PHP = "8.3.6";
  const METODI_NOTI = ["GET", "POST", "PUT", "DELETE", "HEAD", "OPTIONS", "PATCH", "TRACE", "CONNECT"];

  // I file nella cartella demo-http (index.php è quello della guida)
  const FILE = [
    {
      nome: "index.php",
      tipo: "php",
      descrizione: "La pagina della guida: saluta chi le manda un nome, in GET o in POST.",
      contenuto: [
        "<?php",
        "header('Content-Type: text/plain; charset=utf-8');",
        "$nome = $_GET['nome'] ?? $_POST['nome'] ?? 'sconosciuto';",
        "echo \"Ciao $nome!\\n\";",
        "echo \"Metodo: {$_SERVER['REQUEST_METHOD']}\\n\";",
        ""
      ].join("\n")
    },
    {
      nome: "conto.php",
      tipo: "php",
      descrizione: "Uno script che fa un calcolo: il codice resta sul server, al client arriva solo il risultato.",
      contenuto: [
        "<?php",
        "$a = 6;",
        "$b = 7;",
        "echo \"<p>$a per $b fa \" . ($a * $b) . \"</p>\\n\";",
        ""
      ].join("\n")
    },
    {
      nome: "ciao.html",
      tipo: "statico",
      contentType: "text/html; charset=UTF-8",
      descrizione: "Una pagina HTML: nessun codice da eseguire, il server la spedisce così com'è.",
      contenuto: [
        "<!DOCTYPE html>",
        "<html lang=\"it\">",
        "<head>",
        "  <meta charset=\"UTF-8\">",
        "  <title>Ciao</title>",
        "</head>",
        "<body>",
        "  <h1>Ciao!</h1>",
        "  <p>Questa pagina è un file HTML: il server la spedisce così com'è.</p>",
        "</body>",
        "</html>",
        ""
      ].join("\n")
    },
    {
      nome: "note.txt",
      tipo: "statico",
      contentType: "text/plain; charset=UTF-8",
      descrizione: "Un file di testo: anche questo viaggia così com'è, con un Content-Type diverso.",
      contenuto: "Questo è un file di testo.\nIl server lo spedisce così com'è.\n"
    }
  ];
  const SORGENTE_INDEX = FILE[0].contenuto.replace(/\n$/, "");

  function trovaFile(nome) {
    // Su Windows (e Mac) i nomi dei file non distinguono maiuscole e minuscole
    const n = nome.toLowerCase();
    for (let i = 0; i < FILE.length; i++) if (FILE[i].nome.toLowerCase() === n) return FILE[i];
    return null;
  }

  const codifica = new TextEncoder();
  function byte(testo) { return codifica.encode(testo).length; }

  // I primi n byte di un testo e quello che avanza (anche a metà di una lettera accentata)
  function tagliaByte(testo, n) {
    const b = codifica.encode(testo);
    const dec = new TextDecoder("utf-8");
    return { primi: dec.decode(b.slice(0, n)), resto: dec.decode(b.slice(n)), restoByte: b.length - n };
  }

  // Query string o corpo urlencoded → coppie [chiave, valore], decodificate come fa PHP
  function coppie(testo) {
    const risultato = [];
    if (!testo) return risultato;
    new URLSearchParams(testo).forEach(function (v, k) { risultato.push([k, v]); });
    return risultato;
  }
  // Come un array PHP: se una chiave si ripete vince l'ultima
  function comeArray(elenco) {
    const mappa = new Map();
    elenco.forEach(function (c) { mappa.set(c[0], c[1]); });
    return Array.from(mappa.entries());
  }
  function cerca(elenco, chiave) {
    for (let i = 0; i < elenco.length; i++) if (elenco[i][0] === chiave) return elenco[i][1];
    return null;
  }

  function pagina404(percorso) {
    return "<!doctype html><html><head><title>404 Not Found</title><style>\n" + STILE_ERRORE +
      "</style>\n</head><body><h1>Not Found</h1><p>The requested resource <code class=\"url\">" +
      percorso + "</code> was not found on this server.</p></body></html>";
  }
  const STILE_ERRORE =
    "body { background-color: #fcfcfc; color: #333333; margin: 0; padding:0; }\n" +
    "h1 { font-size: 1.5em; font-weight: normal; background-color: #9999cc; min-height:2em; line-height:2em; border-bottom: 1px inset black; margin: 0; }\n" +
    "h1, p { padding-left: 10px; }\n" +
    "code.url { background-color: #eeeeee; font-family:monospace; padding:0 2px;}\n";
  const PAGINA_501 = "<!doctype html><html><head><title>501 Not Implemented</title><style>\n" + STILE_ERRORE +
    "</style>\n</head><body><h1>Not Implemented</h1><p>Request method not supported.</p></body></html>";

  /* ------------------------------------------------------------------------
     Una connessione: riceve una riga alla volta e decide cosa fare.
     ricevi(riga) restituisce un esito:
       { tipo: "attesa", cosa: "riga" | "header" | "corpo", ricevuti, attesi }
       { tipo: "risposta", ... }      il server risponde e chiude
       { tipo: "malformata", motivo } il server chiude senza rispondere
     ------------------------------------------------------------------------ */
  function Connessione() {
    this.fase = "riga";
    this.righe = [];           // tutto quello che è stato spedito, riga per riga
    this.richiesta = { metodo: "", percorso: "", versione: "", header: [], corpo: "", corpoGrezzo: "", contentLength: null };
  }

  Connessione.prototype.haRicevutoQualcosa = function () {
    return this.righe.length > 0;
  };

  Connessione.prototype.malformata = function (motivo, dettaglio) {
    this.fase = "chiusa";
    return { tipo: "malformata", motivo: motivo, dettaglio: dettaglio || "", richiesta: this.richiesta, righe: this.righe };
  };

  Connessione.prototype.ricevi = function (riga) {
    const r = this.richiesta;
    this.righe.push(riga);

    if (this.fase === "riga") {
      if (riga === "") { this.righe.pop(); return { tipo: "attesa", cosa: "riga" }; } // righe vuote iniziali: ignorate
      if (/\s$/.test(riga)) return this.malformata("spazio-finale");
      const pezzi = riga.trim().split(/ +/);
      r.rigaRichiesta = riga;
      r.metodo = pezzi[0];
      r.percorso = pezzi[1] || "";
      if (pezzi.length === 1) return this.malformata("pezzi", "Nella riga di richiesta c'è un solo pezzo.");
      if (pezzi.length > 3) return this.malformata("spazi", "Nella riga di richiesta ci sono " + pezzi.length + " pezzi invece di 3.");
      if (!/^[A-Z][A-Za-z]*$/.test(r.metodo)) return this.malformata("metodo");
      if (pezzi.length === 2) {
        r.versione = "0.9";
      } else {
        const v = pezzi[2].match(/^HTTP\/(\d\.\d)$/);
        if (!v) return this.malformata("versione");
        r.versione = v[1];
      }
      this.fase = "header";
      return { tipo: "attesa", cosa: "header" };
    }

    if (this.fase === "header") {
      if (riga !== "") {
        const due = riga.indexOf(":");
        if (due === -1) r.header.push({ nome: riga, valore: "", senzaDuePunti: true });
        else r.header.push({ nome: riga.slice(0, due).trim(), valore: riga.slice(due + 1).trim() });
        return { tipo: "attesa", cosa: "header" };
      }
      // riga vuota: fine degli header
      const cl = this.header("content-length");
      if (cl !== null) {
        if (!/^\d+$/.test(cl)) return this.malformata("content-length-non-numero");
        r.contentLength = parseInt(cl, 10);
      }
      if (r.contentLength) {
        this.fase = "corpo";
        return { tipo: "attesa", cosa: "corpo", ricevuti: 0, attesi: r.contentLength };
      }
      return this.rispondi();
    }

    if (this.fase === "corpo") {
      // netcat spedisce la riga insieme al suo a capo: anche quello è un byte
      r.corpoGrezzo += riga + "\n";
      const ricevuti = byte(r.corpoGrezzo);
      if (ricevuti < r.contentLength) return { tipo: "attesa", cosa: "corpo", ricevuti: ricevuti, attesi: r.contentLength };
      const t = tagliaByte(r.corpoGrezzo, r.contentLength);
      r.corpo = t.primi;
      r.avanzo = t.resto;
      // l'a capo finale che avanza viene ignorato; qualunque altra cosa no
      if (!/^[\r\n]*$/.test(t.resto)) return this.malformata("avanzo", t.resto);
      return this.rispondi();
    }

    return { tipo: "chiusa" };
  };

  Connessione.prototype.header = function (nome) {
    const h = this.richiesta.header;
    for (let i = h.length - 1; i >= 0; i--) {
      if (!h[i].senzaDuePunti && h[i].nome.toLowerCase() === nome) return h[i].valore;
    }
    return null;
  };

  Connessione.prototype.rispondi = function () {
    const r = this.richiesta;
    this.fase = "chiusa";
    const host = this.header("host");
    const intestazioni = [];
    if (host !== null) intestazioni.push(["Host", host]);
    intestazioni.push(["Date", new Date().toUTCString()]);
    intestazioni.push(["Connection", "close"]);

    const esito = { tipo: "risposta", richiesta: r, righe: this.righe, versione: "HTTP/" + r.versione, intestazioni: intestazioni, php: null };
    const percorso = r.percorso.split("?")[0];
    const query = r.percorso.indexOf("?") === -1 ? "" : r.percorso.slice(r.percorso.indexOf("?") + 1);
    const ultimo = percorso.split("/").pop();

    if (METODI_NOTI.indexOf(r.metodo) === -1) {
      esito.codice = 501; esito.testo = "Not Implemented";
      intestazioni.push(["Content-Type", "text/html; charset=UTF-8"], ["Content-Length", String(byte(PAGINA_501))]);
      esito.corpo = PAGINA_501;
      esito.log = "[501]: NOTIMPLEMENTED " + percorso;
      esito.motivo = "metodo-sconosciuto";
      return esito;
    }

    // Quale file? Il server di PHP cerca il file nella cartella; i percorsi senza
    // estensione li manda a index.php, un file con estensione che non c'è dà 404
    // (la cartella demo-http non ha sottocartelle: /x/ciao.html non esiste)
    const nelPercorso = percorso.replace(/^\//, "");
    let file = nelPercorso.indexOf("/") === -1 ? trovaFile(nelPercorso) : null;
    if (!file && ultimo.indexOf(".") === -1) file = FILE[0];
    if (!file) {
      const corpo = pagina404(percorso);
      esito.codice = 404; esito.testo = "Not Found";
      intestazioni.push(["Content-Type", "text/html; charset=UTF-8"], ["Content-Length", String(byte(corpo))]);
      esito.corpo = r.metodo === "HEAD" ? "" : corpo;
      esito.log = "[404]: " + r.metodo + " " + r.percorso + " - No such file or directory";
      esito.motivo = "404";
      return esito;
    }
    esito.file = file;
    esito.codice = 200; esito.testo = "OK";
    esito.log = "[200]: " + r.metodo + " " + r.percorso;

    // File statico: spedito così com'è, con la sua lunghezza
    if (file.tipo === "statico") {
      intestazioni.push(["Content-Type", file.contentType], ["Content-Length", String(byte(file.contenuto))]);
      esito.corpo = r.metodo === "HEAD" ? "" : file.contenuto;
      esito.motivo = "statico";
      return esito;
    }

    // Script PHP: il server lo esegue e spedisce solo l'output
    const get = comeArray(coppie(query));
    const tipo = (this.header("content-type") || "").toLowerCase();
    const postValido = r.metodo === "POST" && tipo.indexOf("application/x-www-form-urlencoded") === 0;
    const post = postValido ? comeArray(coppie(r.corpo)) : [];
    esito.php = { get: get, post: post, postIgnorato: r.metodo === "POST" && !postValido && r.corpo !== "", tipo: tipo };
    esito.motivo = "php";

    let corpo;
    if (file.nome === "conto.php") {
      intestazioni.push(["X-Powered-By", "PHP/" + VERSIONE_PHP], ["Content-type", "text/html; charset=UTF-8"]);
      corpo = "<p>6 per 7 fa 42</p>\n";
    } else {
      let nome = cerca(get, "nome"), origine = "get";
      if (nome === null) { nome = cerca(post, "nome"); origine = "post"; }
      if (nome === null) { nome = "sconosciuto"; origine = "predefinito"; }
      esito.php.nome = nome;
      esito.php.origine = origine;
      intestazioni.push(["X-Powered-By", "PHP/" + VERSIONE_PHP], ["Content-Type", "text/plain; charset=utf-8"]);
      corpo = "Ciao " + nome + "!\nMetodo: " + r.metodo + "\n";
    }
    esito.corpo = r.metodo === "HEAD" ? "" : corpo;
    return esito;
  };

  // Data come nel log del server di PHP: [Tue Nov  3 11:41:18 2026]
  function dataLog(d) {
    const g = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
    const m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()];
    const due = function (n) { return String(n).padStart(2, "0"); };
    return "[" + g + " " + m + " " + String(d.getDate()).padStart(2, " ") + " " +
      due(d.getHours()) + ":" + due(d.getMinutes()) + ":" + due(d.getSeconds()) + " " + d.getFullYear() + "]";
  }

  window.ServerPhp = {
    VERSIONE_PHP: VERSIONE_PHP,
    SORGENTE_INDEX: SORGENTE_INDEX,
    FILE: FILE,
    Connessione: Connessione,
    byte: byte,
    dataLog: dataLog
  };
})();
