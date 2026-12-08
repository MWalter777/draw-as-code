import type { ArticleText } from '../../types';

export const kafkaExplainedEs: ArticleText = {
  title: 'Apache Kafka explicado: arquitectura, productores, consumidores, particiones y grupos de consumidores',
  seoTitle: 'Apache Kafka explicado: cómo funciona Kafka, con diagramas',
  description: 'Cómo funciona Apache Kafka: topics, particiones, brokers, productores, consumidores, grupos de consumidores, offsets y replicación, con diagramas animados.',
  summary: 'Qué es Kafka, cómo viaja un registro desde un productor hasta cada consumidor y por qué las particiones, los grupos de consumidores y los offsets se comportan como lo hacen.',
  tags: ['kafka', 'streaming de eventos', 'broker de mensajes', 'particiones', 'grupos de consumidores'],
  keywords: {
    primary: 'cómo funciona kafka',
    secondary: ['arquitectura de kafka', 'particiones en kafka', 'grupos de consumidores kafka', 'offsets en kafka', 'replicación en kafka'],
    intent: 'Informativa: un desarrollador que ha oído hablar de Kafka quiere un modelo mental correcto de su arquitectura antes de usarlo.',
  },
  sections: [
    {
      id: 'what-is-kafka',
      title: 'Qué es Kafka y qué problema resuelve',
      blocks: [
        { type: 'p', text: 'Apache Kafka es una **plataforma distribuida de streaming de eventos**: un clúster de servidores que almacena flujos de registros (eventos) de forma duradera y ordenada, y permite que muchas aplicaciones los escriban y los lean de forma independiente. Un evento es un hecho pequeño, como “se ha realizado el pedido 42” o “el usuario 7 ha visto el producto 13”, con una clave, un valor, una marca de tiempo y cabeceras opcionales.' },
        { type: 'p', text: 'Kafka existe porque la integración punto a punto no escala. Cuando el servicio de pedidos tiene que llamar directamente al servicio de email, al almacén, a analítica y a detección de fraude, cada nuevo consumidor obliga a cambiar el código del productor, y un consumidor lento frena a todos los demás. Con Kafka, el servicio de pedidos escribe cada evento una sola vez en un **topic**; cada sistema interesado lee ese topic a su ritmo, y se pueden añadir lectores nuevos más adelante sin tocar el productor.' },
        { type: 'p', text: 'La decisión de diseño clave es que Kafka es un **log**, no una cola. Leer un registro no lo borra: los registros se conservan durante un tiempo (o tamaño) de retención configurado, así que un consumidor que ha estado caído una hora sigue donde lo dejó, y un consumidor nuevo puede releer el historial desde el principio.' },
        { type: 'h3', text: 'Cuándo encaja Kafka' },
        { type: 'list', items: [
          'Muchos consumidores independientes necesitan el mismo flujo de eventos (fan-out).',
          'Rendimiento alto y sostenido: de miles a millones de registros por segundo.',
          'Necesitas releer eventos pasados, por ejemplo para reconstruir un índice de búsqueda o un modelo de lectura.',
          'El orden importa por entidad (por pedido, por cuenta), no de forma global.',
          'Procesamiento de streams y pipelines de datos: change data capture, métricas, logs, clickstreams.',
        ] },
        { type: 'h3', text: 'Cuándo no' },
        { type: 'list', items: [
          'Unas pocas tareas en segundo plano de una sola aplicación: una cola de trabajos sencilla (o la propia base de datos) es mucho menos que operar.',
          'Interacciones petición/respuesta en las que quien llama necesita la respuesta ya: usa HTTP o gRPC.',
          'El enrutado por mensaje, las prioridades o la entrega diferida son requisitos centrales: los brokers tradicionales como RabbitMQ los modelan directamente.',
          'No puedes permitirte operar y vigilar un clúster distribuido y ninguna oferta gestionada encaja en tu presupuesto.',
        ] },
      ],
    },
    {
      id: 'core-concepts',
      title: 'Conceptos básicos',
      blocks: [
        { type: 'p', text: 'Kafka tiene pocos conceptos, pero cada uno influye en cómo se comporta tu aplicación. La tabla los resume; las siguientes secciones muestran cada uno en movimiento.' },
        { type: 'table', caption: 'Vocabulario de Kafka', head: ['Concepto', 'Qué es'], rows: [
          ['Registro (evento)', 'Clave, valor, marca de tiempo y cabeceras. La clave decide a qué partición va el registro.'],
          ['Topic', 'Un flujo de registros con nombre, como `orders`. Los productores escriben en topics; los consumidores los leen.'],
          ['Partición', 'Un topic se divide en particiones. Cada partición es un log ordenado de solo escritura al final (append-only) guardado en los brokers.'],
          ['Offset', 'La posición de un registro dentro de una partición (0, 1, 2…). Los offsets solo tienen sentido dentro de cada partición.'],
          ['Broker', 'Un servidor de Kafka. Un clúster tiene varios brokers y cada uno guarda algunas particiones.'],
          ['Productor', 'Un cliente que escribe registros en un topic.'],
          ['Consumidor', 'Un cliente que lee registros pidiéndolos a los brokers (pull, no push).'],
          ['Grupo de consumidores', 'Los consumidores con el mismo `group.id` se reparten las particiones de un topic; cada grupo recibe todos los registros.'],
          ['Réplica / líder', 'Cada partición se copia en varios brokers. Una réplica es la líder, que atiende las escrituras; las demás la siguen.'],
          ['Retención', 'Cuánto tiempo se conservan los registros (por tiempo o tamaño), o compactación: conservar solo el último registro de cada clave.'],
        ] },
      ],
    },
    {
      id: 'producers-and-consumers',
      title: 'Productores y consumidores: un pipeline desacoplado',
      blocks: [
        { type: 'p', text: 'La imagen más sencilla de Kafka tiene tres partes. Un productor envía un registro a un topic. El broker lo añade al final de un log de partición y confirma la escritura. Un consumidor, de forma independiente y a su ritmo, pide al broker los registros posteriores al último offset que procesó.' },
        { type: 'diagram', id: 'kafka-basic', title: 'Un productor, un topic y un consumidor', explain: 'El servicio de checkout envía un evento “pedido realizado” al topic de pedidos del broker de Kafka y recibe una confirmación. Por separado, el servicio de email pide al broker registros nuevos, recibe el evento, envía el email de confirmación y después confirma (commit) su offset para no volver a leer ese registro tras un reinicio.', dsl: `title "Productor, topic, consumidor"
direction LR

service checkout "Servicio checkout" comment="Productor: escribe un evento por cada pedido realizado"
cluster kafka "Clúster Kafka" {
  topic orders "Topic: pedidos" comment="Log append-only. Leer no borra los registros"
}
service email "Servicio de email" comment="Consumidor: pide registros nuevos y lleva la cuenta de su offset"

checkout ~> orders : produce
orders ~> email : consume (pull)

flow "Publicar y consumir" color=#f59e0b {
  checkout -> orders "pedido realizado (offset 41)" note="El broker añade el registro al final de la partición"
  checkout <- orders "ack" note="Con acks=all el ack llega cuando todas las réplicas sincronizadas tienen el registro"
  email -> orders "poll: ¿registros tras el 40?" note="Los consumidores piden (pull). Kafka nunca les empuja registros"
  email <- orders "registro en offset 41"
  email -> orders "commit offset 42" note="El offset confirmado es el siguiente registro a leer; Kafka lo guarda para el grupo"
}` },
        { type: 'p', text: 'Hay dos detalles de este diagrama fáciles de pasar por alto. Primero, los consumidores **piden** (pull): el broker nunca llama al servicio de email. Eso es lo que permite que un consumidor lento se retrase sin afectar al productor ni a los demás consumidores. Segundo, el consumidor **confirma** (commit) un offset después de procesar. Kafka guarda el offset confirmado (en un topic interno llamado `__consumer_offsets`) y le indica al grupo dónde continuar tras una caída o un reinicio.' },
        { type: 'callout', tone: 'note', title: 'Desacoplado de tres maneras', text: 'El servicio de checkout no sabe quién lee sus eventos (espacio), no los espera (tiempo) y no le importa lo rápidos que sean (ritmo). Ese triple desacoplamiento es la razón principal por la que los equipos adoptan Kafka.' },
      ],
    },
    {
      id: 'partitions-and-ordering',
      title: 'Particiones, claves y orden',
      blocks: [
        { type: 'p', text: 'Un topic se divide en **particiones** para poder crecer más allá de una máquina y leerse en paralelo. Cada partición es un log ordenado con sus propios offsets. Kafka garantiza el orden **dentro de una partición**, no en todo el topic.' },
        { type: 'p', text: '¿A qué partición va un registro? Si el registro tiene clave, el particionador por defecto calcula un hash de la clave y elige la partición a partir de él, de modo que todos los registros con la misma clave caen en la misma partición y, por tanto, mantienen su orden relativo. Los registros sin clave se reparten entre las particiones para equilibrar la carga.' },
        { type: 'diagram', id: 'kafka-partitions', title: 'La clave decide la partición', explain: 'El topic de pedidos tiene tres particiones. El servicio de checkout envía tres eventos. Dos tienen la clave cliente-7 y ambos van a la partición 1, uno detrás de otro, así que mantienen su orden. El evento del cliente-3 cae en la partición 0. El orden solo está garantizado entre los dos eventos del cliente-7, porque comparten partición.', dsl: `title "Particiones y claves"
direction LR

service checkout "Servicio checkout" comment="Usa el id de cliente como clave del registro"
group topic "Topic: pedidos (3 particiones)" {
  topic p0 "Partición 0" comment="Offsets 0, 1, 2… independientes de las otras particiones"
  topic p1 "Partición 1" comment="Todos los registros con clave cliente-7 acaban aquí"
  topic p2 "Partición 2"
}

checkout ~> p0
checkout ~> p1
checkout ~> p2

flow "Misma clave, misma partición" color=#8b5cf6 {
  checkout -> p1 "clave=cliente-7: pedido creado" note="hash(clave) elige la partición 1"
  checkout -> p0 "clave=cliente-3: pedido creado" note="Otra clave puede caer en otra partición"
  checkout -> p1 "clave=cliente-7: pedido pagado" note="Misma clave, misma partición: este registro va detrás de 'pedido creado'"
}` },
        { type: 'p', text: 'Esto tiene consecuencias prácticas. Si importa el orden de los eventos de cada pedido, usa el id del pedido (o del cliente) como clave. Si necesitas un orden total sobre todo, necesitas una sola partición, lo que también significa que solo un consumidor de un grupo puede procesarla: orden global y paralelismo se oponen directamente.' },
        { type: 'callout', tone: 'warning', title: 'Cambiar el número de particiones mueve las claves', text: 'La correspondencia entre clave y partición depende del número de particiones. Si añades particiones a un topic existente, los registros nuevos de una clave pueden ir a una partición distinta de los antiguos, así que el orden por clave solo se garantiza a partir de ese momento. Elige un número de particiones con margen y planifica los aumentos con cuidado.' },
        { type: 'exercise', question: 'Un topic tiene 6 particiones y los registros usan el id de cuenta como clave. ¿Está garantizado el orden de dos eventos de la cuenta A? ¿Y el orden entre un evento de la cuenta A y otro de la cuenta B?', answer: 'Los eventos de la cuenta A comparten partición, así que se conserva su orden relativo (mientras no cambie el número de particiones). Los eventos de A y de B pueden estar en particiones distintas, así que no hay garantía de orden entre ellos.' },
      ],
    },
    {
      id: 'consumer-groups',
      title: 'Grupos de consumidores: repartir trabajo y fan-out',
      blocks: [
        { type: 'p', text: 'Los consumidores que comparten `group.id` forman un **grupo de consumidores**. Kafka asigna cada partición de los topics suscritos a exactamente un consumidor del grupo, así que el grupo procesa el topic en paralelo sin que dos miembros traten el mismo registro. Otro grupo recibe su propia copia del flujo: cada grupo ve todos los registros.' },
        { type: 'diagram', id: 'kafka-consumer-groups', title: 'Dos grupos de consumidores leyendo el mismo topic', explain: 'El topic de pedidos tiene cuatro particiones. El grupo de facturación tiene dos consumidores, con dos particiones asignadas cada uno. El grupo de analítica tiene un único consumidor, que recibe las cuatro particiones. Cuando se escribe un registro en la partición 0, se entrega al consumidor 1 de facturación (dueño de la partición 0 en ese grupo) y también al consumidor de analítica, porque cada grupo lee el topic completo de forma independiente.', dsl: `title "Grupos de consumidores"
direction TB

group topic "Topic: pedidos" {
  topic p0 "Partición 0"
  topic p1 "Partición 1"
  topic p2 "Partición 2"
  topic p3 "Partición 3"
}
group billing "Grupo: facturación" {
  worker b1 "Facturación 1" comment="Dueño de las particiones 0 y 1 en este grupo"
  worker b2 "Facturación 2" comment="Dueño de las particiones 2 y 3 en este grupo"
}
group analytics "Grupo: analítica" {
  worker a1 "Analítica" comment="Está solo en su grupo, así que tiene las cuatro particiones"
}

p0 ~> b1
p1 ~> b1
p2 ~> b2
p3 ~> b2
p0 ~> a1
p1 ~> a1
p2 ~> a1
p3 ~> a1

flow "Un registro, dos grupos" color=#0ea5e9 {
  p0 -> b1, a1 "pedido 42" note="Cada grupo recibe el registro una vez: facturación por el consumidor 1, analítica por su único consumidor"
  p3 -> b2, a1 "pedido 43" note="La partición 3 es del consumidor 2 en facturación"
}` },
        { type: 'p', text: 'Esta es la regla que hay que recordar: **dentro de un grupo, cada partición la consume como mucho un miembro a la vez**. De ahí se deduce que el número de particiones limita el paralelismo de un grupo. Con cuatro particiones, un quinto consumidor en el grupo de facturación se quedaría sin trabajo.' },
        { type: 'p', text: 'Cuando los consumidores entran, salen o caen, el grupo hace un **rebalanceo**: las particiones se reasignan entre los miembros vivos. Durante el rebalanceo, las particiones afectadas dejan de consumirse un momento, y un registro procesado pero aún no confirmado se volverá a procesar en su nuevo dueño. Kafka 4.0 hizo disponible de forma general un nuevo protocolo de grupos de consumidores (KIP-848) que traslada la asignación al broker y hace los rebalanceos incrementales, de modo que molestan a muchas menos particiones.' },
        { type: 'table', caption: 'Particiones frente a consumidores en un grupo', head: ['Situación', 'Resultado'], rows: [
          ['Menos consumidores que particiones', 'Algunos consumidores tienen varias particiones. Funciona bien.'],
          ['El mismo número', 'Una partición por consumidor: el máximo paralelismo para ese topic.'],
          ['Más consumidores que particiones', 'Los consumidores sobrantes quedan inactivos (solo sirven como reserva en caliente).'],
        ] },
      ],
    },
    {
      id: 'offsets-and-delivery',
      title: 'Offsets, retención y garantías de entrega',
      blocks: [
        { type: 'p', text: 'Como Kafka conserva los registros después de leerlos, el único estado que necesita un consumidor es su **offset confirmado** en cada partición. Dónde confirmas respecto al procesamiento decide la semántica de entrega que ve tu aplicación:' },
        { type: 'list', items: [
          '**Como máximo una vez** (at most once): confirmar antes de procesar. Una caída tras confirmar pero antes de procesar pierde ese registro para este grupo.',
          '**Al menos una vez** (at least once): procesar y después confirmar. Una caída tras procesar pero antes de confirmar hace que el siguiente dueño procese el registro otra vez. Es lo habitual, y los manejadores deben tolerar duplicados.',
          '**Exactamente una vez** (exactly once): Kafka lo ofrece para pipelines de leer-procesar-escribir que se quedan dentro de Kafka, usando el productor idempotente y transacciones (los offsets se confirman en la misma transacción que la salida). Los efectos fuera de Kafka, como enviar un email o llamar a una API de pagos, siguen necesitando idempotencia por tu parte.',
        ] },
        { type: 'code', lang: 'java', caption: 'Un bucle de consumo “al menos una vez” con el cliente Java: procesar el lote y después confirmar.', code: `props.put("group.id", "billing");
props.put("enable.auto.commit", "false");
KafkaConsumer<String, String> consumer = new KafkaConsumer<>(props);
consumer.subscribe(List.of("orders"));

while (running) {
  ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(500));
  for (ConsumerRecord<String, String> r : records) {
    billing.handle(r.key(), r.value()); // debe ser idempotente: un registro puede llegar dos veces
  }
  consumer.commitSync(); // confirmar solo cuando el lote está procesado
}` },
        { type: 'p', text: 'La retención es independiente del consumo. Un topic puede guardar registros siete días, hasta un límite de tamaño o para siempre; con **log compaction** Kafka conserva al menos el último registro de cada clave, lo que convierte el topic en un changelog del estado actual (útil para tablas de clientes, precios o configuración).' },
        { type: 'callout', tone: 'tip', title: 'Haz consumidores idempotentes', text: 'Diseña cada manejador para que procesar el mismo registro dos veces tenga el mismo efecto que una: upsert por id, guardar los ids (u offsets) ya tratados, o usar la clave del registro como clave de idempotencia en llamadas externas. Así los duplicados ocasionales dejan de ser incidentes.' },
      ],
    },
    {
      id: 'replication',
      title: 'Brokers y replicación',
      blocks: [
        { type: 'p', text: 'Cada partición se replica en varios brokers (el **factor de replicación**, normalmente 3). Una réplica es la **líder**: los productores escriben en ella y, por defecto, los consumidores leen de ella. Las demás son **seguidoras** que traen continuamente los registros nuevos de la líder. Las réplicas que están completamente al día forman el **conjunto de réplicas sincronizadas (ISR)**.' },
        { type: 'diagram', id: 'kafka-replication', title: 'Replicación con acks=all', explain: 'La partición 0 del topic de pedidos tiene tres réplicas en tres brokers. La líder está en el broker 1. El productor escribe un registro en la líder. Las seguidoras de los brokers 2 y 3 lo traen de la líder en paralelo. Solo cuando las réplicas sincronizadas tienen el registro, la líder confirma la escritura al productor. Si el broker 1 falla, una seguidora del conjunto sincronizado pasa a ser la nueva líder sin perder registros confirmados.', dsl: `title "Replicación"
direction LR

service producer "Productor" comment="acks=all: esperar a que todas las réplicas sincronizadas tengan el registro"
group br1 "Broker 1" {
  topic lead "Réplica líder" comment="Atiende las escrituras y, por defecto, las lecturas de esta partición"
}
group br2 "Broker 2" {
  topic f1 "Réplica seguidora" comment="Trae los registros nuevos de la líder"
}
group br3 "Broker 3" {
  topic f2 "Réplica seguidora" comment="Si la líder falla, una seguidora sincronizada toma el relevo"
}

producer -> lead : produce
lead ~> f1 : replica (las seguidoras piden)
lead ~> f2 : replica (las seguidoras piden)

flow "Escritura con acks=all" color=#ef4444 {
  producer -> lead "registro" note="Las escrituras siempre van a la líder de la partición"
  f1 -> lead "fetch" note="Las seguidoras piden a la líder, igual que los consumidores"
  & f2 -> lead "fetch"
  f1 <- lead "registro"
  & f2 <- lead "registro"
  producer <- lead "ack" note="Se confirma cuando todas las réplicas sincronizadas lo tienen"
}` },
        { type: 'p', text: 'La durabilidad combina tres ajustes. `acks=all` en el productor (el valor por defecto desde Kafka 3.0, junto con `enable.idempotence=true`) espera a las réplicas sincronizadas. `min.insync.replicas` en el topic (a menudo 2 con factor de replicación 3) hace que la líder rechace escrituras cuando hay demasiado pocas réplicas sincronizadas, en lugar de aceptar escrituras que podría perder. Y el factor de replicación decide cuántas caídas de broker soportas.' },
        { type: 'p', text: 'Los metadatos del clúster (qué broker lidera cada partición, la configuración de los topics) los gestiona un grupo de **controladores**. Desde Kafka 4.0 siempre se usa KRaft, el quórum integrado de Kafka basado en Raft; ZooKeeper ya no se usa, lo que elimina un sistema aparte que operar.' },
      ],
    },
    {
      id: 'practical-example',
      title: 'Ejemplo práctico: un pipeline de pedidos de ecommerce',
      blocks: [
        { type: 'p', text: 'Así se combinan las piezas en un sistema realista. El servicio de pedidos publica eventos `OrderPlaced` con el id del pedido como clave. Los servicios de pagos, inventario y notificaciones tienen cada uno su propio grupo de consumidores, así que cada uno recibe todos los pedidos. Analítica carga todo en un data warehouse sin que ningún equipo tenga que cambiar su servicio. Para cerrar el ciclo (no aparece en el dibujo, para que se lea bien), pagos publica `PaymentSucceeded` o `PaymentFailed` en un segundo topic, y un grupo de consumidores del servicio de pedidos lo lee para actualizar el estado del pedido.' },
        { type: 'diagram', id: 'kafka-ecommerce', title: 'Procesamiento de pedidos con Kafka', explain: 'La tienda web envía el pedido al servicio de pedidos, que lo guarda como pendiente, publica un evento OrderPlaced con el id del pedido como clave en el topic de pedidos y responde al cliente enseguida. Después, cuatro grupos de consumidores leen el mismo evento de forma independiente: pagos cobra la tarjeta, inventario reserva stock, notificaciones envía un email al cliente y un cargador de analítica copia el evento al data warehouse.', dsl: `title "Ecommerce con Kafka"
direction LR

browser web "Tienda web" comment="El cliente hace un pedido"
service orders "Servicio pedidos" comment="Dueño de los pedidos. Publica OrderPlaced tras guardar el pedido"
database ordersdb "BD pedidos"
cluster kafka "Kafka" {
  topic t_orders "topic pedidos" comment="Clave: id del pedido, así los eventos de un pedido mantienen su orden"
}
service pay "Servicio pagos" comment="Grupo de consumidores: pagos"
service inv "Inventario" comment="Grupo de consumidores: inventario"
service notify "Notificaciones" comment="Grupo de consumidores: notificaciones"
worker etl "Carga analítica" comment="Grupo de consumidores: analítica"
database dwh "Data warehouse"

web -> orders : POST /orders
orders -> ordersdb
orders ~> t_orders : OrderPlaced
t_orders ~> pay
t_orders ~> inv
t_orders ~> notify
t_orders ~> etl
etl -> dwh

flow "Hacer un pedido" color=#22c55e {
  web -> orders "POST /orders"
  orders -> ordersdb "insertar pedido (PENDIENTE)"
  orders -> t_orders "OrderPlaced #42" note="Con el id del pedido como clave"
  web <- orders "202 Accepted" note="El cliente recibe respuesta antes de que termine el pago"
  t_orders -> pay, inv, notify, etl "OrderPlaced #42" note="Cuatro grupos, cuatro reacciones independientes"
  etl -> dwh "carga"
}` },
        { type: 'p', text: 'Fíjate en las decisiones de diseño. La petición web responde en cuanto el pedido está guardado y el evento publicado, así que un proveedor de pagos lento no bloquea la página de checkout. Cada consumidor se puede desplegar, escalar e incluso reprocesar por separado. El precio es la **consistencia eventual**: durante un momento el pedido existe pero aún no está pagado, y la interfaz debe mostrar ese estado con honestidad.' },
        { type: 'callout', tone: 'warning', title: 'El problema de la doble escritura', text: 'Escribir en la base de datos y después publicar en Kafka son dos operaciones separadas: si el servicio cae entre ambas, el pedido existe pero no se ha enviado ningún evento. La solución habitual es el [transactional outbox](/es/learn/microservices-architecture-explained#data-consistency): escribir el evento en una tabla outbox dentro de la misma transacción y dejar que un relay (o change data capture) lo publique.' },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Errores habituales',
      blocks: [
        { type: 'list', items: [
          '**Suponer un orden global.** Kafka ordena los registros solo por partición. Usa como clave la entidad cuyo orden importa.',
          '**Demasiado pocas particiones.** Limitan el paralelismo de los consumidores y aumentarlas después es delicado en topics con clave.',
          '**Demasiadas particiones.** Cada una cuesta memoria, descriptores de fichero y tiempo de recuperación. Dimensiona según el rendimiento esperado con margen, no “todas las posibles”.',
          '**Consumidores no idempotentes.** La entrega al menos una vez implica duplicados tras caídas y rebalanceos.',
          '**Procesamiento largo dentro del bucle de poll.** Si un consumidor no vuelve a hacer poll dentro de `max.poll.interval.ms`, se le considera caído y sus particiones se reasignan, lo que puede provocar rebalanceos repetidos.',
          '**Usar Kafka como bus de petición/respuesta.** Correlacionar respuestas a través de topics es posible, pero añade latencia y complejidad frente a una llamada directa.',
          '**Ignorar los esquemas.** Sin un esquema acordado y versionado (Avro, Protobuf o JSON Schema), un cambio en un productor puede romper a todos los consumidores.',
        ] },
      ],
    },
    {
      id: 'when-to-use',
      title: 'Cuándo usar Kafka, y alternativas',
      blocks: [
        { type: 'p', text: 'Kafka es una buena elección cuando los eventos son un activo compartido y duradero sobre el que construyen varios equipos. Es una elección pesada para una sola aplicación que necesita una cola de trabajo.' },
        { type: 'table', caption: 'Kafka comparado con una cola de mensajes tradicional', head: ['', 'Kafka (log)', 'Cola tradicional (p. ej. RabbitMQ, SQS)'], rows: [
          ['Después de leer un mensaje', 'Se conserva hasta que vence la retención; otros grupos y relecturas pueden leerlo', 'Se elimina al confirmarlo'],
          ['Orden', 'Por partición', 'Por cola, debilitado por varios consumidores en competencia y reentregas'],
          ['Escalar consumidores', 'Hasta el número de particiones por grupo', 'Añadir trabajadores a la cola'],
          ['Funciones por mensaje', 'Mínimas: decide el consumidor', 'Enrutado, prioridades, retrasos, confirmación por mensaje y dead-lettering'],
          ['Uso típico', 'Flujos de eventos, pipelines, muchos consumidores, relectura', 'Reparto de tareas, comandos, colas de trabajo'],
        ] },
        { type: 'p', text: 'Kafka 4.0 también introdujo, en acceso anticipado, los **share groups** (KIP-932): una forma de consumir parecida a una cola en la que varios consumidores pueden procesar registros de la misma partición, con confirmación por registro. Consulta la documentación de tu versión de Kafka antes de depender de ello.' },
        { type: 'p', text: 'Para ver cómo encaja Kafka en un diseño más amplio, sigue con la [arquitectura orientada a eventos](/es/learn/event-driven-architecture-explained), donde Kafka es una de varias opciones de broker, y con la [comunicación entre microservicios](/es/learn/microservices-architecture-explained#communication).' },
      ],
    },
  ],
};
