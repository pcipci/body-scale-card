[English](README.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Français](README.fr.md) · **Español** · [Italiano](README.it.md)

# Body Scale Card

Una tarjeta de panel de Home Assistant (y estrategia de panel) para básculas corporales inteligentes que usan varias personas: la báscula como un aparato con su pantalla y teclas de modo, una pestaña por persona con gráficos de peso, composición corporal e historial, el crecimiento de los niños con percentiles de IMC y estatura (OMS y Kromeyer-Hauschild) y una tabla de entradas con asignar, mover y borrar.

**Estado:** versión `0.1.2` ([cambios](CHANGELOG.md)). Se ha usado con una sola integración de báscula (`renpho_fitness_scale_ble`, compilación familiar) y aún no se ha probado en otras instalaciones. Se agradecen comentarios e issues.

## Capturas de pantalla

Todas las capturas usan personas inventadas y valores generados.

![La báscula como un aparato con personas, junto al peso, el gráfico de composición y las tarjetas de valores](images/01-scale-and-people.png)
![Gráfico de composición y tarjetas de valores](images/02-chart-and-value-tiles.png)
![Tabla de mediciones: mover un pesaje a otra persona, borrarlo o marcarlo como pesado con ropa](images/03-measurement-table.png)
![Un niño: historial de estatura con el percentil de cada entrada](images/04-child-height-and-percentiles.png)

## Requisitos

La tarjeta necesita una integración de báscula que ofrezca las dos interfaces S (báscula) y H (historial), véase la especificación más abajo. Hoy solo existe una: un fork familiar multiusuario de [renpho_fitness_scale_ble](https://github.com/ronnnnnnnnnnnnn/renpho_fitness_scale_ble) (fork aún sin publicar). Una propuesta para incorporar las interfaces a la integración original está abierta como [issue #17](https://github.com/ronnnnnnnnnnnnn/renpho-escs20m/issues/17) (en el repositorio de la biblioteca que usa la integración). Hasta que se acepte, la tarjeta solo funciona con ese fork. **No funciona con la integración original sin modificar.**

## No conoce ninguna báscula

La tarjeta solo habla con una integración de báscula a través de **dos pequeñas interfaces con registros planos**: **S** (báscula: personas, estaturas, mediciones pendientes, quién se pesa después) y **H** (historial: entradas y líneas en el tiempo). Lo que una fuente no ofrece (sus `capabilities`), la tarjeta lo omite. Especificación (en alemán): [`docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md`](docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md); definición formal, verificadores y dobles de prueba en memoria: `interface/`. Hoy una sola integración sirve ambas mediante servicios de Home Assistant y los atributos de su entidad de directorio; más adelante un programa de base de datos o un adaptador HTTP podrá servir H sin cambiar la tarjeta.

## Instalación

HACS: añade este repositorio como repositorio personalizado de tipo *Dashboard* y usa `type: custom:body-scale-card`. Opciones y editor visual: [`docs/CARD.es.md`](docs/CARD.es.md). Estrategia de panel: `type: custom:body-scale-card-dashboard`.

Si la integración también trae la misma tarjeta (la compilación familiar lo hace por ahora), ambas registran el mismo nombre de elemento, algo que un navegador solo permite una vez. No se rompe nada, pero solo se usa una copia, y la consola del navegador indica cuál: a partir de la versión 0.1.2, una copia más nueva sustituye a una más antigua si se carga antes de que se dibuje la primera tarjeta; una copia 0.1.1 o anterior cargada primero (normalmente la de la integración) sigue en uso, así que ahí una actualización por HACS no tiene efecto hasta que la integración traiga una tarjeta más nueva. Lo limpio es una sola copia: con la compilación familiar no necesitas la tarjeta de HACS.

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

Código de la tarjeta GPL-3.0-or-later ([LICENSE](LICENSE)). Las tablas de crecimiento son datos aparte con sus propias condiciones, entre ellas **CC BY-NC-SA** para la tabla de la OMS; véase [growth/LICENSES.md](growth/LICENSES.md). Esto es una nota, no asesoramiento legal.
