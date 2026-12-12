# Función «recordar-mensualidades»

Manda notificaciones al iPhone y a la Mac con los clientes que todavía no te pagan la mensualidad del mes.

- **Cuándo:** los días del mes y la hora que elijas en Control › Lo que me deben › Más › «Recordatorios de mensualidades» (de entrada: 7, 14, 21, 28 y el último día, a las 9:00 a. m. de Guatemala). Solo sale si alguien debe, y una sola vez por día.
- **Qué cuenta:** la misma regla de «Lo que me deben». El cobro de cada mes está pagado si tiene pagos por su monto, sin importar el día en que llegó. Un cobro «Saldado» no se recuerda. Lo de meses anteriores sale como «meses atrasados».
- **Pagos por adelantado (Daniel / EMTECSA):** si pagó un mes antes de que empiece, ese mes ya sale pagado. Si dejó un anticipo y su saldo a favor alcanza para lo que falta, no se le recuerda; en la notificación sale como «Ya cubierto con su anticipo».
- **Cómo llega:** Web Push estándar (cifrado RFC 8291, firma VAPID), sin servicios de terceros. El código de envío está en `../_shared/webpush.ts` y la regla en `../_shared/mensualidades.ts`; la app usa los mismos archivos.

Proyecto de Supabase: `mrujxfkrvzfotvxgfadg`.

## 1. Crear las tablas (una sola vez)

En el SQL Editor corre `supabase/migrations/20261212000100_ctl_push.sql`. Se puede volver a correr sin dañar nada.

## 2. Crear las llaves y ponerlas como secretos (lo haces tú)

```bash
cd "/Users/antoniomonterrosojr./Documents/Claude/Monterroso Control"
node supabase/functions/recordar-mensualidades/crear-llaves.mjs
```

Salen dos valores. En https://supabase.com/dashboard/project/mrujxfkrvzfotvxgfadg/functions/secrets agrega:

| Nombre | Valor |
|---|---|
| `VAPID_JWK` | La línea que empieza con `{"kty":"EC"` (toda, con llaves). |
| `RECORDATORIO_SECRETO` | El texto largo que sale abajo. |

No los guardes en ningún archivo. Si algún día cambias `VAPID_JWK`, abre Control en cada equipo y vuelve a tocar «Activar en este equipo».

## 3. Subir la función

```bash
npx supabase functions deploy recordar-mensualidades --project-ref mrujxfkrvzfotvxgfadg --no-verify-jwt
```

`--no-verify-jwt` es a propósito: pg_cron la llama con `RECORDATORIO_SECRETO` y no con una sesión. La función revisa por su cuenta: sin el secreto correcto o sin una sesión válida no hace nada; lo único público es la llave pública VAPID, que no es secreta.

Tiene que ser con la línea de comandos (no con el editor del panel), porque usa los archivos de `supabase/functions/_shared/`.

## 4. Programarla

Abre `supabase/programar-recordatorios.sql`, cambia `PEGA_AQUI_RECORDATORIO_SECRETO` por el mismo `RECORDATORIO_SECRETO` y córrelo en el SQL Editor. No guardes el archivo con el secreto puesto.

## 5. Activarla en cada equipo

**iPhone (iOS 16.4 o más):**

1. Abre control.studiomonterroso.com en **Safari**.
2. Toca Compartir › **Agregar a inicio**.
3. Abre **Control** desde el ícono, entra con tu cuenta.
4. Lo que me deben › Más › **Recordatorios de mensualidades** › **Activar en este equipo** › Permitir.

**Mac:**

- Safari (macOS 14 o más): Archivo › **Agregar al Dock…**, abre Control desde el Dock y haz el paso 4.
- Chrome: ícono **Instalar** en la barra de direcciones, abre Control y haz el paso 4.

Toca **Mandar una prueba**: en unos segundos llega la notificación con los pendientes del mes. El ícono de la app muestra cuántos clientes no han pagado.

## Revisar que funciona

En el SQL Editor:

```sql
select * from ctl_push_suscripciones;                       -- tus equipos
select * from ctl_push_envios order by dia desc limit 10;     -- lo que ya se mandó
select status_code, content from net._http_response order by created desc limit 5;
```
