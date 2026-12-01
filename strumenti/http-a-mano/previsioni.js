/* ==========================================================================
   previsioni.js — carte "Cosa succede se…"
   Ogni carta: una richiesta da leggere, una domanda, la risposta da scoprire.
     comando  il comando che apre la connessione (versione Linux/Mac: per Windows
              lo converte app.js), oppure il comando da provare così com'è
     righe    le righe scritte dopo il comando ("" = Invio a vuoto)
     risposta HTML con la spiegazione
   Tutti i comportamenti sono stati provati dal vero con php -S (PHP 8.3) e nc.
   ========================================================================== */
window.PREVISIONI = [
  {
    titolo: "Una GET semplice",
    comando: "nc localhost 8080",
    righe: ["GET / HTTP/1.1", "Host: localhost", ""],
    domanda: "Cosa risponde il server? Con quale codice?",
    risposta: "<code>200 OK</code> e nel corpo <code>Ciao sconosciuto!</code> e <code>Metodo: GET</code>: " +
      "nessuno ha mandato un dato <code>nome</code>, quindi la pagina usa il valore predefinito."
  },
  {
    titolo: "Due dati nella query string",
    comando: "nc localhost 8080",
    righe: ["GET /?nome=Mario&citta=Bari HTTP/1.1", "Host: localhost", ""],
    domanda: "Quante coppie chiave → valore ci sono in $_GET? Cosa stampa la pagina?",
    risposta: "Due coppie: <code>nome → Mario</code> e <code>citta → Bari</code>, separate da <code>&amp;</code>. " +
      "La pagina usa solo <code>nome</code>: risponde <code>Ciao Mario!</code>."
  },
  {
    titolo: "La chiave con la maiuscola",
    comando: "nc localhost 8080",
    righe: ["GET /?Nome=Mario HTTP/1.1", "Host: localhost", ""],
    domanda: "Il server saluta Mario?",
    risposta: "No: <code>Ciao sconosciuto!</code>. Le chiavi distinguono maiuscole e minuscole: " +
      "<code>Nome</code> e <code>nome</code> sono due chiavi diverse, e la pagina cerca <code>nome</code>."
  },
  {
    titolo: "Un nome con lo spazio",
    comando: "nc localhost 8080",
    righe: ["GET /?nome=Mario Rossi HTTP/1.1", "Host: localhost", ""],
    domanda: "Cosa succede? Come si scrive correttamente?",
    risposta: "Nessuna risposta: il server chiude subito. Gli spazi separano i tre pezzi della riga di richiesta " +
      "e qui i pezzi diventano quattro. Nella query string lo spazio si scrive <code>+</code> oppure " +
      "<code>%20</code>: <code>/?nome=Mario+Rossi</code>."
  },
  {
    titolo: "Dimenticare la riga vuota",
    comando: "nc localhost 8080",
    righe: ["GET / HTTP/1.1", "Host: localhost"],
    domanda: "Hai premuto Invio una volta sola dopo l'header. Cosa fa il server?",
    risposta: "Aspetta. Senza riga vuota non sa che gli header sono finiti: potrebbe arrivarne un altro. " +
      "Basta premere Invio ancora una volta."
  },
  {
    titolo: "Il metodo in minuscolo",
    comando: "nc localhost 8080",
    righe: ["get / HTTP/1.1", "Host: localhost", ""],
    domanda: "Il server capisce lo stesso?",
    risposta: "No: la richiesta è malformata e il server chiude senza rispondere " +
      "(nel suo terminale scrive <code>Malformed HTTP request</code>). Il metodo si scrive in maiuscolo."
  },
  {
    titolo: "Senza Host",
    comando: "nc localhost 8080",
    righe: ["GET / HTTP/1.1", ""],
    domanda: "Host è obbligatorio in HTTP/1.1. Cosa risponde il server di PHP?",
    risposta: "Risponde lo stesso <code>200 OK</code>: il server di sviluppo di PHP è tollerante. " +
      "Un server di produzione come Apache, invece, risponderebbe <code>400 Bad Request</code>. " +
      "Nota anche che nella risposta manca la riga <code>Host</code>: il server di PHP la ripete solo se l'hai mandata."
  },
  {
    titolo: "Una POST ben fatta",
    comando: "nc localhost 8080",
    righe: ["POST / HTTP/1.1", "Host: localhost", "Content-Type: application/x-www-form-urlencoded", "Content-Length: 10", "", "nome=Luigi"],
    domanda: "Perché 10? Dove trova il nome la pagina?",
    risposta: "<code>nome=Luigi</code> sono 10 caratteri, cioè 10 byte. Il dato viaggia nel corpo: " +
      "PHP lo mette in <code>$_POST</code> e la pagina risponde <code>Ciao Luigi!</code> e <code>Metodo: POST</code>."
  },
  {
    titolo: "Content-Length troppo grande",
    comando: "nc localhost 8080",
    righe: ["POST / HTTP/1.1", "Host: localhost", "Content-Type: application/x-www-form-urlencoded", "Content-Length: 20", "", "nome=Luigi"],
    domanda: "Hai dichiarato 20 byte e ne hai mandati 11 (10 + l'Invio). Cosa succede?",
    risposta: "Il server aspetta i 9 byte che mancano e non risponde mai. Si esce con <kbd>Ctrl</kbd> + <kbd>C</kbd>; " +
      "nel terminale del server compare <code>Unexpected EOF</code>: la connessione si è chiusa a metà richiesta."
  },
  {
    titolo: "Content-Length troppo piccolo",
    comando: "nc localhost 8080",
    righe: ["POST / HTTP/1.1", "Host: localhost", "Content-Type: application/x-www-form-urlencoded", "Content-Length: 6", "", "nome=Luigi"],
    domanda: "Hai dichiarato 6 byte e ne hai mandati 11. Il server risponde Ciao L?",
    risposta: "No: nessuna risposta. Il server legge <code>nome=L</code> come corpo, poi si ritrova <code>uigi</code>, " +
      "che non è l'inizio di una richiesta valida. La richiesta è malformata e il server chiude."
  },
  {
    titolo: "Le lettere accentate",
    comando: "nc localhost 8080",
    righe: ["POST / HTTP/1.1", "Host: localhost", "Content-Type: application/x-www-form-urlencoded", "Content-Length: 12", "", "nome=Niccolò"],
    domanda: "nome=Niccolò sono 12 caratteri. Funziona con Content-Length: 12?",
    risposta: "No. Content-Length conta i <strong>byte</strong>, non i caratteri: in UTF-8 la <code>ò</code> occupa 2 byte, " +
      "quindi il corpo è di 13 byte. Avanza mezzo carattere e il server chiude senza rispondere. Con 13 funziona."
  },
  {
    titolo: "Il formato sbagliato",
    comando: "nc localhost 8080",
    righe: ["POST / HTTP/1.1", "Host: localhost", "Content-Type: text/plain", "Content-Length: 10", "", "nome=Luigi"],
    domanda: "Il corpo è lo stesso di prima. Cosa cambia?",
    risposta: "Il server risponde <code>Ciao sconosciuto!</code> e <code>Metodo: POST</code>. PHP riempie <code>$_POST</code> " +
      "solo se il corpo è nel formato dei moduli, <code>application/x-www-form-urlencoded</code>: con <code>text/plain</code> " +
      "il corpo arriva, ma <code>$_POST</code> resta vuoto."
  },
  {
    titolo: "POST senza Content-Length",
    comando: "nc localhost 8080",
    righe: ["POST / HTTP/1.1", "Host: localhost", "Content-Type: application/x-www-form-urlencoded", ""],
    domanda: "Stai per scrivere il corpo, ma dopo la riga vuota… cosa succede?",
    risposta: "Il server risponde subito <code>Ciao sconosciuto!</code> e chiude. Senza Content-Length pensa che il corpo " +
      "sia lungo zero byte: la richiesta per lui è già finita."
  },
  {
    titolo: "Il nome in tutti e due i posti",
    comando: "nc localhost 8080",
    righe: ["POST /?nome=Mario HTTP/1.1", "Host: localhost", "Content-Type: application/x-www-form-urlencoded", "Content-Length: 10", "", "nome=Luigi"],
    domanda: "Mario nella query string, Luigi nel corpo. Chi viene salutato?",
    risposta: "<code>Ciao Mario!</code> con <code>Metodo: POST</code>. Anche una POST può avere una query string: " +
      "<code>$_GET</code> e <code>$_POST</code> sono pieni tutti e due, e la pagina guarda prima <code>$_GET['nome']</code> " +
      "(viene prima nella catena di <code>??</code>)."
  },
  {
    titolo: "Una pagina HTML",
    comando: "nc localhost 8080",
    righe: ["GET /ciao.html HTTP/1.1", "Host: localhost", ""],
    domanda: "Rispetto alla risposta di index.php, quali header ci sono in più e quali in meno?",
    risposta: "C'è <code>Content-Length: 211</code>: il file è già pronto, il server ne conosce la lunghezza. " +
      "Manca <code>X-Powered-By</code>: è un file statico, PHP non l'ha toccato. " +
      "<code>Content-Type</code> è <code>text/html</code> e il corpo è il file, identico a com'è nella cartella."
  },
  {
    titolo: "Lo script conto.php",
    comando: "nc localhost 8080",
    righe: ["GET /conto.php HTTP/1.1", "Host: localhost", ""],
    domanda: "Nella risposta compaiono $a, $b o echo?",
    risposta: "No: il corpo è solo <code>&lt;p&gt;6 per 7 fa 42&lt;/p&gt;</code>. Il server ha eseguito lo script " +
      "e ha spedito il risultato; il codice PHP resta sul server. C'è <code>X-Powered-By</code>, perché la pagina l'ha prodotta PHP."
  },
  {
    titolo: "Un file che non c'è",
    comando: "nc localhost 8080",
    righe: ["GET /pippo.html HTTP/1.1", "Host: localhost", ""],
    domanda: "Cosa risponde il server? Di che tipo è il corpo?",
    risposta: "<code>404 Not Found</code>: errore del client, la risorsa non esiste. Il corpo è una pagina HTML " +
      "(<code>Content-Type: text/html</code>) che spiega l'errore."
  },
  {
    titolo: "La porta sbagliata",
    comando: "nc localhost 80",
    righe: [],
    domanda: "Il server è acceso con php -S localhost:8080. Cosa succede?",
    risposta: "La connessione non si apre: sulla porta 80 non ascolta nessuno. <code>nc</code> torna subito al prompt " +
      "senza dire niente (<code>curl.exe</code> invece scrive <code>Couldn't connect to server</code>)."
  },
  {
    titolo: "curl senza .exe",
    sistema: "windows",
    comando: "curl telnet://localhost:8080",
    righe: [],
    domanda: "Siamo in PowerShell su Windows. Perché non funziona?",
    risposta: "In PowerShell <code>curl</code> da solo non è il programma curl: è un altro nome di " +
      "<code>Invoke-WebRequest</code>, che non conosce <code>telnet://</code>. Bisogna scrivere <code>curl.exe</code>."
  }
];
