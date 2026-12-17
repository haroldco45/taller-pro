# Taller Pro · Sistema para talleres de mecánica

PWA de **Vibras Positivas HM** para talleres de carros y motos. Funciona desde el celular, en español e inglés.

## Partes
- **`index.html`**: página pública del taller con fotos reales, servicios y precios, citas en línea y consulta del vehículo (placa, número de orden y últimos 4 dígitos del celular).
- **`orden.html`**: portal del cliente. Muestra el estado en vivo, las fotos del ingreso, el inventario, la cotización (con botón **Aprobar / No aprobar**), los pagos, el saldo, la garantía y el próximo mantenimiento.
- **`panel.html`**: sistema del taller con clave.
  - Tablero tipo Kanban por estado: recibido, diagnóstico, cotizado, aprobado, en reparación, esperando repuestos y listo.
  - Orden de trabajo con kilometraje, combustible, inventario de ingreso, fotos con la cámara, firma del cliente en la pantalla, diagnóstico, mecánico y entrega prometida.
  - Mano de obra y repuestos. Los repuestos se descuentan del inventario automáticamente y se devuelven si se borran o se anula la orden.
  - Hoja de vida por placa, cobros y abonos (efectivo, Nequi, Daviplata, transferencia, tarjeta), descuento e IVA configurable.
  - Mensajes de WhatsApp listos para cada estado, con el enlace del cliente.
  - Inventario con escáner de código de barras (cámara o lector USB), entradas, ajustes y movimientos.
  - Citas, recordatorios de mantenimiento por WhatsApp, reportes y liquidación automática de mecánicos por comisión.
  - Impresión de la orden, CSV, copia de seguridad y restauración, QR de la página pública y datos de demostración para mostrársela a clientes.

## Datos
Usa Netlify Blobs (`netlify/functions/api.mjs`). Solo funciona en Netlify. La primera clave que se escribe en el panel queda como clave del taller. Clave de rescate opcional: la variable `CLAVE_MAESTRA` en Netlify.

## Fotos
El robot de GitHub Actions (`fotos.json` → `tools/robot_fotos.py`) baja fotos reales de Wikimedia Commons con licencia libre y arma la vista previa `img/og.jpg` y los íconos. Sus commits llevan `[skip netlify]`. La app lee las fotos desde raw.githubusercontent.com y, si no las encuentra, usa la copia local.

Prueba local: `node tools/servidor-prueba.mjs` → http://localhost:8787
