[English](README.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · **Français** · [Español](README.es.md) · [Italiano](README.it.md)

# Body Scale Card

Une carte de tableau de bord Home Assistant (et une stratégie de tableau de bord) pour les pèse-personnes connectés utilisés par plusieurs personnes : la balance comme un appareil avec son écran et ses touches de mode, un onglet par personne avec les graphiques de poids, de composition corporelle et d’historique, la croissance des enfants avec les percentiles d’IMC et de taille (OMS et Kromeyer-Hauschild), et un tableau des entrées avec attribution, déplacement et suppression.

**État :** version `0.1.2` ([modifications](CHANGELOG.md)). Elle a été utilisée avec une seule intégration de balance (`renpho_fitness_scale_ble`, build familial) et n’est pas encore testée sur d’autres installations. Les retours et les issues sont les bienvenus.

## Captures d’écran

Toutes les captures utilisent des personnes inventées et des valeurs générées.

![La balance comme un appareil avec les personnes, à côté du poids, du graphique de composition et des tuiles de valeurs](images/01-scale-and-people.png)
![Graphique de composition et tuiles de valeurs](images/02-chart-and-value-tiles.png)
![Tableau des mesures : déplacer une pesée vers une autre personne, la supprimer, la marquer comme faite habillé](images/03-measurement-table.png)
![Un enfant : historique de taille avec le percentile de chaque entrée](images/04-child-height-and-percentiles.png)

## Prérequis

La carte a besoin d’une intégration de balance qui propose les deux interfaces S (balance) et H (historique), voir la spécification ci-dessous. Aujourd’hui il n’y en a qu’une : un fork familial multi-utilisateur de [renpho_fitness_scale_ble](https://github.com/ronnnnnnnnnnnnn/renpho_fitness_scale_ble) (fork pas encore publié). Une proposition visant à intégrer ces interfaces dans l’intégration d’origine est ouverte sous forme d’[issue #17](https://github.com/ronnnnnnnnnnnnn/renpho-escs20m/issues/17) (dans le dépôt de la bibliothèque utilisée par l’intégration). Tant qu’elle n’est pas acceptée, la carte ne fonctionne qu’avec ce fork. **Elle ne fonctionne pas avec l’intégration d’origine non modifiée.**

## Elle ne connaît aucune balance

La carte ne communique avec une intégration de balance qu’à travers **deux petites interfaces à enregistrements plats** : **S** (balance : personnes, tailles, mesures en attente, qui se pèse ensuite) et **H** (historique : entrées et courbes dans le temps). Ce qu’une source n’offre pas (ses `capabilities`), la carte le laisse de côté. Spécification (en allemand) : [`docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md`](docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md) ; définition formelle, vérificateurs et doublures de test en mémoire : `interface/`. Aujourd’hui une seule intégration sert les deux par des services Home Assistant et les attributs de son entité annuaire ; un programme de base de données ou un adaptateur HTTP pourra fournir H plus tard sans changer la carte.

## Installation

HACS : ajoutez ce dépôt comme dépôt personnalisé de type *Dashboard*, puis utilisez `type: custom:body-scale-card`. Options et éditeur visuel : [`docs/CARD.fr.md`](docs/CARD.fr.md). Stratégie de tableau de bord : `type: custom:body-scale-card-dashboard`.

Si l’intégration fournit elle aussi la même carte (le build familial le fait pour l’instant), les deux enregistrent le même nom d’élément, ce qu’un navigateur n’autorise qu’une fois. Rien ne casse, mais une seule copie est utilisée, et la console du navigateur indique laquelle : à partir de la version 0.1.2, une copie plus récente remplace une plus ancienne si elle est chargée avant que la première carte soit dessinée ; une copie 0.1.1 ou antérieure chargée en premier (en général celle de l’intégration) reste utilisée, une mise à jour via HACS y est donc sans effet jusqu’à ce que l’intégration apporte une carte plus récente. La solution propre est une seule copie : avec le build familial, vous n’avez pas besoin de la carte HACS.

## Organisation

| Chemin | Contenu |
|---|---|
| `src/*.js` | **le code source de la carte**, découpé en modules par sujet ([tableau des modules](src/README.md)) |
| `dist/body-scale-card.js` | la carte telle qu’elle est livrée : **un seul fichier construit à partir de `src/`** (`python tools/build_card.py`), à ne pas modifier à la main |
| `dist/body-scale-card.i18n.*.json`, `dist/body-scale-card.growth.*.json` | copies construites des langues et des tables de croissance, **à plat à côté de la carte** parce que HACS n’installe que les fichiers situés directement dans `dist/` (pas de sous-dossiers) ; la carte les charge à la demande |
| `translations/*.json` | la source des textes, un fichier par langue ; l’allemand et l’anglais sont intégrés à la carte ; [comment ajouter une langue](translations/README.md) |
| `growth/*.json` | tables de l’OMS et de Kromeyer-Hauschild, chacune avec sa source et sa licence en tête ; [`growth/LICENSES.md`](growth/LICENSES.md) |
| `growth/*.py` | calculs de référence en Python utilisés par les tests (lisent le JSON) |
| `interface/` | les deux interfaces S (balance) et H (historique) : enregistrements, appels, vérificateurs, fournisseurs en mémoire, exemples ([spécification, en allemand](docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md)) |
| `tools/build_card.py` | assemble `src/` en `dist/body-scale-card.js` (intègre aussi l’allemand/anglais et la liste des langues) |
| `tools/check_translations.py` | vérifie une traduction par rapport à l’anglais |
| `tests/` | `pytest` (nécessite `node` pour la comparaison des calculs) |

Modifier une table : éditez le JSON dans `growth/`, lancez `python tools/build_card.py` (qui le copie vers `dist/body-scale-card.growth.*.json`), puis `pytest`. La carte ne charge les tables depuis ces fichiers placés à côté d’elle qu’après que l’utilisateur a coché l’option dans l’éditeur (ou appuyé sur « Activer » dans le graphique d’un enfant) ; sans elles, elle fonctionne sans percentiles.
Modifier la carte : éditez le module dans `src/`, lancez `python tools/build_card.py`, puis `pytest`.

## Licence

Code de la carte GPL-3.0-or-later ([LICENSE](LICENSE)). Les tables de croissance sont des données distinctes soumises à leurs propres conditions, dont **CC BY-NC-SA** pour la table de l’OMS ; voir [growth/LICENSES.md](growth/LICENSES.md). Ceci est une remarque, pas un conseil juridique.
