# Runbook — 30 minutos al día

## 08:00 — Mensaje de salud (Telegram, 2 min)
Llega solo. Si dice ✅, sigue. Si algún paso falló en 24 h, mira `/admin → Últimas ejecuciones` y reintenta en *Ejecutar paso del pipeline* (o `npm run pipeline:job -- <paso> --force`).

## 10:00–10:30 — Revisión del día (`/admin`, 15 min)
1. **Anomalías**: picks con edge extremo, momio fuera de rango o precio atípico. Si es un error de datos (línea mal cargada, lesión no reflejada) → *anular*. Si está bien, déjalo: solo queda fuera de destacados.
2. **Contenido IA**: lee análisis y posts. *Aprobar* publica en el sitio (y en el canal de Telegram si aplica); *Rechazar* lo descarta. Las marcas rojas son frases prohibidas detectadas — rechaza o edita. *Aprobar todo lo que pasó los filtros* despacha el resto en un clic. Cuando confíes en el tono, activa *Auto-aprobar* en Ajustes.
3. **Destacados**: confirma que no haya más de 8 y que tengan sentido.

## Noche (10 min)
- KPIs en `/admin`: activos, en prueba, MRR estimado, registros de 7 días por fuente (UTM), ROI y CLV del historial. Churn y cobros: dashboard de Stripe.
- Responde dudas que lleguen por correo/Telegram.

## Semanal
- CLV promedio de publicados. **Si es negativo 3 semanas seguidas, sube `market_blend`** (más peso al mercado) o desactiva el mercado afectado: el CLV es el mejor indicador adelantado de si el modelo tiene ventaja real.
- Cuota de The Odds API (aparece en `pipeline_runs` del paso `ingest`).
- Stripe: pagos fallidos y disputas.

## Si algo falla

| Síntoma | Causa probable | Acción |
|---|---|---|
| `ingest` falla con 401/429 | API key o cuota agotada | Revisa plan en the-odds-api.com; sube de plan o reduce `ODDS_API_REGIONS` |
| “Equipos sin alias” en el log | El proveedor usa un nombre nuevo | Agrega el alias en `src/lib/catalog.ts` y despliega |
| No hay picks del día | Sin momios frescos o modo sombra | Corre `ingest --force`; revisa `publish_mode` |
| Usuario pagó y no tiene acceso | Webhook de Stripe | Stripe → Webhooks → reenvía el evento; revisa `STRIPE_WEBHOOK_SECRET` |
| `settle` deja partidos pendientes > 1 día | Odds API solo da 3 días de marcadores | El respaldo CSV los cierra; si no, corrige el marcador en Supabase y corre `settle` |
| Contenido no se genera | Falta `ANTHROPIC_API_KEY` o rechazo del modelo | Revisa log de `content`; el sitio funciona sin contenido |

## Cambiar a publicación (día de lanzamiento)
`/admin → Ajustes → En vivo (visible + alertas)`. Opcional: *Publicar historial en sombra* vuelve visibles los picks que el sistema registró en sombra, para que el historial arranque con semanas de datos reales.
