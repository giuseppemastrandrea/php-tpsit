<?php
// calcola.php — riceve il modulo di calcolatrice.html (POST)

$errori = [];

// lettura dei dati: i campi di testo arrivano sempre (anche vuoti),
// radio e checkbox solo se scelti
$a = $_POST["a"];
$b = $_POST["b"];

// controlli sui numeri
if ($a === "" || $b === "") {
    $errori[] = "Scrivi tutti e due i numeri.";
} elseif (!is_numeric($a) || !is_numeric($b)) {
    $errori[] = "In a e in b servono dei numeri.";
}

// controllo sull'operazione (radio: nessuna scelta → la chiave non c'è)
if (!isset($_POST["operazione"])) {
    $errori[] = "Scegli un'operazione.";
} elseif ($_POST["operazione"] === "quoziente" && is_numeric($b) && (float) $b === 0.0) {
    $errori[] = "Non si può dividere per zero.";
}

// calcolo, solo se non ci sono errori
if (count($errori) === 0) {
    $a = (float) $a;
    $b = (float) $b;
    $operazione = $_POST["operazione"];

    if ($operazione === "somma") {
        $risultato = $a + $b;
        $simbolo = "+";
    } elseif ($operazione === "differenza") {
        $risultato = $a - $b;
        $simbolo = "-";
    } elseif ($operazione === "prodotto") {
        $risultato = $a * $b;
        $simbolo = "×";
    } elseif ($operazione === "quoziente") {
        $risultato = $a / $b;
        $simbolo = ":";
    } else {
        // valore non previsto (richiesta modificata a mano)
        $errori[] = "Operazione sconosciuta.";
    }
}

// opzioni (checkbox: zero, una o più), applicate al risultato dell'operazione
$finale = "";
$applicate = "";
if (count($errori) === 0 && isset($_POST["opzioni"])) {
    $finale = $risultato;
    foreach ($_POST["opzioni"] as $opzione) {
        if ($opzione === "assoluto") {
            $finale = abs($finale);
            $applicate .= " → valore assoluto";
        } elseif ($opzione === "quadrato") {
            $finale = $finale * $finale;
            $applicate .= " → quadrato";
        } elseif ($opzione === "arrotonda") {
            $finale = number_format($finale, 2, ".", "");
            $applicate .= " → arrotondato";
        }
    }
}
?>
<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <title>Risultato</title>
  <style>
    body { font-family: sans-serif; max-width: 30rem; margin: 2rem auto; padding: 0 1rem; }
    .errore { color: #b00020; border-left: 4px solid #b00020; padding-left: 0.5rem; }
    .risultato { font-size: 1.4rem; font-weight: bold; }
  </style>
</head>
<body>
  <h1>Calcolatrice</h1>
<?php
if (count($errori) > 0) {
    foreach ($errori as $errore) {
        echo "<p class=\"errore\">⚠ " . htmlspecialchars($errore) . "</p>\n";
    }
} else {
    echo "<p class=\"risultato\">$a $simbolo $b = $risultato</p>\n";
    if ($applicate !== "") {
        echo "<p>Opzioni:" . htmlspecialchars($applicate) . "</p>\n";
        echo "<p class=\"risultato\">Risultato finale: $finale</p>\n";
    }
}
?>
  <p><a href="calcolatrice.html">← Torna al modulo</a></p>
</body>
</html>
