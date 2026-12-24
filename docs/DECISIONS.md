# Alcance (24 dic 2026)

Solo **Liga MX de primera división, varonil y femenil**. NFL se quitó del producto (queda en el historial de git si se retoma).

## Liga MX Femenil: pospuesta a mediados de 2027

Decisión del 24 dic 2026: el lanzamiento es solo con la varonil. La femenil se retoma a mitad de 2027. Mientras tanto, la liga y sus clubes quedan en el código sin generar picks.

- **Momios**: The Odds API **no tiene** Liga MX Femenil (su lista de ligas solo trae `soccer_mexico_ligamx` para México). Sin momios no hay edge, así que la femenil no genera picks todavía.
- **Histórico**: football-data.co.uk solo trae la varonil; no hay CSV gratuito de la femenil. El modelo necesita ≈ 120 partidos terminados (2 torneos) antes de dar probabilidades.
- **Ya está listo en el código**: liga, catálogo de los 18 clubes, URLs sin choque con la varonil y modelo separado. Falta conectar un proveedor: una llave en `ODDS_SPORT_KEY` y su adaptador en `src/lib/providers/`.
- **Opciones a evaluar** (cobertura y precio por confirmar con cada proveedor): API-Football (fixtures, resultados y algunos momios), SportsGameOdds / OddsJam (más casas), o un feed de casas mexicanas. Lo ideal es un solo proveedor que dé resultados históricos y momios.

# Decisiones de la semana 1

El código ya está preparado para la opción recomendada en cada caso; cambiarla después es acotado (un módulo).

## 1. Proveedor de momios → **The Odds API** (recomendado)

- **Por qué**: API estable, barata para empezar, cubre `soccer_mexico_ligamx` con ML y totales; BTTS por evento. Implementado en `src/lib/providers/oddsApi.ts`.
- **Plan**: el de 20K créditos/mes alcanza para fase 1 con las cadencias actuales (cada 3 h, 25 min cerca del partido). Revisa el consumo la primera semana en `pipeline_runs`.
- **Riesgos a verificar el día 1**: (a) cobertura real de BTTS en Liga MX — si no viene, ese mercado simplemente no genera picks; (b) no incluye casas mexicanas (Caliente, Codere, Strendus): el "mejor momio" es de casas internacionales. Dilo claro en la metodología (ya está) o añade después un scraper/feeds de casas MX.
- **Alternativas**: OddsJam / SportsGameOdds (más casas y props, más caro — útil para fase 2 de props).

## 2. Pasarela → **Stripe** (recomendado)

- Cobra en MXN, tarjetas mexicanas, OXXO no aplica a suscripciones pero sí tarjetas de débito; suscripciones, prueba de 7 días, portal de cancelación, reintentos automáticos y correos de dunning **sin código propio**. Todo implementado.
- **Mercado Pago**: considerar en fase 2 si la conversión con tarjeta es baja; su API de suscripciones (preapproval) es menos robusta para pruebas gratuitas y cambios de tarjeta.
- Requisitos: cuenta Stripe México verificada (RFC, cuenta CLABE). Revisa que el giro "contenido informativo deportivo / suscripción" esté bien descrito: no procesamos apuestas.

## 3. Precio → **$249 MXN/mes** (configurable)

- Dentro del rango $199–299 del plan. Suficientemente bajo para impulso desde un anuncio, suficientemente alto para no parecer "tipster de $50". Con 7 días gratis y tarjeta requerida, la conversión de prueba→pago suele ser 40–60 %.
- Cambiarlo: nuevo precio en Stripe + `STRIPE_PRICE_ID` + `NEXT_PUBLIC_PRICE_MXN`. Para pruebas A/B usa códigos promocionales en lugar de precios distintos.

## 4. Canal de alertas → **Telegram** principal, WhatsApp respaldo

- Telegram: gratis, sin aprobación, botones, canal público gratuito como embudo. Listo (`/cuenta` → "Conectar Telegram").
- WhatsApp Cloud API: requiere negocio verificado en Meta y **plantilla aprobada** (`alerta_senal`), cada mensaje cuesta (~$0.02–0.05 USD). Implementado, se activa llenando `WHATSAPP_*`. Meta suele rechazar plantillas que mencionen apuestas: redacta la plantilla como "alerta de análisis deportivo".

---

# Validación honesta del modelo (8 dic 2026)

Corrí el motor base contra datos reales, prediciendo cada jornada solo con partidos anteriores (walk-forward) y "apostando" al **momio promedio de cierre**, que es el precio más difícil de vencer.

| Prueba | Resultado |
|---|---|
| Liga MX Apertura 2026, 1X2, log loss | Modelo 1.105 vs mercado de cierre 1.052 → **el mercado es mejor** |
| Liga MX ML, picks con edge (blend 0.5) | 82 picks · −20.6 u · ROI −25 % |

**Conclusión**: el motor base es una buena tubería, no una ventaja comprobada. En Liga MX el cierre lo supera. Por eso:

1. Arrancamos en **modo sombra**: el sistema registra picks y CLV reales desde hoy sin publicarlos.
2. `market_blend = 0.5`: la mitad de la probabilidad viene del consenso de mercado, lo que encoge edges falsos.
3. **Overrides**: si tu modelo propio (p. ej. BTTS) ya está validado, súbelo en `/admin` y manda sobre el interno.
4. Historial público = **solo picks en vivo** por defecto. El backtest se ve en `/admin` y solo se publica si tú lo decides (y queda etiquetado).
5. Criterio para publicar un mercado: **CLV promedio > 0** en al menos ~150 picks en sombra. Si no, se sube el blend o se apaga ese mercado.

Over 2.5 y BTTS no tienen backtest: no hay momios históricos gratuitos (el histórico de The Odds API es de pago). Su validación será el CLV en sombra de las próximas 4 semanas.

Reproducir: `npm run backfill`.
