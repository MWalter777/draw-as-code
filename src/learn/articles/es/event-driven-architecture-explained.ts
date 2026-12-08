import type { ArticleText } from '../../types';

export const eventDrivenExplainedEs: ArticleText = {
  title: 'Arquitectura orientada a eventos explicada: eventos, brokers de mensajes y sistemas distribuidos',
  seoTitle: 'Arquitectura orientada a eventos explicada, con diagramas',
  description: 'Qué es la arquitectura orientada a eventos: eventos y comandos, pub/sub, colas y logs, event sourcing, CQRS, garantías de entrega y compromisos, con diagramas.',
  summary: 'Cómo funcionan los sistemas construidos alrededor de eventos, qué topología de broker encaja con cada trabajo y los patrones (y trampas) que trae la comunicación asíncrona.',
  tags: ['arquitectura orientada a eventos', 'pub/sub', 'broker de mensajes', 'event sourcing', 'cqrs'],
  keywords: {
    primary: 'arquitectura orientada a eventos',
    secondary: ['arquitectura orientada a eventos ejemplo', 'evento vs comando', 'patrón publicación suscripción', 'event sourcing vs event driven', 'arquitectura de streaming de eventos'],
    intent: 'Informativa: un desarrollador quiere entender qué significa en la práctica “orientado a eventos”, qué patrones incluye y cuándo compensa su complejidad.',
  },
  sections: [
    {
      id: 'what-is-eda',
      title: 'Qué es la arquitectura orientada a eventos',
      blocks: [
        { type: 'p', text: 'En una **arquitectura orientada a eventos** (EDA, por sus siglas en inglés), los componentes se comunican produciendo **eventos** y reaccionando a ellos: registros de algo que ha ocurrido, como `OrderPlaced`, `PaymentFailed` o `TemperatureMeasured`. Un productor publica un evento sin saber quién lo consumirá; los consumidores se suscriben a los eventos que les interesan y reaccionan a su ritmo. Un **broker** (o enrutador de eventos) se sitúa en medio y entrega los eventos de los productores a los consumidores.' },
        { type: 'p', text: 'El problema que resuelve es el acoplamiento. Cuando un servicio tiene que llamar directamente a cada interesado, añadir una reacción nueva a un pedido obliga a cambiar el servicio de pedidos, y este se vuelve tan lento y frágil como el más lento de los servicios a los que llama. Con eventos, el servicio de pedidos declara un hecho una sola vez; facturación, envíos, analítica y el modelo antifraude del año que viene se suscriben por su cuenta.' },
        { type: 'p', text: '“Orientado a eventos” no es un único patrón. El término cubre varias ideas bastante distintas, y muchas discusiones de diseño se tuercen porque cada persona se refiere a una diferente. Esta guía las separa: notificación de eventos, transferencia de estado en el evento, event sourcing y CQRS, además de los dos modelos principales de broker (colas y logs).' },
        { type: 'h3', text: 'Cuándo encaja' },
        { type: 'list', items: [
          'Varias reacciones independientes al mismo hecho de negocio.',
          'Cargas con picos, en las que un búfer suaviza el trabajo para los consumidores más lentos.',
          'Integración entre equipos o sistemas que no deberían depender de la disponibilidad de los demás.',
          'Flujos de mediciones o de actividad: IoT, clickstreams, logs, change data capture.',
        ] },
        { type: 'h3', text: 'Cuándo no' },
        { type: 'list', items: [
          'Aplicaciones CRUD sencillas en las que un servicio es dueño de todo.',
          'Interacciones en las que quien llama necesita una respuesta inmediata y no puede seguir sin ella.',
          'Flujos que deben ser estrictamente consistentes en todo momento entre componentes.',
        ] },
      ],
    },
    {
      id: 'events-and-commands',
      title: 'Eventos, comandos y mensajes',
      blocks: [
        { type: 'p', text: 'Todos viajan como mensajes, pero su significado es distinto, y esa diferencia da forma al diseño.' },
        { type: 'table', caption: 'Eventos y comandos', head: ['', 'Evento', 'Comando'], rows: [
          ['Significado', 'Algo ha ocurrido (pasado): `OrderPlaced`', 'Haz algo, por favor (imperativo): `ChargeCard`'],
          ['Receptores', 'Cero, uno o muchos; el productor no los conoce', 'Exactamente un manejador previsto'],
          ['¿Se puede rechazar?', 'No: es un hecho', 'Sí: el manejador puede negarse o fallar'],
          ['Quién lo define', 'El productor define el esquema del evento', 'El receptor define los comandos que acepta'],
          ['Canal típico', 'Topic / pub-sub', 'Cola (punto a punto)'],
        ] },
        { type: 'p', text: 'Un evento suele tener un sobre (id, tipo, origen, hora) y un contenido. La especificación **CloudEvents** de la CNCF estandariza ese sobre para que herramientas y brokers puedan enrutar eventos sin entender su contenido, y **AsyncAPI** describe las APIs orientadas a eventos igual que OpenAPI describe las APIs HTTP.' },
        { type: 'code', lang: 'json', caption: 'Un evento OrderPlaced en el formato JSON de CloudEvents.', code: `{
  "specversion": "1.0",
  "id": "8d1f2c4e-7a21-4f5e-9d8a-0c3b6e1f2a90",
  "type": "com.example.order.placed",
  "source": "/orders",
  "time": "2026-12-07T10:15:00Z",
  "datacontenttype": "application/json",
  "data": { "orderId": "42", "customerId": "7", "total": 59.90, "currency": "EUR" }
}` },
      ],
    },
    {
      id: 'pub-sub',
      title: 'Publicación/suscripción: un evento, muchas reacciones',
      blocks: [
        { type: 'p', text: 'El mecanismo central es la **publicación/suscripción** (pub/sub). El productor publica en un topic y el broker entrega una copia a cada suscripción. Los consumidores se añaden y se quitan sin tocar el productor.' },
        { type: 'diagram', id: 'eda-pubsub', title: 'Publicación/suscripción', explain: 'El servicio de pedidos publica un evento OrderPlaced en el topic de eventos de pedido y sigue de inmediato. El broker entrega una copia del evento a tres suscriptores: el servicio de pagos, el del almacén y el de analítica. Cada uno lo procesa de forma independiente; el servicio de pedidos no sabe qué suscriptores existen.', dsl: `title "Publicación/suscripción"
direction LR

service orders "Servicio pedidos" comment="Productor: publica hechos y no sabe nada de los consumidores"
topic events "Eventos de pedido" comment="El broker guarda una entrega por suscripción"
service pay "Servicio pagos"
service wh "Servicio almacén"
service bi "Analítica" comment="Se añadió más tarde sin cambiar el productor"

orders ~> events : OrderPlaced
events ~> pay
events ~> wh
events ~> bi

flow "Fan-out" color=#0ea5e9 {
  orders -> events "OrderPlaced #42" note="Publicar y seguir: sin esperar a los consumidores"
  events -> pay, wh, bi "OrderPlaced #42" note="Cada suscripción recibe su propia copia"
}` },
        { type: 'callout', tone: 'note', title: 'Con broker o sin él', text: 'Pub/sub no tiene por qué significar una gran plataforma. Los servicios en la nube (Amazon SNS/EventBridge, Google Pub/Sub, Azure Event Grid y Service Bus), los exchanges de RabbitMQ, los topics de Kafka, NATS e incluso Redis Streams implementan variantes. Importa más el modelo que el producto.' },
      ],
    },
    {
      id: 'queues-vs-logs',
      title: 'Dos modelos de broker: colas y logs',
      blocks: [
        { type: 'p', text: 'Los brokers se dividen en dos familias que se comportan de forma muy distinta en cuanto hay más de un consumidor.' },
        { type: 'p', text: 'Una **cola** entrega cada mensaje a uno de los consumidores que compiten por ellos y lo borra cuando ese consumidor lo confirma. Es ideal para repartir trabajo: añade trabajadores para ir más rápido. La cola conserva el orden, pero con varios trabajadores procesando en paralelo, y con reentregas tras fallos, los mensajes pueden terminar desordenados.' },
        { type: 'p', text: 'Un **log** (Kafka, Amazon Kinesis, Azure Event Hubs, los topics de Apache Pulsar) añade eventos y los conserva durante un periodo de retención. Los consumidores llevan su propia posición (offset) y pueden releer. Dentro de un grupo de consumidores, cada partición la lee un solo consumidor, así que el orden se conserva por partición, y los grupos nuevos pueden releer el historial.' },
        { type: 'diagram', id: 'eda-queue-vs-log', title: 'Consumidores en competencia en una cola frente a lectores de un log', explain: 'En una parte, una cola de trabajos guarda tareas de redimensionar imágenes; dos trabajadores compiten por ellas, así que la primera tarea va al trabajador A y la segunda al trabajador B, y cada tarea se borra al confirmarse. En la otra, un log de eventos conserva los eventos; un indexador de búsqueda y un servicio de auditoría añadido más tarde leen los mismos eventos desde sus propias posiciones, y la auditoría puede empezar desde el principio del log.', dsl: `title "Cola frente a log"
direction LR

service up "Servicio subidas"
queue jobs "Cola de resize" comment="Cada mensaje va a UN trabajador y se borra tras el ack"
worker wa "Trabajador A"
worker wb "Trabajador B"

service cat "Servicio catálogo"
topic log "Log de productos" comment="Los eventos se conservan. Cada lector tiene su propio offset"
service idx "Indexador búsqueda" comment="Lee desde su último offset"
service audit "Auditoría" comment="Lector nuevo: relee desde el offset 0"

up ~> jobs
jobs ~> wa
jobs ~> wb
cat ~> log
log ~> idx
log ~> audit

flow "Repartir trabajo frente a releer" color=#8b5cf6 {
  up -> jobs "resize img-1"
  & cat -> log "PriceChanged p-13"
  up -> jobs "resize img-2"
  jobs -> wa "img-1" note="Cola: los consumidores en competencia se reparten el trabajo"
  & log -> idx "PriceChanged p-13" note="Log: cada lector recibe todos los eventos"
  jobs -> wb "img-2"
  & log -> audit "releer desde offset 0"
}` },
        { type: 'table', caption: 'Colas y logs', head: ['', 'Cola', 'Log / stream'], rows: [
          ['Tras consumir', 'Se borra tras la confirmación', 'Se conserva hasta que vence la retención'],
          ['Muchos lectores independientes', 'Hace falta una cola por lector (fan-out mediante exchange/topic)', 'Incluido: cada lector guarda su offset'],
          ['Releer', 'No es posible una vez consumido', 'Se relee desde cualquier offset retenido'],
          ['Escalar consumidores', 'Se añaden trabajadores libremente', 'Hasta el número de particiones por grupo'],
          ['Funciones por mensaje', 'Prioridades, retrasos, reintento por mensaje y dead-lettering', 'Mínimas: deciden los consumidores'],
          ['Bueno para', 'Comandos y trabajos en segundo plano', 'Flujos de eventos, integración, analítica, reconstruir estado'],
        ] },
        { type: 'p', text: 'Para los detalles del modelo de log, incluidas las particiones, los grupos de consumidores y los offsets, mira [cómo funciona Kafka](/es/learn/kafka-explained).' },
      ],
    },
    {
      id: 'event-patterns',
      title: 'Cuatro patrones que se llaman “orientados a eventos”',
      blocks: [
        { type: 'h3', text: '1. Notificación de eventos' },
        { type: 'p', text: 'El evento es una señal mínima: `OrderPlaced { orderId: 42 }`. Los consumidores que necesitan detalles llaman a la API del productor. Mantiene los eventos pequeños y al productor como dueño de sus datos, pero genera tráfico síncrono de vuelta al productor y acopla a los consumidores a su disponibilidad.' },
        { type: 'h3', text: '2. Transferencia de estado en el evento' },
        { type: 'p', text: 'El evento lleva los datos que necesitan los consumidores: cliente, artículos, dirección. Los consumidores guardan su propia copia local y nunca llaman de vuelta, así que siguen funcionando cuando el productor está caído. El precio son eventos más grandes, datos duplicados y un esquema del que dependen muchos consumidores.' },
        { type: 'diagram', id: 'eda-notification-vs-state', title: 'Notificación de eventos frente a transferencia de estado', explain: 'Primero, el servicio de clientes publica un evento mínimo CustomerChanged que solo lleva el id; el servicio de envíos lo recibe y tiene que llamar a la API del servicio de clientes para obtener la dirección nueva. Después, el servicio de clientes publica un evento completo CustomerAddressChanged que incluye la dirección; el servicio de envíos actualiza su copia local sin llamar de vuelta.', dsl: `title "Eventos mínimos frente a completos"
direction LR

service cust "Servicio clientes"
topic ev "Eventos cliente"
service ship "Servicio envíos" comment="Necesita la dirección de entrega actual"
database shipdb "BD envíos" comment="Copia local de las direcciones que necesita"

cust ~> ev
ev ~> ship
ship -> cust : GET /customers/{id}
ship -> shipdb

flow "Notificación y después transferencia de estado" color=#f59e0b {
  cust -> ev "CustomerChanged {id: 7}" note="Notificación de evento: solo una señal"
  ev -> ship "CustomerChanged {id: 7}"
  ship -> cust "GET /customers/7" note="Llamada de vuelta: acoplada a la API y la disponibilidad del productor"
  ship <- cust "dirección"
  cust -> ev "CustomerAddressChanged {id: 7, dirección}" note="Transferencia de estado: los datos viajan en el evento"
  ev -> ship "CustomerAddressChanged"
  ship -> shipdb "actualizar copia local" note="Sin llamada de vuelta"
}` },
        { type: 'h3', text: '3. Event sourcing' },
        { type: 'p', text: 'El event sourcing trata del **almacenamiento**, no de la comunicación. En lugar de guardar el estado actual de una entidad, un servicio guarda la secuencia completa de eventos que la cambiaron (`AccountOpened`, `MoneyDeposited`, `MoneyWithdrawn`) en un event store, y obtiene el estado actual reproduciéndolos (normalmente con ayuda de snapshots periódicos). Ofrece un historial de auditoría completo y la posibilidad de reconstruir el estado o responder preguntas nuevas sobre el pasado. También complica la evolución del esquema, los borrados (por ejemplo, por normativas de privacidad) y las consultas sencillas. Un sistema puede ser orientado a eventos sin event sourcing, y al revés.' },
        { type: 'h3', text: '4. CQRS' },
        { type: 'p', text: '**Command Query Responsibility Segregation** separa el modelo que atiende las escrituras (comandos) de los modelos que se usan para las lecturas (consultas). A menudo el lado de escritura publica eventos y a partir de ellos se construyen uno o varios modelos de lectura (un índice de búsqueda, una tabla desnormalizada, una caché). Así cada lado se optimiza por separado, a costa de modelos de lectura que van un poco por detrás.' },
        { type: 'diagram', id: 'eda-cqrs', title: 'Event sourcing con un modelo de lectura CQRS', explain: 'Un cliente envía un comando de ingreso al servicio de cuentas. El servicio añade un evento MoneyDeposited al event store, que es la fuente de verdad. Un proyector lee el evento nuevo y actualiza el modelo de lectura de saldos. Cuando después el cliente consulta el saldo, el servicio de consultas responde desde el modelo de lectura, que puede ir un momento por detrás del event store.', dsl: `title "Event sourcing + CQRS"
direction LR

browser client "Cliente"
service cmd "Comandos cuenta" comment="Valida los comandos contra el estado actual"
datastore store "Event store" comment="Append-only: la fuente de verdad"
worker proj "Proyector" comment="Convierte eventos en vistas optimizadas para leer"
database view "Vista de saldo"
service qry "Servicio consultas"

client -> cmd : POST /deposit
cmd -> store : añadir
store ~> proj
proj -> view
client -> qry : GET /balance
qry -> view

flow "Escribir, proyectar, leer" color=#22c55e {
  client -> cmd "ingresar 50"
  cmd -> store "MoneyDeposited(50)" note="El estado es la secuencia de eventos, no una fila"
  client <- cmd "aceptado"
  store -> proj "MoneyDeposited(50)"
  proj -> view "saldo = 150" note="El modelo de lectura se actualiza de forma asíncrona"
  client -> qry "GET /balance"
  qry -> view "leer"
  client <- qry "150" note="Las lecturas pueden ir un instante por detrás de las escrituras"
}` },
        { type: 'callout', tone: 'warning', title: 'No adoptes los cuatro a la vez', text: 'Notificar eventos entre servicios es un paso modesto. El event sourcing y CQRS son compromisos de diseño importantes con costes reales; úsalos en las partes del dominio en las que el historial es el valor de negocio (contabilidad, flujos con mucha auditoría), no como opción por defecto en cada servicio.' },
      ],
    },
    {
      id: 'delivery-guarantees',
      title: 'Garantías de entrega, orden y fallos',
      blocks: [
        { type: 'p', text: 'Los sistemas asíncronos hay que diseñarlos para los mensajes que de verdad recibirán, no para los que les gustaría recibir.' },
        { type: 'list', items: [
          '**La entrega al menos una vez es la norma.** Un consumidor que cae tras procesar pero antes de confirmar verá el mensaje otra vez. Haz los manejadores **idempotentes**: guarda los ids de los eventos procesados, usa upserts o lleva una clave de idempotencia a las llamadas externas.',
          '**El orden es limitado.** La mayoría de los brokers solo garantizan el orden dentro de una cola o una partición, y solo para un consumidor a la vez. Da la misma clave a los eventos relacionados (todos los del pedido 42) para que compartan partición, y diseña los consumidores para tolerar eventos que llegan tarde, por ejemplo comprobando versiones.',
          '**Los mensajes venenosos** (un mensaje que siempre falla) no deben bloquear el flujo. Tras un número limitado de reintentos, muévelo a una **dead-letter queue** y avisa a alguien.',
          '**La doble escritura** pierde eventos: actualizar una base de datos y publicar un evento son dos operaciones. Usa el [transactional outbox](/es/learn/microservices-architecture-explained#data-consistency) o change data capture.',
          '**Los esquemas son contratos.** Versiona los eventos, añade campos de forma compatible hacia atrás y valida con un registro de esquemas o con tests de contrato.',
        ] },
        { type: 'diagram', id: 'eda-dlq', title: 'Reintentos y una dead-letter queue', explain: 'El consumidor de facturas recibe un mensaje de la cola de facturas y no consigue procesarlo. El broker lo vuelve a entregar tras una espera; el segundo intento también falla. Al alcanzar el máximo de intentos, el broker mueve el mensaje a la dead-letter queue, donde se avisa a una persona, y el consumidor sigue con el mensaje siguiente.', dsl: `title "Dead-letter queue"
direction LR

queue q "Cola: facturas" comment="Vuelve a entregar los mensajes fallidos un número limitado de veces"
worker inv "Facturación"
queue dlq "Dead-letter queue" comment="Mensajes que fallaron en todos los intentos, guardados para revisarlos"
monitoring ops "Alertas"

q ~> inv
q ~> dlq
dlq ~> ops

flow "Mensaje venenoso" color=#ef4444 {
  q -> inv "factura 9 (intento 1)"
  q <- inv "nack: error de parseo"
  q -> inv "factura 9 (intento 2)" delay=0.5s note="Reintento tras una espera"
  q <- inv "nack: error de parseo"
  q -> dlq "factura 9" note="Máximo de intentos: se aparca en lugar de bloquear la cola"
  dlq -> ops "alerta" note="Una persona lo revisa, lo corrige y lo reprocesa"
  q -> inv "factura 10" note="El resto del flujo sigue avanzando"
}` },
      ],
    },
    {
      id: 'practical-example',
      title: 'Ejemplo práctico: un sistema de inventario orientado a eventos',
      blocks: [
        { type: 'p', text: 'Un comercio vende online y en tiendas físicas. El stock cambia desde muchas fuentes: pedidos web, ventas en tienda, entregas de proveedores y devoluciones. En lugar de que cada canal llame a una API central de inventario en su proceso de pago, cada canal publica eventos, y el servicio de inventario mantiene los niveles de stock y publica sus propios eventos `StockLevelChanged` para quien los necesite.' },
        { type: 'diagram', id: 'eda-inventory', title: 'Inventario orientado a eventos', explain: 'La tienda web publica OrderPlaced, el terminal de punto de venta de la tienda publica ItemSold y el almacén publica GoodsReceived, todos en el log de eventos de ventas y logística. El servicio de inventario los consume, actualiza el stock en su base de datos y publica StockLevelChanged. La web actualiza a partir de ese evento el stock que muestra, y el servicio de compras hace un pedido al proveedor cuando el stock baja del punto de reposición.', dsl: `title "Inventario orientado a eventos"
direction LR

service web "Tienda web"
service pos "TPV tienda"
service wms "Almacén"
topic sales "Log de ventas" comment="Clave: id de producto, así los eventos de un producto mantienen su orden"
service inv "Inventario" comment="Único dueño de los niveles de stock"
database invdb "BD inventario"
topic stock "Log niveles stock"
service buy "Compras" comment="Repone cuando el stock está bajo"
cache avail "Stock en la web" comment="El modelo de lectura del stock que usa la tienda web"

web ~> sales : OrderPlaced
pos ~> sales : ItemSold
wms ~> sales : GoodsReceived
sales ~> inv
inv -> invdb
inv ~> stock : StockLevelChanged
stock ~> avail
stock ~> buy

flow "Una venta baja el stock y dispara una reposición" color=#22c55e {
  pos -> sales "ItemSold p-13 x2" note="La tienda no llama a inventario en su proceso de cobro"
  sales -> inv "ItemSold p-13 x2"
  inv -> invdb "p-13: 5 → 3" note="Actualización idempotente usando el id del evento"
  inv -> stock "StockLevelChanged p-13 = 3"
  stock -> avail, buy "StockLevelChanged p-13 = 3" note="La web muestra 'solo quedan 3'; compras ve que está bajo el punto de reposición"
}` },
        { type: 'p', text: 'Notas de diseño: los eventos llevan el id de producto como clave, así que todos los cambios de un producto se procesan en orden. El servicio de inventario es el único que escribe los niveles de stock, lo que evita actualizaciones en conflicto. Los TPV de las tiendas siguen vendiendo aunque inventario esté caído, porque solo publican. El precio es que la disponibilidad que muestra la web puede ir un momento por detrás, así que la comprobación final de stock se hace al confirmar el pedido.' },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Errores habituales',
      blocks: [
        { type: 'list', items: [
          '**Eventos que en realidad son comandos.** Un `SendWelcomeEmail` publicado en un topic es un comando disfrazado; el productor sigue dependiendo de que ese único consumidor haga su trabajo.',
          '**Suponer entrega exactamente una vez.** Cuenta con duplicados y haz idempotente cada manejador.',
          '**Filtrar modelos internos.** Publicar las filas de tu base de datos como eventos convierte cada cambio de esquema en un cambio incompatible para los consumidores. Diseña los eventos como un contrato público.',
          '**Cadenas de eventos que nadie ve.** Las coreografías largas sin trazas ni documentación se vuelven imposibles de razonar. Usa ids de correlación, trazas y un catálogo de eventos.',
          '**Ningún plan para los mensajes venenosos.** Un mensaje malo debe acabar en una dead-letter queue, no detener una partición.',
          '**Usar eventos para consultas.** Preguntar “¿cuál es el precio de p-13?” por un topic de peticiones y esperar la respuesta es una llamada HTTP lenta y frágil.',
        ] },
      ],
    },
    {
      id: 'when-to-use',
      title: 'Cuándo usar una arquitectura orientada a eventos',
      blocks: [
        { type: 'p', text: 'Usa eventos en los límites donde quieres independencia: entre equipos, entre contextos delimitados, entre un front-end rápido y un trabajo de back-end lento. Mantén petición/respuesta cuando un usuario espera una respuesta que viene de un solo sitio.' },
        { type: 'table', caption: 'Guía rápida de decisión', head: ['Situación', 'Mejor opción'], rows: [
          ['El usuario espera una decisión (pagar, iniciar sesión, comprobar stock en el checkout)', 'Llamada síncrona'],
          ['Varias reacciones a un mismo hecho', 'Eventos con pub/sub'],
          ['Repartir trabajo en segundo plano entre trabajadores', 'Cola con consumidores en competencia'],
          ['Muchos consumidores, relectura, analítica, reconstruir modelos de lectura', 'Log de eventos (stream)'],
          ['El historial de auditoría es el valor central del dominio', 'Valora event sourcing para esa parte'],
          ['Las lecturas y escrituras tienen formas o cargas muy distintas', 'Valora CQRS'],
        ] },
        { type: 'p', text: 'Si estás construyendo servicios alrededor de estos eventos, [la arquitectura de microservicios explicada](/es/learn/microservices-architecture-explained) trata los gateways, las sagas y la gestión de fallos, y [cómo funciona Kafka](/es/learn/kafka-explained) explica a fondo el log de eventos más usado.' },
      ],
    },
  ],
};
