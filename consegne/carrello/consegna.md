# Consegna — Il mini-carrello

Crea due file nella cartella `htdocs/tpsit/carrello/`:

- `carrello.html`: il modulo (lo trovi già pronto, con il suo CSS: non modificarlo);
- `carrello.php`: la pagina che riceve i dati in **POST** e mostra il riepilogo dell'ordine.

## Che cosa contiene il modulo

| Campo | Chiave | Che cosa arriva |
|-------|--------|-----------------|
| quantità del quaderno | `quaderno` | un numero (0 se non lo compri) |
| quantità della penna | `penna` | un numero |
| quantità dello zaino | `zaino` | un numero |
| extra (caselle) | `extra[]` | `regalo` e/o `express`, solo quelli spuntati |
| codice sconto | `codice` | il testo scritto dall'utente (anche vuoto) |

## I prezzi

I prezzi **non** arrivano dal modulo: scrivili tu in `carrello.php`, in un array chiave → valore.

| Prodotto / extra | Prezzo |
|------------------|--------|
| quaderno | 2,50 € |
| penna | 1,20 € |
| zaino | 35,00 € |
| confezione regalo | 3,00 € |
| spedizione express | 7,00 € |

## Che cosa deve fare `carrello.php`

1. Per ogni prodotto con quantità maggiore di 0, mostrare una riga con nome, quantità e importo
   (quantità × prezzo). Esempio: `Quaderno × 3 = 7,50 €`.
2. Calcolare il **subtotale** dei prodotti.
3. Se il codice sconto è **`KTM50`**, applicare il **50% di sconto sul subtotale** dei prodotti.
   Se il codice è scritto ma è diverso, mostrare il messaggio `⚠ Codice sconto non valido`
   (e nessuno sconto). Se il campo è vuoto, nessun messaggio.
4. Aggiungere il prezzo degli **extra** spuntati (lo sconto non vale sugli extra).
5. Mostrare il **totale**, con due decimali.
6. Se tutte le quantità sono 0, mostrare solo `⚠ Il carrello è vuoto` (niente totale).
7. In fondo, un link per tornare al modulo.

## Regole

- Una casella **non spuntata non viene spedita**: controlla con `isset` prima di usare `$_POST["extra"]`.
- Dal modulo arrivano **stringhe**: trasforma le quantità con `(int)`.
- Il codice scritto dall'utente, se lo mostri nella pagina, passa da `htmlspecialchars`.
- Facoltativo: per i due decimali con la virgola usa `number_format($importo, 2, ",", ".")`.

## Per verificare

Prova almeno questi casi:

- 3 quaderni e 1 zaino, nessun extra, nessun codice;
- gli stessi prodotti con il codice `KTM50`;
- gli stessi prodotti con il codice `ktm50` (minuscolo): è valido o no? Decidi e scrivilo in un commento;
- 2 penne, entrambi gli extra, codice `SCONTO10`;
- tutte le quantità a 0.

Con <kbd>F12</kbd> → Rete → Payload guarda le coppie chiave → valore inviate con nessuna, una e due caselle spuntate.
