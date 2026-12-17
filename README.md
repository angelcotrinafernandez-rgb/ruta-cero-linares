# Ruta Cero: demo de planificación de reparto

Abre la web y calcula una ruta de Linares (Jaén). La demo carga 20 portales de un callejero oficial, elegidos al azar en 20 calles diferentes. No son datos de clientes. No hace falta cuenta, clave de API ni servicio de cálculo externo. Los cambios se guardan en el navegador y no se transmiten. Los enlaces de navegación abren Google Maps y comparten las coordenadas del tramo o del destino elegido.

## Cómo calcula

Usa la red viaria de OpenStreetMap en un recorte de Linares, con sentidos únicos, restricciones de giro con nodo intermedio y velocidades de referencia según la clase de vía y su límite cartografiado. Dijkstra encuentra los tramos, y Held–Karp calcula el orden que minimiza los tiempos estimados (hasta 20 paradas, con salida fija y regreso opcional). Entre 21 y 40 propone un orden mediante una heurística y lo distingue en pantalla. No incluye tráfico, aparcamiento, tiempos de entrega ni todas las restricciones posibles. Los trazos discontinuos señalan la conexión aproximada entre un portal y la vía. El navegador puede proponer un trayecto distinto con sus propios datos.

## Datos y librerías

- Red y mapa, recorte de OpenStreetMap del 17/12/2026: [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). El extracto derivado usado por la demo se distribuye en `map-data.js` bajo esa licencia.
- Nombres y puntos de portales: [CartoCiudad (IGN/CNIG)](https://api-features.idee.es/collections/address), descarga del 17/12/2026 bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). `address-data.js` contiene una selección local de campos, normalización visual y redondeo de coordenadas.
- Leaflet 1.9.4, licencia BSD de dos cláusulas (véase `LEAFLET-LICENSE.txt`).

## Servir el sitio en local

Desde esta carpeta, ejecuta `python3 -m http.server 8080` y abre `http://localhost:8080`. No se necesita compilar ni instalar dependencias de la aplicación.

Importación opcional y local de archivos XLSX o CSV mediante SheetJS CE 0.20.3, licencia Apache 2.0 (véase `SHEETJS-LICENSE.txt`). Se admite una hoja con la primera fila «Dirección» o las columnas «Calle» y «Número».
## Entregas y albaranes

Dos ejemplos ofrecen 20 entregas distintas cada uno en Linares. Cada registro de ejemplo muestra persona destinataria, portal, piso/puerta, teléfono enmascarado y número de paquete. Los portales proceden del callejero; los nombres, pisos y referencias de la demo son ficticios. En paradas nuevas, añade los datos de entrega o impórtalos con las columnas opcionales «Destinatario», «Piso/Puerta», «Teléfono» y «Paquete». Si falta algún dato, complétalo antes de firmar.

En el destino, pulsa **Firmar albarán**, traza la firma con el dedo o el ratón y pulsa **Guardar albarán**. Se guarda una copia de los datos de la entrega con la firma, la número de paquete y el día y la hora del dispositivo (mostrados en horario peninsular). En **Albaranes** puedes volver a abrirlos e imprimirlos o guardarlos como PDF desde la ventana de impresión. Se conservan al cambiar de ruta, solo en el navegador que los guardó. No hay sincronización, copia en la nube ni garantía contra cambios en el reloj del dispositivo; si borras sus datos de navegación, se pierden. Usa datos ficticios para probar la demo.

## Modo copiloto

Tras calcular la ruta, abre **Modo copiloto** y pulsa **Iniciar guía por voz**. Sigue el orden del plan y lee la dirección (incluido piso/puerta), destinatario y número de paquete de cada parada. **Repetir indicación** vuelve a leerla, **Cómo llegar** abre Google Maps con el punto exacto de la parada y **Siguiente** avanza. Maps se abre por separado: vuelve a la pestaña del copiloto y pulsa **He llegado** para abrir el albarán de esa entrega. Si faltan datos, primero se abre la ficha para completarlos. Avanzar no marca la entrega como firmada: al terminar, el resumen muestra cuántos albaranes se guardaron y permite volver a las pendientes. Puedes cerrar la guía y retomarla en la misma pestaña; los albaranes se guardan aparte como antes.

Las horas previstas parten del momento en que inicias la guía y suman los tiempos de conducción calculados más los minutos previstos por cada entrega anterior (3 por defecto, ajustables antes de empezar). La guía compara el reloj del dispositivo con el plan al iniciar, avanzar o repetir y registra la hora cuando pulsas **He llegado**. No mide el tráfico ni la posición del vehículo; el resultado es orientativo.

La voz usa exclusivamente la síntesis local en español del dispositivo, sin servicio de voz externo ni coste. Si no está disponible, sigue la indicación escrita o instala una voz española local desde los ajustes del dispositivo. El copiloto no pide ubicación ni detecta automáticamente la llegada. Google Maps puede usar tu ubicación para guiarte o mostrar una vista previa de la ruta, según el dispositivo y sus permisos. Usa los botones solo con el vehículo parado.

## Panel central de demostración

El **Panel central** muestra una flota de tres repartidores ficticios. **Simular avance** alterna llegada, firma y salida de una parada y actualiza el resumen. Debajo se ve la ruta de esta pestaña: iniciar el copiloto, registrar una llegada y firmar cambia su ficha. La fecha y hora de firma se conservan en el albarán y en su impresión/PDF, en hora peninsular.

El panel no rastrea a nadie ni recibe datos de otros móviles. Un despliegue real con reparto y central requeriría un servicio conectado (por ejemplo, Firebase), autenticación y permisos por rol.

**Cargar y repartir paquetes** admite `.xlsx` o `.csv` (hasta 100 filas, primera hoja). La plantilla ficticia se descarga desde el panel. Usa una referencia única en `Paquete` y `Dirección` (o `Calle` y `Número`). Los portales se cotejan con el callejero local; las filas ambiguas, inválidas o duplicadas quedan fuera y se pueden revisar. Se agrupan los paquetes de un mismo portal en una parada. La demo distingue tres franjas por longitud: Oeste antes de −3,640; Centro hasta −3,625 sin incluir ese límite; Este a partir de −3,625. No son zonas postales ni sectores oficiales. La asignación aplica solo a la simulación y no cambia el plan ni los albaranes del copiloto. El lote simulado permanece en la pestaña mientras esté abierta, sin envío a servidores.

En **Zonas y repartidores**, edita una zona de Linares, calles concretas de Linares o pueblos por conductor. No se admiten reglas idénticas para dos personas. Prioridad en Linares: calle exacta, localidad exacta si se configuró Linares, y luego zona del portal. Para otro pueblo, el Excel debe incluir su nombre en `Localidad`: se usa la coincidencia exacta con las reglas guardadas y la dirección se etiqueta como no verificada. Sin regla coincidente, el paquete queda sin asignar. Los cambios no alteran el lote ya aplicado. Las reglas se guardan en la sesión de la pestaña, no se comparten.

### Expedientes y portal del remitente (v12)

El panel central incluye la bandeja local de recogidas vencidas, entregas sin prueba y reintentos sin asignar. Los expedientes se abren por referencia o desde las paradas; guardan los hitos y los justificantes con responsable y hora peninsular. Las pruebas de recogida permiten firma táctil; el albarán original de entrega conserva firma y foto. La nueva actividad agregada no reescribe albaranes anteriores.

`remitente.html` permite al cliente ficticio solicitar una recogida con varios paquetes y consultar solo sus envíos de ejemplo. El QR se dibuja con `qrcode.js` (qr-code-generator 1.4.4, MIT, sin llamadas externas). El portal y central comparten los datos solo si usan el mismo navegador y origen. Entre dispositivos, la solicitud se descarga e importa como JSON. No se sincronizan estado, firmas ni entregas entre dispositivos. El filtro del portal es demostrativo: no hay autenticación. No se deben introducir datos reales.

Rentabilidad y liquidación incluyen únicamente entregas de las dos empresas ficticias, con justificante, en el periodo indicado. Los importes son tarifas de muestra y la liquidación genera un CSV, no una factura fiscal. Se conserva el registro local de entregas ya liquidadas.

### Resultado de no entrega e histórico local (v13)

- Desde una parada o su albarán sin firmar, **No se pudo entregar** registra motivo, responsable y hora. El plan y el mapa indican **NO ENTREGADA**. Central conserva el resultado y el expediente incluye el intento, aunque luego se asigne otro. Asigna el reintento desde **Pendientes operativos** y vuelve a la parada para registrar el siguiente resultado.
- Abre **Histórico** en el plan o en central. Se puede filtrar por semanas (lunes a domingo), meses o años, en hora peninsular; también por operación y referencia. Los justificantes de recogida y entrega se abren en el registro. Las solicitudes del portal del mismo navegador y las importadas aparecen en el historial.
- Los ejemplos ficticios abarcan varias semanas, meses y dos años. Son de solo consulta y no afectan a los avisos ni a la liquidación. El histórico conserva también los albaranes locales anteriores. No sincroniza dispositivos ni guarda datos en servidores.
