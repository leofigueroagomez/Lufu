# Adquisición sin esfuerzo humano

El objetivo: que alguien vea un anuncio, se registre, pruebe 7 días y pague sin que nadie le conteste un mensaje.

## Embudo
Anuncio / influencer → landing (`/`) o pick público (`/pronosticos/...`) → `/entrar` (enlace mágico, +18) → Stripe Checkout (7 días gratis) → `/hoy` + Telegram conectado → correo de fin de prueba → cobro automático.

## Medición (ya implementada)
- **UTM de primer toque**: cualquier link con `utm_source`, `utm_campaign`, `fbclid`, `ttclid`, `gclid`, `promo` o `ref` queda en una cookie de 90 días y se guarda en el perfil al registrarse. `/admin` muestra registros por fuente.
- **Pixels** (Meta, TikTok, GA4) solo con consentimiento de cookies. **Meta CAPI** envía la suscripción desde el servidor (no depende del navegador).
- Convención de UTM: `utm_source=meta|tiktok|ig_influencer|yt_influencer`, `utm_campaign=lanzamiento_ene27`, `utm_content=<creativo>`.

## Influencers con código
1. En Stripe → Products → Coupons crea el cupón (p. ej. 20 % 3 meses) y un *promotion code* legible (`CHUY20`).
2. El influencer comparte `https://tu-dominio/?promo=CHUY20&utm_source=ig_influencer&utm_campaign=chuy`.
3. El código se aplica solo en el checkout. Stripe reporta redenciones por código → pagas comisión con esos datos.

## Políticas de anuncios (importante)
- **Meta**: el contenido de "pronósticos/tips de apuestas" se considera *online gambling* aunque no recibas apuestas. Requiere **autorización previa** de Meta para México, segmentación 18+ y que el anuncio no prometa ganancias. Pide la autorización desde la semana 1 (tarda días o semanas). No intentes "disfrazar" el producto como solo estadística para evitarla: Meta revisa la landing y puede cerrar la cuenta publicitaria.
- **TikTok**: restringe fuertemente la promoción relacionada con apuestas; confirma con tu representante si tu caso es elegible. Mientras tanto: contenido orgánico e influencers que cumplan sus reglas (y las tuyas: +18, sin promesas).
- **Google**: requiere certificación de juegos de azar; empieza por SEO (páginas por partido ya indexables).
- Nunca: "apuesta segura", "dinero fácil", "garantizado", capturas de ganancias sin contexto. El filtro del contenido IA ya bloquea estas frases.

## Canal público de Telegram (embudo gratuito)
Cada día el sistema publica un aviso automático (cuántos picks hay y el edge más alto, sin revelar cuáles) con botón a la prueba gratis. Pon el link del canal en bio de redes y en el footer. Es la vía más barata de nutrir a quien todavía no paga.

## SEO
Cada partido con pick genera `/pronosticos/<local>-vs-<visita>-<fecha>` con datos estructurados `SportsEvent`, en el sitemap. ML visible, O2.5/BTTS bloqueados → incentivo a suscribirse.
