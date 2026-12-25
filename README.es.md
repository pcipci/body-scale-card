[English](README.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Français](README.fr.md) · **Español** · [Italiano](README.it.md)

# Body Scale Card

Una tarjeta de panel de Home Assistant (y estrategia de panel) para básculas corporales inteligentes que usan varias personas: la báscula como un aparato con su pantalla y teclas de modo, una pestaña por persona con gráficos de peso, composición corporal e historial, el crecimiento de los niños con percentiles de IMC y estatura (OMS y Kromeyer-Hauschild) y una tabla de entradas con asignar, mover y borrar.

**Estado:** versión `0.2.0` ([cambios](CHANGELOG.md)). Se ha usado con una sola integración de báscula (`renpho_fitness_scale_ble`, fork multiusuario) y aún no se ha probado en otras instalaciones. Se agradecen comentarios e issues.

## Capturas de pantalla

Todas las capturas usan personas inventadas y valores generados.

![La báscula como un aparato con personas, junto al peso, el gráfico de composición y las tarjetas de valores](images/01-scale-and-people.png)
![Gráfico de composición y tarjetas de valores](images/02-chart-and-value-tiles.png)
![Tabla de mediciones: mover un pesaje a otra persona, borrarlo o marcarlo como pesado con ropa](images/03-measurement-table.png)
![Un niño: historial de estatura con el percentil de cada entrada](images/04-child-height-and-percentiles.png)

**Mirar atrás:** las flechas bajo el gráfico, o un toque en la curva, muestran los valores, las valoraciones y la composición de una medición anterior. Tras configurar de nuevo la báscula, los últimos valores conocidos de las estadísticas a largo plazo de Home Assistant llenan las tarjetas hasta la próxima medición.

## Requisitos

La tarjeta necesita una integración de báscula que ofrezca las dos interfaces S (báscula) y H (historial), véase la especificación más abajo. Hoy es el fork multiusuario [pcipci/renpho_fitness_scale_ble](https://github.com/pcipci/renpho_fitness_scale_ble) de [renpho_fitness_scale_ble](https://github.com/ronnnnnnnnnnnnn/renpho_fitness_scale_ble), a partir de la versión 2026.12.0; también se instala por HACS, como repositorio personalizado de tipo *Integration*. Una propuesta para incorporar las interfaces a la integración original está abierta como [issue #17](https://github.com/ronnnnnnnnnnnnn/renpho-escs20m/issues/17) (en el repositorio de la biblioteca que usa la integración). **La tarjeta no funciona con la integración original sin modificar.**

## No conoce ninguna báscula

La tarjeta solo habla con una integración de báscula a través de **dos pequeñas interfaces con registros planos**: **S** (báscula: personas, estaturas, mediciones pendientes, quién se pesa después) y **H** (historial: entradas y líneas en el tiempo). Lo que una fuente no ofrece (sus `capabilities`), la tarjeta lo omite. Especificación vinculante (en inglés): [`INTERFACE.md`](https://github.com/pcipci/renpho_fitness_scale_ble/blob/main/docs/INTERFACE.md) en el repositorio del fork; contexto y motivos (en alemán): [`docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md`](docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md); definición formal, verificadores y dobles de prueba en memoria: `interface/`. Hoy una sola integración sirve ambas mediante servicios de Home Assistant y los atributos de su entidad de directorio; más adelante un programa de base de datos o un adaptador HTTP podrá servir H sin cambiar la tarjeta.

## Instalación

HACS: añade este repositorio como repositorio personalizado de tipo *Dashboard* y usa `type: custom:body-scale-card`. Opciones y editor visual: [`docs/CARD.es.md`](docs/CARD.es.md). Estrategia de panel: `type: custom:body-scale-card-dashboard`.

Basta con una copia de la tarjeta. Si se cargan dos, por ejemplo por HACS y por un recurso del panel añadido a mano, no se rompe nada, pero solo se usa una, y la consola del navegador indica cuál. Las primeras compilaciones del fork traían su propia copia; una actualización de la integración la elimina.

## Estructura

| Ruta | Qué es |
|---|---|
| `src/*.js` | **el código fuente de la tarjeta**, dividido en módulos por tema ([tabla de módulos](src/README.md)) |
| `dist/body-scale-card.js` | la tarjeta tal como se distribuye: **un solo archivo construido desde `src/`** (`python tools/build_card.py`), no lo edites a mano |
| `dist/body-scale-card.i18n.*.json`, `dist/body-scale-card.growth.*.json` | copias construidas de los idiomas y las tablas de crecimiento, **planas junto a la tarjeta** porque HACS solo instala los archivos que están directamente en `dist/` (sin subcarpetas); la tarjeta los descarga cuando hacen falta |
| `translations/*.json` | la fuente de los textos, un archivo por idioma; alemán e inglés van integrados en la tarjeta; [cómo añadir un idioma](translations/README.md) |
| `growth/*.json` | tablas de la OMS y de Kromeyer-Hauschild, cada una con su fuente y licencia en la cabecera; [`growth/LICENSES.md`](growth/LICENSES.md) |
| `growth/*.py` | cálculo de referencia en Python usado por las pruebas (lee el JSON) |
| `interface/` | las dos interfaces S (báscula) y H (historial): registros, llamadas, verificadores, proveedores en memoria, ejemplos ([especificación, en alemán](docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md)) |
| `tools/build_card.py` | une `src/` en `dist/body-scale-card.js` (también incrusta alemán/inglés y la lista de idiomas) |
| `tools/check_translations.py` | comprueba una traducción frente al inglés |
| `tests/` | `pytest` (necesita `node` para la comparación de cálculos) |

Cambiar una tabla: edita el JSON en `growth/`, ejecuta `python tools/build_card.py` (lo copia a `dist/body-scale-card.growth.*.json`) y luego `pytest`. La tarjeta solo carga las tablas desde estos archivos situados junto a ella después de que el usuario haya marcado la opción en el editor (o pulsado «Activar» en el gráfico de un niño); sin ellas funciona sin percentiles.
Cambiar la tarjeta: edita el módulo en `src/`, ejecuta `python tools/build_card.py` y luego `pytest`.

## Licencia

Código de la tarjeta GPL-3.0-or-later ([LICENSE](LICENSE)). Las tablas de crecimiento son datos aparte con sus propias condiciones, entre ellas **CC BY-NC-SA** para la tabla de la OMS; véase [growth/LICENSES.md](growth/LICENSES.md). Cualquier integración puede usar libremente las interfaces: `interface/` y la especificación de las interfaces están bajo la licencia MIT ([interface/LICENSE](interface/LICENSE)). Esto es una nota, no asesoramiento legal.
