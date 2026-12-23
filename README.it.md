[English](README.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Français](README.fr.md) · [Español](README.es.md) · **Italiano**

# Body Scale Card

Una scheda per la plancia di Home Assistant (e una strategia per la plancia) per bilance pesapersone intelligenti usate da più persone: la bilancia come apparecchio con display e tasti di modalità, una scheda per persona con grafici di peso, composizione corporea e storico, la crescita dei bambini con percentili di IMC e altezza (OMS e Kromeyer-Hauschild) e una tabella delle voci con assegnazione, spostamento ed eliminazione.

**Stato:** versione `0.1.2` ([modifiche](CHANGELOG.md)). È stata usata con una sola integrazione di bilancia (`renpho_fitness_scale_ble`, build di famiglia) e non è ancora stata provata su altre installazioni. Commenti e issue sono benvenuti.

## Screenshot

Tutti gli screenshot usano persone inventate e valori generati.

![La bilancia come apparecchio con le persone, accanto al peso, al grafico della composizione e ai riquadri dei valori](images/01-scale-and-people.png)
![Grafico della composizione e riquadri dei valori](images/02-chart-and-value-tiles.png)
![Tabella delle misurazioni: spostare una pesata a un’altra persona, eliminarla, segnarla come fatta vestiti](images/03-measurement-table.png)
![Un bambino: storico dell’altezza con il percentile di ogni voce](images/04-child-height-and-percentiles.png)

## Requisiti

La scheda ha bisogno di un’integrazione di bilancia che offra le due interfacce S (bilancia) e H (storico), vedi la specifica più sotto. Oggi ce n’è una sola: un fork di famiglia multiutente di [renpho_fitness_scale_ble](https://github.com/ronnnnnnnnnnnnn/renpho_fitness_scale_ble) (fork non ancora pubblicato). Una proposta per portare le interfacce nell’integrazione originale è aperta come [issue #17](https://github.com/ronnnnnnnnnnnnn/renpho-escs20m/issues/17) (nel repository della libreria usata dall’integrazione). Finché non viene accettata, la scheda funziona solo con quel fork. **Non funziona con l’integrazione originale non modificata.**

## Non conosce nessuna bilancia

La scheda comunica con un’integrazione di bilancia solo attraverso **due piccole interfacce con record piatti**: **S** (bilancia: persone, altezze, misurazioni in sospeso, chi si pesa dopo) e **H** (storico: voci e linee nel tempo). Ciò che una sorgente non offre (le sue `capabilities`), la scheda lo tralascia. Specifica (in tedesco): [`docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md`](docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md); definizione formale, verificatori e test double in memoria: `interface/`. Oggi una sola integrazione fornisce entrambe tramite servizi di Home Assistant e gli attributi della sua entità elenco; in seguito un programma di database o un adattatore HTTP potrà fornire H senza cambiare la scheda.

## Installazione

HACS: aggiungi questo repository come repository personalizzato di tipo *Dashboard*, poi usa `type: custom:body-scale-card`. Opzioni ed editor visuale: [`docs/CARD.it.md`](docs/CARD.it.md). Strategia per la plancia: `type: custom:body-scale-card-dashboard`.

Se anche l’integrazione include la stessa scheda (la build di famiglia per ora lo fa), entrambe registrano lo stesso nome di elemento, cosa che un browser consente una sola volta. Non si rompe nulla, ma ne viene usata solo una copia, e la console del browser dice quale: dalla versione 0.1.2 una copia più recente subentra a una più vecchia se viene caricata prima che venga disegnata la prima scheda; una copia 0.1.1 o precedente caricata per prima (di solito quella dell’integrazione) resta in uso, quindi lì un aggiornamento tramite HACS non ha effetto finché l’integrazione non porta una scheda più recente. La via pulita è una sola copia: con la build di famiglia non ti serve la scheda di HACS.

## Struttura

| Percorso | Cosa |
|---|---|
| `src/*.js` | **il sorgente della scheda**, diviso in moduli per argomento ([tabella dei moduli](src/README.md)) |
| `dist/body-scale-card.js` | la scheda così come viene distribuita: **un solo file costruito da `src/`** (`python tools/build_card.py`), da non modificare a mano |
| `dist/body-scale-card.i18n.*.json`, `dist/body-scale-card.growth.*.json` | copie costruite delle lingue e delle tabelle di crescita, **piatte accanto alla scheda** perché HACS installa solo i file direttamente in `dist/` (niente sottocartelle); la scheda li scarica quando servono |
| `translations/*.json` | la sorgente dei testi, un file per lingua; tedesco e inglese sono incorporati nella scheda; [come aggiungere una lingua](translations/README.md) |
| `growth/*.json` | tabelle OMS e Kromeyer-Hauschild, ciascuna con fonte e licenza in testa; [`growth/LICENSES.md`](growth/LICENSES.md) |
| `growth/*.py` | calcoli di riferimento in Python usati dai test (leggono il JSON) |
| `interface/` | le due interfacce S (bilancia) e H (storico): record, chiamate, verificatori, provider in memoria, esempi ([specifica, in tedesco](docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md)) |
| `tools/build_card.py` | unisce `src/` in `dist/body-scale-card.js` (incorpora anche tedesco/inglese e l’elenco delle lingue) |
| `tools/check_translations.py` | controlla una traduzione rispetto all’inglese |
| `tests/` | `pytest` (serve `node` per il confronto dei calcoli) |

Modificare una tabella: modifica il JSON in `growth/`, esegui `python tools/build_card.py` (lo copia in `dist/body-scale-card.growth.*.json`), poi `pytest`. La scheda carica le tabelle da questi file accanto a sé solo dopo che l’utente ha spuntato l’opzione nell’editor (o premuto «Attiva» nel grafico di un bambino); senza di esse funziona senza percentili.
Modificare la scheda: modifica il modulo in `src/`, esegui `python tools/build_card.py`, poi `pytest`.

## Licenza

Codice della scheda GPL-3.0-or-later ([LICENSE](LICENSE)). Le tabelle di crescita sono dati separati con condizioni proprie, tra cui **CC BY-NC-SA** per la tabella OMS; vedi [growth/LICENSES.md](growth/LICENSES.md). Questa è una nota, non una consulenza legale.
