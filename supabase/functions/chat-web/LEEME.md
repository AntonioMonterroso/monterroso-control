# Función «chat-web»

Es el chat público de studiomonterroso.com. Usa la misma llave de Anthropic que la función «asistente» y guarda los prospectos en Control, en **Dev Studio › Asistente de la página**.

Modelo: `claude-haiku-5-5` (USD 0.10 por millón de tokens de entrada y USD 0.50 de salida). Una conversación normal cuesta menos de un centavo de dólar.

Proyecto de Supabase: `mrujxfkrvzfotvxgfadg`.

## 1. Crear las tablas (una sola vez)

En el SQL Editor del proyecto, corre `supabase/migrations/20261212000200_ctl_asistente_web.sql`. Se puede volver a correr sin dañar nada.

## 2. La llave de Anthropic

Si la función «asistente» ya funciona, la llave `ANTHROPIC_API_KEY` ya está en Edge Functions › Secrets y no hay que hacer nada. Si no, agrégala ahí con ese nombre. La llave nunca va en un archivo ni en la página.

## 3. Subir la función

Con la línea de comandos de Supabase, desde la carpeta `Monterroso Control`:

```bash
npx supabase functions deploy chat-web --project-ref mrujxfkrvzfotvxgfadg --no-verify-jwt
```

Sin la línea de comandos: en el panel, Edge Functions › Deploy a new function › Via Editor, nombre `chat-web`, pega todo `supabase/functions/chat-web/index.ts` y, antes de darle Deploy, **apaga «Verify JWT»**. Tiene que ir apagado porque los visitantes de la página no tienen cuenta.

## 4. Encenderlo

En Control, entra a Dev Studio › Asistente de la página, revisa el saludo y las preguntas, toca «Guardar» y después «Encender». Mientras esté apagado, la página no muestra el chat.

## Cómo se cuida

- Solo responde a pedidos que vienen de studiomonterroso.com (y de localhost para probar).
- Cada visitante puede mandar hasta 20 mensajes por hora y 40 por día. En total, hasta 400 respuestas por día.
- No pasa del tope en USD que pones en Control (USD 5 al mes si no lo cambias). Al llegar, el chat avisa que descansa hasta el mes siguiente.
- De cada visitante solo se guarda una huella de su IP que no se puede revertir, para los límites.
- Las reglas fijas están en el código, no en Control: no da precios, no acuerda días ni horas, pide un WhatsApp o teléfono antes de ofrecer una llamada y dice que es un asistente virtual.
- La página solo puede leer y cambiar el estado de los prospectos con tu cuenta. Los visitantes no pueden leer nada.
