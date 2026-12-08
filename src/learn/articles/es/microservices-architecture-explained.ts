import type { ArticleText } from '../../types';

export const microservicesExplainedEs: ArticleText = {
  title: 'Arquitectura de microservicios explicada: componentes, patrones de comunicación y ejemplos reales',
  seoTitle: 'Arquitectura de microservicios explicada, con diagramas',
  description: 'Cómo funciona la arquitectura de microservicios: API gateway, descubrimiento, comunicación síncrona y asíncrona, datos, sagas y resiliencia, con diagramas animados.',
  summary: 'Qué es de verdad un microservicio, cómo se mueven las peticiones y los eventos entre servicios, cómo se mantienen coherentes los datos sin una base de datos compartida y cuándo un monolito es mejor opción.',
  tags: ['microservicios', 'api gateway', 'descubrimiento de servicios', 'saga', 'circuit breaker'],
  keywords: {
    primary: 'arquitectura de microservicios',
    secondary: ['cómo se comunican los microservicios', 'microservicios vs monolito', 'patrón api gateway', 'patrones de comunicación entre microservicios', 'base de datos por servicio'],
    intent: 'Informativa: un desarrollador o responsable técnico quiere entender cómo se monta un sistema de microservicios y lo que cuesta antes de adoptarlo.',
  },
  sections: [
    {
      id: 'what-are-microservices',
      title: 'Qué son los microservicios y qué problema resuelven',
      blocks: [
        { type: 'p', text: 'La arquitectura de microservicios construye una aplicación como un conjunto de **servicios pequeños**, cada uno en su propio proceso, responsable de una capacidad de negocio (pedidos, pagos, catálogo), **dueño de sus datos** y desplegable por separado. Los servicios se comunican por la red: llamadas HTTP o gRPC, o mensajes a través de un broker.' },
        { type: 'p', text: 'El problema que resuelven es tan organizativo como técnico. En un monolito grande, decenas de personas cambian el mismo código, cada versión lo publica todo y un módulo muy cargado obliga a escalar la aplicación entera. Dividir por límites de negocio permite a un equipo cambiar, probar, desplegar y escalar su servicio sin coordinar una publicación con todos los demás.' },
        { type: 'p', text: 'Esa independencia tiene un precio: cada límite se convierte en una llamada por red que puede ser lenta o fallar, los datos que antes vivían en una base de datos se reparten entre varias, y hacen falta automatización, monitorización y trazas para operar decenas de desplegables. Los microservicios cambian complejidad dentro del proceso por complejidad de sistema distribuido.' },
        { type: 'h3', text: 'Cuándo tienen sentido' },
        { type: 'list', items: [
          'Varios equipos trabajan en el mismo producto y coordinar las publicaciones se ha convertido en el cuello de botella.',
          'Partes del sistema tienen necesidades muy distintas de escalado, disponibilidad o tecnología.',
          'El dominio se entiende lo bastante bien como para trazar límites estables entre capacidades.',
          'Ya tienes (o puedes montar) despliegue automatizado, logs centralizados, métricas y trazas.',
        ] },
        { type: 'h3', text: 'Cuándo no' },
        { type: 'list', items: [
          'Un equipo pequeño o un producto nuevo cuyos límites aún se mueven: un monolito bien estructurado (un “monolito modular”) cambia más rápido.',
          'Los servicios compartirían una base de datos o siempre se desplegarían juntos: eso es un monolito distribuido, con los costes de ambos estilos y las ventajas de ninguno.',
          'No hay herramientas de operación: depurar una petición que cruza diez servicios sin trazas es adivinar.',
        ] },
      ],
    },
    {
      id: 'monolith-vs-microservices',
      title: 'Del monolito a los microservicios',
      blocks: [
        { type: 'p', text: 'En un monolito, un checkout es una cadena de llamadas a funciones dentro de un proceso y una transacción de base de datos. Si falla cualquier paso, la transacción se deshace y nada queda a medias.' },
        { type: 'diagram', id: 'ms-monolith', title: 'Un monolito: un proceso, una base de datos', explain: 'El navegador envía una petición de checkout a la aplicación de la tienda. Dentro del mismo proceso se llama uno tras otro a los módulos de pedidos, pagos e inventario, y todas sus escrituras van a una única base de datos compartida en una sola transacción, que se confirma al final. El navegador recibe la confirmación.', dsl: `title "Monolito"
direction LR

browser web "Navegador"
system app "Aplicación de la tienda" {
  module orders "Módulo pedidos"
  module payments "Módulo pagos"
  module stock "Módulo inventario"
}
database db "BD compartida" comment="Un esquema, una transacción para todo el checkout"

web -> orders : POST /checkout
orders -> payments : llamada a función
orders -> stock : llamada a función
orders -> db
payments -> db
stock -> db

flow "Checkout en un monolito" color=#64748b {
  web -> orders "POST /checkout"
  orders -> payments "charge()" note="Llamada en proceso: nanosegundos, no se puede perder en la red"
  payments -> db "insertar pago"
  orders -> stock "reserve()"
  stock -> db "actualizar stock"
  orders -> db "insertar pedido + COMMIT" note="Una transacción ACID cubre todos los pasos"
  web <- orders "200 OK"
}` },
        { type: 'p', text: 'En una versión con microservicios, las mismas capacidades son servicios separados con bases de datos separadas. La estructura del negocio no cambia; lo que cambia es que cada flecha entre ellos es ahora un salto por la red, y no hay una única transacción que los abarque. El resto de esta guía trata de los patrones que manejan esos dos hechos.' },
        { type: 'table', caption: 'Monolito y microservicios comparados', head: ['', 'Monolito', 'Microservicios'], rows: [
          ['Despliegue', 'Una unidad; cada cambio lo publica todo', 'Cada servicio se publica por separado'],
          ['Escalado', 'Se escala la aplicación entera', 'Cada servicio escala según su carga'],
          ['Datos', 'Una base de datos, transacciones ACID entre módulos', 'Base de datos por servicio; la consistencia entre servicios es eventual'],
          ['Llamadas entre partes', 'En proceso, fiables, rápidas', 'Llamadas por red: latencia, timeouts, fallos parciales'],
          ['Operación', 'Una sola cosa que ejecutar y vigilar', 'Muchos desplegables: requiere automatización, trazas, logs centrales'],
          ['Mejor para', 'Equipos pequeños, productos jóvenes, límites poco claros', 'Varios equipos, límites estables, necesidades de escalado distintas'],
        ] },
        { type: 'callout', tone: 'tip', title: 'Empezar por un monolito es una estrategia válida', text: 'Muchos sistemas de éxito empiezan como un monolito modular con límites internos claros y extraen servicios solo cuando un límite ha demostrado ser estable y un equipo necesita hacerse cargo de él. Extraer un módulo bien separado es mucho más fácil que fusionar servicios trazados por las líneas equivocadas.' },
      ],
    },
    {
      id: 'components',
      title: 'Las piezas de un sistema de microservicios',
      blocks: [
        { type: 'p', text: 'Además de los propios servicios, la mayoría de los sistemas de microservicios comparten los mismos componentes de apoyo. Este es el recorrido de una sola petición de lectura a través de ellos.' },
        { type: 'diagram', id: 'ms-gateway', title: 'API gateway, identidad y descubrimiento de servicios', explain: 'Una app móvil llama al API gateway. El gateway pide al proveedor de identidad que valide el token de acceso, después busca una instancia sana del servicio de catálogo en el descubrimiento de servicios y reenvía la petición. El servicio de catálogo lee de su propia base de datos y devuelve el producto, y el gateway devuelve la respuesta a la app.', dsl: `title "API gateway y descubrimiento"
direction LR

mobile app "App móvil"
gateway gw "API gateway" comment="Punto de entrada único: enrutado, autenticación, limitación de tasa, TLS"
auth idp "Identidad (IdP)" comment="Emite y valida tokens de acceso (OAuth 2.0 / OpenID Connect)"
dns reg "Descubrimiento" comment="Registro o DNS: conoce las instancias sanas de cada servicio"
cluster svc "Servicios" {
  service catalog "Servicio catálogo"
  service orders "Servicio pedidos"
  service users "Servicio usuarios"
}
database catdb "BD catálogo" comment="Solo la usa el servicio de catálogo"

app -> gw : HTTPS
gw -> idp : validar token
gw -> reg : buscar
gw -> catalog
gw -> orders
gw -> users
catalog -> catdb

flow "GET /products/13" color=#0ea5e9 {
  app -> gw "GET /products/13"
  gw -> idp "validar token" note="Si se rechaza aquí, una petición inválida nunca llega a un servicio"
  gw <- idp "válido: usuario 7"
  gw -> reg "¿dónde está catálogo?" note="El descubrimiento (en cliente o en servidor) encuentra una instancia sana"
  gw <- reg "10.0.3.17:8080"
  gw -> catalog "GET /products/13"
  catalog -> catdb "SELECT"
  gw <- catalog "200 producto"
  app <- gw "200 producto"
}` },
        { type: 'list', items: [
          '**API gateway**: el punto de entrada único para los clientes. Envía cada petición al servicio correcto y resuelve una sola vez los aspectos transversales: terminación TLS, autenticación, limitación de tasa, registro de peticiones. Una variante, el **backend for frontend (BFF)**, da a cada tipo de cliente (web, móvil) su propio gateway adaptado a sus pantallas.',
          '**Proveedor de identidad**: emite tokens (normalmente OAuth 2.0 / OpenID Connect). El gateway los valida; los servicios confían en la identidad que reenvía el gateway o validan el token ellos mismos.',
          '**Descubrimiento de servicios**: las instancias arrancan, se paran y se mueven, así que quien llama necesita una forma de encontrar una sana. En Kubernetes, un objeto Service da un nombre DNS estable y reparte el tráfico entre los pods sanos; fuera de él, un registro como Consul o Eureka cumple esa función.',
          '**Base de datos por servicio**: cada servicio es dueño de sus datos y los demás solo acceden a ellos a través de su API o sus eventos. Esto es lo que hace real el despliegue independiente: un servicio puede cambiar su esquema sin romper a nadie.',
          '**Broker**: un broker de mensajes o un log de eventos (Kafka, RabbitMQ, una cola en la nube) para la comunicación asíncrona, que se trata más abajo.',
          '**Observabilidad**: logs centralizados, métricas y trazas distribuidas para poder seguir una petición a través de los servicios.',
        ] },
      ],
    },
    {
      id: 'communication',
      title: 'Cómo se comunican los microservicios',
      blocks: [
        { type: 'p', text: 'Hay dos familias de comunicación, y la mayoría de los sistemas usan ambas.' },
        { type: 'h3', text: 'Síncrona: petición y respuesta' },
        { type: 'p', text: 'Quien llama envía una petición (REST sobre HTTP, o gRPC) y espera la respuesta. Es sencillo y natural para consultas (“¿qué hay en mi carrito?”) y para órdenes que necesitan un sí o un no inmediato. El coste es el **acoplamiento temporal**: quien llama solo está tan disponible como todo aquello a lo que llama. Si el servicio de pedidos llama a pagos, que llama a detección de fraude, la disponibilidad de la cadena es aproximadamente el producto de las tres, y las latencias se suman.' },
        { type: 'h3', text: 'Asíncrona: mensajes y eventos' },
        { type: 'p', text: 'El emisor publica un mensaje en un broker y sigue con lo suyo; los receptores lo procesan cuando pueden. Un mensaje de **comando** pide a un servicio que haga algo (“cobra el pedido 42”). Un **evento** declara un hecho que ya ha ocurrido (“se ha realizado el pedido 42”) y cualquier número de servicios puede reaccionar. La mensajería asíncrona elimina el acoplamiento temporal y absorbe picos de carga, a cambio de consistencia eventual y una depuración más difícil.' },
        { type: 'diagram', id: 'ms-communication', title: 'Llamada síncrona frente a evento asíncrono', explain: 'El servicio de pedidos hace una llamada síncrona al servicio de pagos y espera el resultado antes de responder al cliente. Una vez confirmado el pedido, publica un evento OrderConfirmed en el broker sin esperar. Los servicios de envíos y de email reciben cada uno el evento del broker y hacen su trabajo de forma independiente; si uno de ellos está caído, el pedido no se ve afectado y el evento espera en el broker.', dsl: `title "Síncrono y asíncrono"
direction LR

gateway gw "API gateway"
service orders "Servicio pedidos"
service pay "Servicio pagos" comment="Síncrono: el pedido no se puede confirmar sin su respuesta"
topic bus "Eventos de pedido" comment="Asíncrono: quien publica no espera a los consumidores"
service ship "Servicio envíos"
service email "Servicio de email"

gw -> orders : POST /orders
orders -> pay : gRPC Charge
orders ~> bus : OrderConfirmed
bus ~> ship
bus ~> email

flow "Síncrono donde hace falta, asíncrono en lo demás" color=#22c55e {
  gw -> orders "POST /orders"
  orders -> pay "Charge(pedido 42)" note="Síncrono: el cliente espera esta respuesta"
  orders <- pay "aprobado"
  gw <- orders "201 Created"
  orders -> bus "OrderConfirmed #42" note="Asíncrono: se publica tras la decisión y nadie espera"
  bus -> ship, email "OrderConfirmed #42" note="Cada consumidor reacciona a su ritmo"
}` },
        { type: 'table', caption: 'Elegir un estilo de comunicación', head: ['Uso', 'Síncrono (HTTP, gRPC)', 'Asíncrono (cola, log de eventos)'], rows: [
          ['Quien llama necesita la respuesta para seguir', 'Sí: consultas, validaciones', 'No: notificaciones, trabajo posterior'],
          ['Disponibilidad', 'Quien llama depende de que el otro esté arriba', 'El broker guarda los mensajes mientras los consumidores están caídos'],
          ['Consistencia', 'Inmediata para esa llamada', 'Eventual'],
          ['Acoplamiento', 'Quien llama conoce al otro y su API', 'Quien publica no conoce a sus consumidores'],
          ['Depuración', 'Una pila de llamadas directa', 'Requiere ids de correlación y trazas'],
        ] },
        { type: 'p', text: 'Una buena regla por defecto: usa llamadas síncronas para consultas y para las pocas decisiones que el usuario está esperando, y eventos para todo lo que ocurre como consecuencia. Evita cadenas síncronas largas: cada salto extra multiplica las formas de fallar. Para ver en detalle el lado asíncrono, lee [la arquitectura orientada a eventos explicada](/es/learn/event-driven-architecture-explained).' },
      ],
    },
    {
      id: 'resilience',
      title: 'Gestión de fallos: timeouts, reintentos y circuit breakers',
      blocks: [
        { type: 'p', text: 'Cuando una llamada a función se convierte en una llamada por red, el fallo parcial es lo normal. Una dependencia puede estar lenta en vez de caída, lo que es peor: los que llaman acumulan hilos y conexiones esperando, y la lentitud se propaga hacia arriba (un **fallo en cascada**). Tres patrones lo contienen.' },
        { type: 'list', items: [
          '**Timeouts** en cada llamada remota, más cortos que el plazo de quien llama. Esperar para siempre nunca es correcto.',
          '**Reintentos con espera exponencial y jitter**, solo para operaciones idempotentes y solo para errores que pueden ser transitorios. Los reintentos sin límite convierten un servicio lento en uno caído.',
          '**Circuit breaker**: tras demasiados fallos, el breaker se **abre** y las llamadas fallan al instante (o devuelven una alternativa) en lugar de esperar. Tras un tiempo de enfriamiento deja pasar unas pocas llamadas de prueba (**semiabierto**); si salen bien, se **cierra** de nuevo.',
        ] },
        { type: 'diagram', id: 'ms-circuit-breaker', title: 'Un circuit breaker ante una dependencia lenta', explain: 'El servicio de página de producto llama al servicio de recomendaciones a través de un circuit breaker. Recomendaciones lleva un rato agotando el tiempo de espera, así que el breaker está abierto: la siguiente llamada falla al instante y la página de producto responde con una lista por defecto en lugar de recomendaciones, sin esperar. Tras el enfriamiento pasa una única llamada de prueba, sale bien y el breaker se vuelve a cerrar.', dsl: `title "Circuit breaker"
direction LR

browser web "Navegador"
service page "Página producto"
module cb "Circuit breaker" comment="Una librería dentro del servicio de página. Estados: cerrado, abierto (falla rápido), semiabierto (pruebas)"
service recs "Recomendaciones" comment="Dependencia lenta o con fallos"

web -> page : GET /product/13
page -> cb
cb -> recs

flow "Fallar rápido y recuperarse" color=#ef4444 {
  web -> page "GET /product/13"
  page -> cb "pedir recomendaciones"
  page <- cb "abierto: falla rápido" note="Demasiados timeouts recientes: el breaker no llama al servicio"
  web <- page "200 con lista por defecto" note="Degradado, pero rápido. Ningún hilo espera a una dependencia muerta"
  cb -> recs "llamada de prueba (semiabierto)" delay=1s note="Tras el enfriamiento, se deja pasar una llamada"
  cb <- recs "200" note="El éxito cierra el breaker; vuelve el tráfico normal"
}` },
        { type: 'callout', tone: 'warning', title: 'Los reintentos multiplican la carga', text: 'Si cada una de tres capas reintenta tres veces, una petición que falla abajo del todo puede convertirse en 27 llamadas. Reintenta en una sola capa (normalmente la más cercana al usuario o la que tiene la clave de idempotencia) y da a cada petición un plazo total.' },
      ],
    },
    {
      id: 'data-consistency',
      title: 'Propiedad de los datos y consistencia: sagas y outbox',
      blocks: [
        { type: 'p', text: 'Con una base de datos por servicio, una operación que abarca varios servicios (crear pedido, cobrar, reservar stock) no puede ser una sola transacción ACID. El commit en dos fases distribuido existe, pero acopla mucho los servicios y rara vez está disponible entre bases de datos y brokers modernos. El enfoque habitual es una **saga**: una secuencia de transacciones locales, cada una de las cuales publica un evento o mensaje que dispara el paso siguiente. Si un paso falla, la saga ejecuta **transacciones de compensación** que deshacen los pasos anteriores en términos de negocio (devolver el pago, liberar el stock).' },
        { type: 'diagram', id: 'ms-saga', title: 'Una saga de pedido con compensación', explain: 'El servicio de pedidos crea el pedido como pendiente y pide al servicio de pagos que cobre al cliente, cosa que hace. Después pide al servicio de inventario que reserve stock, y falla porque el artículo está agotado. Para compensar, el servicio de pedidos pide al servicio de pagos que devuelva el cobro y luego marca el pedido como cancelado. Cada paso es una transacción local en un servicio.', dsl: `title "Saga con compensación"
direction LR

service orders "Servicio pedidos" comment="Orquesta la saga y guarda su estado"
database odb "BD pedidos"
service pay "Servicio pagos"
service inv "Inventario"

orders -> odb
orders -> pay : cobrar / devolver
orders -> inv : reservar

flow "Sin stock: compensar" color=#f59e0b {
  orders -> odb "pedido 42: PENDIENTE" note="Paso 1: transacción local en el servicio de pedidos"
  orders -> pay "cobrar 42"
  orders <- pay "cobrado" note="Paso 2: transacción local en el servicio de pagos"
  orders -> inv "reservar artículos"
  orders <- inv "sin stock" note="El paso 3 falla, así que hay que deshacer los anteriores"
  orders -> pay "devolver 42" note="Transacción de compensación: deshacer a nivel de negocio"
  orders <- pay "devuelto"
  orders -> odb "pedido 42: CANCELADO"
}` },
        { type: 'p', text: 'Las sagas tienen dos estilos. En la **orquestación**, como en el diagrama, un componente (aquí el servicio de pedidos) dice a cada participante qué hacer y lleva el estado. En la **coreografía** no hay coordinador: cada servicio escucha eventos y publica los suyos (`PaymentCharged`, `StockReservationFailed`). La orquestación es más fácil de seguir y cambiar en flujos largos; la coreografía acopla menos en flujos cortos.' },
        { type: 'p', text: 'Cada paso de una saga tiene el mismo problema oculto: un servicio debe actualizar su base de datos **y** enviar un mensaje. Si cae entre ambas cosas, el sistema queda incoherente. El patrón **transactional outbox** lo resuelve: escribir el mensaje saliente en una tabla outbox en la misma transacción local que el cambio de negocio, y dejar que un relay aparte (por sondeo o change data capture) lo publique en el broker. Los consumidores siguen teniendo que ser idempotentes, porque el relay puede publicar un mensaje más de una vez.' },
        { type: 'code', lang: 'sql', caption: 'El outbox: cambio de negocio y mensaje en una sola transacción local.', code: `BEGIN;
UPDATE orders SET status = 'CONFIRMED' WHERE id = 42;
INSERT INTO outbox (id, aggregate_id, type, payload)
VALUES (gen_random_uuid(), 42, 'OrderConfirmed', '{"orderId": 42}');
COMMIT;
-- Un relay lee las filas nuevas del outbox y las publica en el broker.` },
        { type: 'exercise', question: '¿Por qué una saga no puede simplemente “hacer rollback” del pago como haría una transacción de base de datos?', answer: 'Porque el pago ya se confirmó en otro servicio (y quizá en un proveedor externo) y otros pueden haberlo visto. Una saga solo puede avanzar con una nueva transacción que revierta el efecto, como una devolución, que queda visible en el historial. Las compensaciones se diseñan paso a paso y también pueden fallar, así que necesitan reintentos e idempotencia.' },
      ],
    },
    {
      id: 'observability',
      title: 'Observabilidad y trazas distribuidas',
      blocks: [
        { type: 'p', text: 'En un monolito, una traza de pila te dice dónde pasó el tiempo una petición lenta. En microservicios, una petición de usuario puede tocar diez servicios. Las **trazas distribuidas** reconstruyen el recorrido: el primer servicio crea un id de traza, cada llamada lo propaga (la cabecera W3C `traceparent` es el estándar) y cada servicio informa de sus **spans** (operaciones con tiempos) a un backend de trazas. OpenTelemetry es el estándar neutral para generar trazas, métricas y logs.' },
        { type: 'diagram', id: 'ms-tracing', title: 'Una traza a través de tres servicios', explain: 'El API gateway inicia una traza y pasa su id al servicio de pedidos, que lo pasa al servicio de pagos en la cabecera traceparent. Cada servicio envía su span, con tiempos, al backend de trazas, que los une en una sola traza que muestra dónde se fue el tiempo.', dsl: `title "Trazas distribuidas"
direction LR

gateway gw "API gateway" comment="Inicia la traza"
service orders "Servicio pedidos"
service pay "Servicio pagos"
monitoring trace "Backend trazas" comment="Une los spans con el mismo id de traza en una línea de tiempo"

gw -> orders : traceparent
orders -> pay : traceparent
gw ~> trace : spans
orders ~> trace
pay ~> trace

flow "Seguir una petición" color=#8b5cf6 {
  gw -> orders "POST /orders (traza 4bf9…)" note="El id de traza viaja con cada llamada"
  orders -> pay "Charge (mismo id de traza)"
  orders <- pay "aprobado"
  gw <- orders "201"
  pay -> trace "span: Charge 180 ms" note="Cada servicio informa de sus propios spans"
  & orders -> trace "span: crear pedido 240 ms"
  & gw -> trace "span: POST /orders 260 ms"
}` },
        { type: 'p', text: 'Añade un **id de correlación** a cada línea de log y a cada mensaje que publiques, para poder relacionar el trabajo asíncrono con la petición que lo causó. Junto con métricas por servicio (tasa de peticiones, errores, latencia), es lo mínimo que necesitas antes de seguir dividiendo un sistema.' },
      ],
    },
    {
      id: 'practical-example',
      title: 'Ejemplo práctico: una tienda online',
      blocks: [
        { type: 'p', text: 'Juntándolo todo: una tienda con clientes web y móvil. Las peticiones entran por un gateway. Catálogo, carrito, pedidos, pagos y envíos son servicios separados con su propio almacenamiento (el carrito vive en una caché y el catálogo en un índice de búsqueda alimentado desde su base de datos). El checkout es una llamada síncrona a pagos, porque el cliente espera esa respuesta; todo lo que ocurre tras confirmar el pedido viaja como eventos.' },
        { type: 'diagram', id: 'ms-shop', title: 'Tienda online con microservicios', explain: 'Los clientes web y móvil llaman al API gateway. El gateway envía las consultas de catálogo al servicio de catálogo, que lee de un índice de búsqueda, y las operaciones del carrito al servicio de carrito, que guarda los carritos en Redis. En el checkout, el servicio de pedidos guarda el pedido, llama al servicio de pagos de forma síncrona y publica OrderConfirmed a través de su outbox en el broker de eventos. El servicio de envíos y el de notificaciones consumen ese evento de forma independiente.', dsl: `title "Tienda online"
direction LR

browser web "Web"
mobile app "Móvil"
gateway gw "API gateway"
service catalog "Catálogo"
service cart "Carrito"
service orders "Pedidos"
service pay "Pagos"
service ship "Envíos"
service notify "Notificaciones"
search idx "Índice búsqueda" comment="Modelo de lectura del catálogo, reconstruido desde sus eventos"
cache redis "Redis" comment="Carritos: datos rápidos y de vida corta"
database odb "BD pedidos" comment="Pedidos y tabla outbox"
topic bus "Broker eventos"
external psp "Proveedor pagos"

web -> gw
app -> gw
gw -> catalog
gw -> cart
gw -> orders
catalog -> idx
cart -> redis
orders -> odb
orders -> pay : síncrono
pay -> psp
odb ~> bus : relay outbox
bus ~> ship
bus ~> notify

flow "Checkout" color=#22c55e {
  web -> gw "POST /checkout"
  gw -> orders "crear pedido"
  orders -> odb "pedido PENDIENTE"
  orders -> pay "cobrar"
  pay -> psp "autorizar tarjeta" note="Llamada externa: timeout, reintento con clave de idempotencia"
  pay <- psp "autorizado"
  orders <- pay "pagado"
  orders -> odb "CONFIRMADO + fila outbox" note="Cambio de estado y evento en una transacción local"
  web <- gw "pedido confirmado"
  odb -> bus "OrderConfirmed" note="El relay publica la fila del outbox"
  bus -> ship, notify "OrderConfirmed"
}` },
        { type: 'p', text: 'Los compromisos se ven en el dibujo. El checkout depende de forma síncrona de pagos y del proveedor de pagos, así que esas llamadas llevan timeouts y una clave de idempotencia. Envíos y notificaciones pueden estar caídos varios minutos sin perder pedidos. El índice de búsqueda del catálogo es eventualmente consistente con su base de datos, lo que es aceptable para navegar pero no lo sería para el stock en el momento del pago.' },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Errores habituales',
      blocks: [
        { type: 'list', items: [
          '**Dividir demasiado pronto o por capas técnicas** (“un servicio de base de datos”, “un servicio de validación”) en lugar de por capacidades de negocio.',
          '**Base de datos compartida.** Dos servicios que leen y escriben las mismas tablas no pueden evolucionar por separado.',
          '**Cadenas síncronas largas.** La latencia y las tasas de fallo se acumulan en cada salto.',
          '**Sin timeouts, o reintentos por todas partes.** Ambas cosas convierten un incidente pequeño en una caída.',
          '**Ignorar la doble escritura.** Actualizar una base de datos y publicar un evento sin outbox (o CDC) pierde eventos cuando algo cae.',
          '**Consumidores no idempotentes.** Los brokers entregan al menos una vez; habrá duplicados.',
          '**Poca observabilidad.** Sin trazas e ids de correlación, cada incidente se convierte en arqueología.',
          '**Servicios que deben desplegarse juntos.** Si un cambio siempre toca tres servicios, los límites están mal.',
        ] },
      ],
    },
    {
      id: 'when-to-use',
      title: '¿Deberías usar microservicios?',
      blocks: [
        { type: 'p', text: 'Los microservicios responden al tamaño de la organización y a necesidades de ejecución realmente distintas; no son una arquitectura por defecto. Un camino práctico para decidir:' },
        { type: 'list', ordered: true, items: [
          'Empieza con un monolito modular con límites de módulo claros y sin tablas compartidas entre módulos.',
          'Invierte pronto en automatizar el despliegue, los logs, las métricas y las trazas; los necesitarás en cualquier caso.',
          'Extrae un servicio cuando un módulo tenga un límite estable y un motivo claro para separarse: un equipo que necesita publicar por su cuenta, un escalado muy distinto o aislar una dependencia arriesgada.',
          'Prefiere eventos asíncronos entre los servicios extraídos, y reserva las llamadas síncronas para consultas y decisiones que el usuario espera.',
          'Revisa los límites que obligan a publicar de forma coordinada; fusionar dos servicios es una solución válida.',
        ] },
        { type: 'p', text: 'Si estás diseñando el lado asíncrono, sigue con [la arquitectura orientada a eventos explicada](/es/learn/event-driven-architecture-explained), y mira [cómo funciona Kafka](/es/learn/kafka-explained) para el log de eventos más habitual detrás de ella.' },
      ],
    },
  ],
};
