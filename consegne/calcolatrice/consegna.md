# Consegna — La calcolatrice

Crea due file nella cartella `htdocs/tpsit/calcolatrice/`:

- `calcolatrice.html`: il modulo (lo trovi già pronto, con il suo CSS);
- `calcola.php`: la pagina che riceve i dati in **POST** e mostra il risultato.

## Che cosa fa il modulo

- due campi di testo, `a` e `b`;
- un'**operazione** da scegliere (una sola: pulsanti radio `operazione`):
  somma, differenza, prodotto, quoziente;
- alcune **opzioni** da spuntare (anche più di una, o nessuna: caselle `opzioni[]`):
  - *valore assoluto*: il risultato diventa positivo;
  - *quadrato*: il risultato viene moltiplicato per se stesso;
  - *arrotonda*: il risultato viene mostrato con 2 decimali.

Le opzioni si applicano nell'ordine in cui sono scritte.

## Che cosa deve fare `calcola.php`

1. Leggere `a`, `b`, `operazione` e `opzioni` da `$_POST`.
2. Controllare i dati e, per ogni problema, mostrare un messaggio di errore:
   - manca `a` o manca `b`;
   - `a` o `b` non sono numeri;
   - nessuna operazione scelta;
   - quoziente con `b` uguale a 0.
3. Se non ci sono errori, calcolare il risultato, applicare le opzioni spuntate
   e mostrare il calcolo, per esempio: `7 : 2 = 3.5`.
4. In fondo, un link per tornare al modulo.

## Regole

- Ricorda che una casella **non spuntata non viene spedita**: controlla con `isset`
  prima di usare `$_POST["opzioni"]` (e anche `$_POST["operazione"]`).
- Dal modulo arrivano **stringhe**: trasforma i numeri con `(float)` dopo averli controllati.
- Tutto ciò che viene dall'utente e finisce nella pagina passa da `htmlspecialchars`.
- Gli errori si devono riconoscere anche senza colori (usa il simbolo ⚠ e la classe `errore`).

## Per verificare

Prova almeno questi casi: 7 e 2 con quoziente; -3 e 2 con somma, valore assoluto e quadrato;
un campo vuoto; "tre" al posto di un numero; nessuna operazione; 5 e 0 con quoziente.
Con <kbd>F12</kbd> → Rete → Payload guarda le coppie chiave → valore inviate
con nessuna, una e tre caselle spuntate.
