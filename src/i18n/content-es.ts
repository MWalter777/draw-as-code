import type { GroupKind, NodeKind } from '../model/types';
import type { ShapeDoc } from '../library/shape-docs';
import type { Category } from '../library/shapes';
import type { TemplateCategory } from '../library/templates';

/** Spanish versions of the library content: element names and docs, containers, templates. */

export const SHAPE_TITLES_ES: Record<NodeKind, string> = {
  browser: 'Cliente web', mobile: 'App móvil', user: 'Usuario',
  dns: 'DNS', cdn: 'CDN', firewall: 'Firewall / WAF', loadbalancer: 'Balanceador de carga', gateway: 'API gateway',
  service: 'Microservicio', function: 'Función', container: 'Contenedor', worker: 'Worker / tarea', server: 'Servidor / VM',
  database: 'Base de datos SQL', nosql: 'Almacén NoSQL', cache: 'Caché', storage: 'Almacenamiento de objetos', table: 'Tabla', file: 'Archivo / documento', search: 'Índice de búsqueda',
  queue: 'Cola', topic: 'Tópico / stream',
  monitoring: 'Monitorización', auth: 'Autenticación / identidad',
  kms: 'Gestión de claves (KMS/HSM)', certificate: 'Certificado / CA', secret: 'Secreto / clave',
  class: 'Clase', interface: 'Interfaz / abstracta', object: 'Objeto / instancia', enum: 'Enum', method: 'Método / función',
  record: 'Objeto de datos (DTO / struct)', module: 'Módulo / componente', package: 'Paquete / librería', caller: 'Código cliente / llamador',
  event: 'Evento / mensaje', state: 'Estado', endpoint: 'Endpoint de API / ruta',
  external: 'API externa', box: 'Caja genérica',
};

export const CATEGORY_TITLES_ES: Record<Category, string> = {
  client: 'Clientes', edge: 'Borde y red', compute: 'Cómputo', data: 'Datos', messaging: 'Mensajería',
  ops: 'Operaciones y seguridad', security: 'Criptografía y secretos', code: 'Código / patrones de diseño', external: 'Externos',
};

export const GROUP_TITLES_ES: Record<GroupKind, string> = {
  region: 'Región', vpc: 'VPC / red', zone: 'Zona de disponibilidad', subnet: 'Subred', cluster: 'Clúster',
  namespace: 'Namespace', asg: 'Grupo de autoescalado', group: 'Grupo',
};

export const GROUP_DOCS_ES: Record<GroupKind, { what: string; use: string }> = {
  region: { what: 'Una región geográfica de la nube, p. ej. eu-west-1.', use: 'Muestra dónde se ejecuta físicamente cada cosa, por latencia y leyes de datos.' },
  vpc: { what: 'Una red privada en la nube.', use: 'Muestra qué es accesible desde internet y qué es privado.' },
  zone: { what: 'Una zona de disponibilidad: un centro de datos separado dentro de una región.', use: 'Repartir copias entre zonas mantiene el sistema en marcha si cae un centro de datos.' },
  subnet: { what: 'Una porción de una red, pública o privada.', use: 'Separa las partes expuestas a internet de las internas.' },
  cluster: { what: 'Un grupo de máquinas gestionadas juntas, p. ej. un clúster de Kubernetes.', use: 'Muestra qué se ejecuta en infraestructura compartida y orquestada.' },
  namespace: { what: 'Una partición lógica dentro de un clúster o de un código.', use: 'Agrupa lo que pertenece al mismo equipo o funcionalidad.' },
  asg: { what: 'Un grupo de autoescalado: servidores idénticos que se añaden o quitan según la carga.', use: 'Muestra la parte del sistema que crece y se reduce sola.' },
  group: { what: 'Un límite genérico alrededor de elementos relacionados.', use: 'Úsalo para cualquier agrupación lógica, como un contexto delimitado o un paquete.' },
};

export const SHAPE_DOCS_ES: Record<NodeKind, ShapeDoc> = {
  browser: { what: 'Una app que se ejecuta en el navegador: la web o la single-page app que usa la gente.', use: 'Muestra dónde empiezan las peticiones: cada clic o carga de página se convierte en una llamada a tu sistema.', how: 'Ponlo a la izquierda. Conéctalo al DNS, a una CDN o al API gateway / balanceador con el que habla.', examples: ['SPA en React o Vue', 'Web renderizada en servidor', 'Panel de administración'] },
  mobile: { what: 'Una app instalada en un teléfono o tableta (iOS o Android).', use: 'Como un cliente web, pero puede funcionar sin conexión, recibir notificaciones push y se publica en tiendas.', how: 'Conéctala al API gateway o al backend-for-frontend. Añade un servicio push si recibe notificaciones.', examples: ['App de iOS', 'App de Android', 'App en React Native / Flutter'] },
  user: { what: 'Una persona (o rol) que usa el sistema.', use: 'Deja claro quién inicia cada historia, p. ej. un cliente que compra o un administrador que aprueba.', how: 'Ponlo primero y conéctalo a la app que usa, no directamente a los servidores.', examples: ['Cliente', 'Administrador', 'Agente de soporte'] },
  dns: { what: 'El sistema de nombres de dominio: convierte un nombre como shop.com en la IP de un servidor.', use: 'Es el primer paso de casi toda petición web y permite mover servidores sin cambiar el nombre.', how: 'Conecta el cliente al DNS y en un flujo muestra «¿dónde está shop.com?» y la respuesta de vuelta.', examples: ['Route 53', 'Cloudflare DNS', 'Google Cloud DNS'] },
  cdn: { what: 'Una red de distribución de contenidos: copias de tus archivos en servidores cercanos a los usuarios.', use: 'Hace que páginas, imágenes y vídeos carguen rápido y quita carga a tus servidores.', how: 'Ponla entre el cliente y tu almacenamiento o servidores web. Un paso «miss» muestra cómo la pide al origen.', examples: ['CloudFront', 'Fastly', 'Akamai', 'Cloudflare'] },
  firewall: { what: 'Un filtro que bloquea tráfico no deseado; un WAF bloquea peticiones HTTP maliciosas.', use: 'Protege el sistema de ataques como inyección SQL, bots y DDoS antes de que lleguen a tu código.', how: 'Colócalo delante del balanceador o del gateway para que todas las peticiones pasen por él.', examples: ['AWS WAF', 'Cloudflare WAF', 'iptables'] },
  loadbalancer: { what: 'Reparte las peticiones entrantes entre varias copias de un servidor.', use: 'Permite añadir servidores para soportar más tráfico y sigue funcionando si uno falla.', how: 'Conecta los clientes a él y reparte hacia dos o más servicios idénticos (usa «a -> b, c»).', examples: ['AWS ALB / NLB', 'NGINX', 'HAProxy', 'Ingress de Kubernetes'] },
  gateway: { what: 'Un único punto de entrada que dirige cada llamada de API al servicio correcto.', use: 'Hace en un solo lugar el trabajo común: autenticación, límites de uso, enrutamiento y registro.', how: 'Conecta los clientes a él y luego reparte hacia los servicios. A menudo valida tokens con Auth.', examples: ['Amazon API Gateway', 'Kong', 'Apigee', 'Backend-for-frontend'] },
  service: { what: 'Un programa que corre siempre y ofrece una API para una parte del negocio.', use: 'Dividir un sistema en servicios permite a los equipos construir, desplegar y escalar cada parte por separado.', how: 'Conéctalo a los datos que le pertenecen (su base de datos) y a los servicios o colas que llama.', examples: ['Servicio de pedidos', 'API de usuarios', 'Servicio de pagos'] },
  function: { what: 'Un trozo pequeño de código que solo se ejecuta cuando lo dispara un evento (serverless).', use: 'Sin servidores que gestionar y pagas solo mientras se ejecuta; ideal para picos y código de unión.', how: 'Conecta el disparador (gateway, cola, evento de almacenamiento) a ella, y ella a los datos que lee o escribe.', examples: ['AWS Lambda', 'Google Cloud Functions', 'Azure Functions'] },
  container: { what: 'Una app empaquetada con todo lo que necesita para ejecutarse, creada desde una imagen.', use: 'Funciona igual en un portátil y en producción, y arranca en segundos.', how: 'Ponlo dentro de un clúster o namespace. Conéctalo como un servicio.', examples: ['Contenedor Docker', 'Pod de Kubernetes', 'Tarea de ECS'] },
  worker: { what: 'Un proceso en segundo plano que hace trabajo lento o programado, no ligado a una petición.', use: 'Mantiene la app rápida: correos, informes y procesado de imágenes ocurren después, en segundo plano.', how: 'Conecta una cola o tópico a él con una conexión asíncrona (~>), y él a lo que actualiza.', examples: ['Envío de correos', 'Tarea cron', 'Consumidor de cola'] },
  server: { what: 'Una máquina completa, física o virtual, que gestionas tú.', use: 'Control total del sistema operativo; común en apps heredadas y hardware especial.', how: 'Úsalo donde ejecutas software directamente en un host. Agrupa varios en un grupo de autoescalado.', examples: ['Instancia EC2', 'VM de Compute Engine', 'Servidor físico'] },
  database: { what: 'Una base de datos relacional (SQL): datos en tablas con filas, columnas y relaciones.', use: 'El lugar seguro para datos importantes que deben ser coherentes, como pedidos y pagos.', how: 'Conecta el servicio que la posee. Etiqueta la conexión con lo que ocurre: «SELECT», «INSERT».', examples: ['PostgreSQL', 'MySQL', 'Amazon RDS / Aurora', 'SQL Server'] },
  nosql: { what: 'Una base de datos que guarda documentos o pares clave-valor en lugar de tablas estrictas.', use: 'Escala con facilidad y encaja con datos flexibles como catálogos, sesiones o perfiles.', how: 'Conecta el servicio o la función que la lee y escribe.', examples: ['MongoDB', 'DynamoDB', 'Cassandra', 'Firestore'] },
  cache: { what: 'Almacenamiento en memoria muy rápido que guarda copias de los datos que se leen a menudo.', use: 'Responde preguntas repetidas en microsegundos y protege a la base de datos de la carga.', how: 'Conecta el servicio a ella; en un flujo muestra un «fallo de caché» que sigue hasta la base de datos.', examples: ['Redis', 'Memcached', 'ElastiCache'] },
  storage: { what: 'Almacenamiento de objetos: un lugar para archivos de cualquier tamaño (imágenes, vídeos, copias) por clave.', use: 'Almacenamiento barato, prácticamente ilimitado y duradero, normalmente detrás de una CDN.', how: 'Conecta los servicios que suben archivos y la CDN que los sirve.', examples: ['Amazon S3', 'Google Cloud Storage', 'Azure Blob Storage'] },
  table: { what: 'Una tabla dentro de una base de datos, como «users» u «orders».', use: 'Muestra exactamente qué datos lee o cambia un paso; útil para explicar una consulta.', how: 'Pon las tablas dentro de un grupo con el nombre de la base de datos y conecta el código que las consulta.', examples: ['users', 'orders', 'order_items'] },
  file: { what: 'Un archivo o documento: una exportación CSV, un archivo de configuración, un PDF subido.', use: 'Hace visible cuando los datos viajan como archivo en lugar de por una API.', how: 'Conecta el programa que lo escribe y el que lo lee.', examples: ['informe.csv', 'config.yaml', 'factura.pdf'] },
  search: { what: 'Un índice de búsqueda pensado para buscar texto y filtrar muy rápido.', use: 'Permite buscar productos o registros por palabras, incluso con errores, mucho más rápido que una base de datos.', how: 'Aliméntalo desde la base de datos principal (a menudo con eventos) y conecta el servicio de búsqueda.', examples: ['Elasticsearch', 'OpenSearch', 'Algolia'] },
  queue: { what: 'Una fila de espera de mensajes: un lado añade trabajo y un worker lo toma después.', use: 'Desacopla partes del sistema y absorbe picos: no se pierde nada si el worker es lento o cae.', how: 'Productor ~> cola ~> worker, con conexiones asíncronas (~>).', examples: ['Amazon SQS', 'RabbitMQ', 'Azure Service Bus'] },
  topic: { what: 'Un canal de publicación/suscripción o stream: cada suscriptor recibe su copia de cada evento.', use: 'Un evento («PedidoRealizado») puede provocar muchas reacciones sin que el emisor las conozca.', how: 'Publicador ~> tópico, y luego reparte con conexiones asíncronas a cada consumidor.', examples: ['Apache Kafka', 'Amazon SNS / Kinesis', 'Google Pub/Sub', 'NATS'] },
  monitoring: { what: 'Recoge métricas, registros y trazas para ver cómo se comporta el sistema.', use: 'Te avisa cuando algo va mal (alertas) y ayuda a encontrar por qué.', how: 'Conecta los servicios a ella con conexiones discontinuas o asíncronas; normalmente no forma parte de los flujos principales.', examples: ['Prometheus + Grafana', 'Datadog', 'CloudWatch', 'OpenTelemetry'] },
  auth: { what: 'El proveedor de identidad: inicia la sesión de los usuarios y emite tokens que prueban quiénes son.', use: 'Centraliza el inicio de sesión, contraseñas y permisos para que todos los servicios confíen en el mismo token.', how: 'Conecta el cliente (para iniciar sesión) y el gateway o servicios (para verificar tokens).', examples: ['Auth0 / Okta', 'Amazon Cognito', 'Keycloak', 'Azure AD'] },
  kms: { what: 'Un servicio de gestión de claves o módulo de seguridad hardware que protege las claves de cifrado.', use: 'Las claves nunca salen en claro, así que los datos siguen a salvo aunque roben el almacenamiento.', how: 'Conecta la app que le pide cifrar, descifrar o crear claves de datos.', examples: ['AWS KMS', 'Azure Key Vault', 'Google Cloud KMS', 'HSM'] },
  certificate: { what: 'Un certificado digital o la autoridad (CA) que lo firma; prueba la identidad de un servidor.', use: 'Permite al navegador comprobar que habla de verdad con tu sitio antes de cifrar el tráfico (TLS).', how: 'Conecta el servidor que lo presenta y el cliente que lo verifica.', examples: ["Let's Encrypt", 'Certificado X.509', 'PKI interna'] },
  secret: { what: 'Un valor secreto: una contraseña, clave de API, clave privada o token.', use: 'Muestra dónde viven los valores sensibles y quién puede leerlos.', how: 'Guárdalo en un gestor de secretos y conecta solo los servicios que lo cargan.', examples: ['Clave privada', 'Contraseña de la base de datos', 'Entrada de AWS Secrets Manager'] },
  class: { what: 'Un plano en el código: define los datos (campos) y el comportamiento (métodos) de sus objetos.', use: 'Muestra las piezas de un programa y cómo dependen unas de otras o se llaman.', how: 'Conéctala a las interfaces que implementa y a las clases que usa. Pon las clases relacionadas en un grupo.', examples: ['OrderService', 'EmailNotifier', 'PaymentProcessor'] },
  interface: { what: 'Un contrato: una lista de métodos que las clases prometen implementar, sin el código.', use: 'Permite que el código dependa del «qué» y no del «cómo», para cambiar implementaciones (p. ej. en tests).', how: 'Apunta los llamadores a la interfaz y conéctala a cada clase que la implementa.', examples: ['PaymentGateway', 'Repository<T>', 'Comparable'] },
  object: { what: 'Una instancia concreta de una clase, que vive en memoria mientras el programa se ejecuta.', use: 'Muestra las cosas que existen en tiempo de ejecución, p. ej. «carrito #42» o el único logger compartido.', how: 'Nómbralo como «pedido: Pedido» y conecta los objetos que se envían mensajes.', examples: ['usuarioActual: Usuario', 'logger (singleton)', 'carrito #42'] },
  enum: { what: 'Un tipo con una lista fija de valores con nombre.', use: 'Hace explícitos los valores permitidos, p. ej. los posibles estados de un pedido.', how: 'Conéctalo a las clases o registros que lo usan.', examples: ['EstadoPedido { NUEVO, PAGADO, ENVIADO }', 'Rol { ADMIN, USUARIO }'] },
  method: { what: 'Una función o método: una acción que puede realizar un trozo de código.', use: 'Hace zoom en la cadena de llamadas: qué función llama a cuál, paso a paso.', how: 'Nómbralo con paréntesis, p. ej. «crearPedido()», y conecta las llamadas en orden.', examples: ['crearPedido()', 'validar(entrada)', 'manejarPeticion(req)'] },
  record: { what: 'Un objeto de datos simple (DTO, struct, entidad) que solo guarda campos, con poco comportamiento.', use: 'Muestra qué datos viajan entre partes del código o por una API.', how: 'Conecta el código que lo crea y el que lo consume.', examples: ['OrderDTO', 'PerfilUsuario', 'struct Punto { x, y }'] },
  module: { what: 'Una parte autónoma del código con una responsabilidad clara y una API pública.', use: 'Muestra la estructura de alto nivel de una aplicación y qué partes dependen de cuáles.', how: 'Conecta los módulos según sus dependencias; mantén las flechas en un solo sentido para evitar ciclos.', examples: ['módulo de autenticación', 'componente de facturación', 'capa de interfaz'] },
  package: { what: 'Una librería reutilizable instalada desde un gestor de paquetes.', use: 'Hace visibles las dependencias de terceros, importantes para la seguridad y las actualizaciones.', how: 'Conecta los módulos o clases que la importan.', examples: ['express (npm)', 'requests (pip)', 'Spring Boot'] },
  caller: { what: 'El código que usa un componente: el lado «cliente» de una llamada dentro de un programa.', use: 'Muestra el punto de partida de una historia a nivel de código, como main() o un controlador.', how: 'Ponlo a la izquierda y conéctalo a la interfaz o clase que llama.', examples: ['main()', 'Controlador', 'Test unitario'] },
  event: { what: 'Un mensaje que dice que algo ocurrió (evento) o pide algo (comando).', use: 'Hace visibles como pieza propia los datos que viajan entre productores y consumidores.', how: 'Productor -> evento -> manejadores, o úsalo como etiqueta de un paso en una cola o tópico.', examples: ['PedidoRealizado', 'UsuarioRegistrado', 'Comando EnviarCorreo'] },
  state: { what: 'Un estado de una máquina de estados, como «Pagado» o «Enviado».', use: 'Explica ciclos de vida: qué puede pasar después desde cada estado.', how: 'Conecta los estados con conexiones etiquetadas con el evento que los hace cambiar.', examples: ['Borrador', 'Pagado', 'Enviado', 'Cancelado'] },
  endpoint: { what: 'Una ruta de API que expone un servicio, como «POST /orders», o una URL de webhook.', use: 'Muestra exactamente qué operación llama un cliente, no solo qué servicio.', how: 'Pon los endpoints dentro del grupo del servicio y conecta el llamador a ellos.', examples: ['GET /items', 'POST /orders', 'Webhook de Stripe'] },
  external: { what: 'Un sistema gestionado por otros al que llamas por internet.', use: 'Señala dependencias que no controlas: sus caídas y límites te afectan.', how: 'Ponlo en el borde del diagrama y conecta el servicio que lo llama.', examples: ['Stripe', 'Twilio', 'SendGrid', 'Google Maps API'] },
  box: { what: 'Un elemento genérico para cualquier cosa que no tenga una forma específica.', use: 'Permite avanzar con el diagrama cuando nada encaja; puedes cambiar su tipo después.', how: 'Dale una etiqueta clara y un comentario que explique qué es.', examples: ['Sistema heredado', 'Proceso de un socio', 'Cualquier otra cosa'] },
};

export const TEMPLATE_CATEGORIES_ES: Record<TemplateCategory, string> = {
  Architecture: 'Arquitectura', 'Scaling & HA': 'Escalado y alta disponibilidad', Data: 'Datos', Messaging: 'Mensajería',
  Security: 'Seguridad', Cryptography: 'Criptografía', 'Design patterns': 'Patrones de diseño', 'Code & classes': 'Código y clases', DevOps: 'DevOps',
};

export const TEMPLATES_ES: Record<string, { name: string; description: string }> = {
  microservices: { name: 'Microservicios + API gateway', description: 'Clientes, gateway, autenticación, servicios de dominio con sus propios almacenes y un bus de eventos.' },
  'three-tier': { name: 'Web de 3 capas', description: 'DNS, balanceador, una capa de aplicación con autoescalado y una base de datos principal con réplicas de lectura.' },
  'event-driven': { name: 'Pipeline orientado a eventos', description: 'Los productores publican en Kafka; los consumidores reparten hacia analítica, búsqueda y almacenamiento.' },
  cqrs: { name: 'CQRS + event sourcing', description: 'Los comandos añaden eventos a un almacén; las proyecciones construyen modelos de lectura para las consultas.' },
  serverless: { name: 'CDN + API serverless', description: 'Web estática en una CDN respaldada por almacenamiento de objetos, con una API serverless detrás de un gateway.' },
  cicd: { name: 'Pipeline de CI/CD', description: 'Del push al despliegue: compilar, probar, escanear, publicar una imagen y desplegar en staging y producción.' },
  autoscaling: { name: 'Capa web con autoescalado', description: 'Las alarmas de CPU activan el autoescalador, que lanza una instancia nueva y la registra en el balanceador.' },
  'read-replica': { name: 'Principal + réplica de lectura', description: 'Las escrituras van a la principal y las lecturas a la réplica; replicación asíncrona por el WAL y failover automático.' },
  'multi-region': { name: 'Failover multirregión', description: 'Regiones activa y en espera tras un DNS con comprobaciones de salud, replicación entre regiones y copias de seguridad.' },
  'cache-aside': { name: 'Cache-aside (Redis)', description: 'Lectura con relleno en fallo, aciertos rápidos e invalidación de caché en las escrituras.' },
  sharding: { name: 'Sharding de base de datos', description: 'Un router usa un mapa de shards para enviar cada clave a su shard, o consulta todos y combina.' },
  saga: { name: 'Saga (orquestada)', description: 'Una transacción distribuida entre servicios, con acciones de compensación cuando falla un paso.' },
  oauth: { name: 'Login con OAuth 2.0 / OIDC', description: 'Código de autorización + PKCE y luego llamada a una API con un JWT verificado.' },
  kubernetes: { name: 'Ingress de Kubernetes + HPA', description: 'Ingress que enruta a servicios y pods, con un HorizontalPodAutoscaler que añade réplicas.' },
  'video-pipeline': { name: 'Subida y transcodificación de vídeo', description: 'Subidas prefirmadas, workers de transcodificación por eventos y streaming por CDN.' },
  'cdc-search': { name: 'Captura de cambios hacia búsqueda', description: 'Debezium envía los cambios de la base de datos por Kafka a un índice de Elasticsearch.' },
  chat: { name: 'Chat en tiempo real (WebSockets)', description: 'Servidores WebSocket con sesiones fijas reparten mensajes por pub/sub, con notificaciones push para usuarios desconectados.' },
  'blue-green': { name: 'Despliegue blue/green', description: 'Despliega v2 junto a v1, pruébala y luego cambia todo el tráfico en el router.' },
  'url-shortener': { name: 'Acortador de URLs (diseño de sistemas)', description: 'Rutas de escritura y lectura separadas, claves pregeneradas, caché de enlaces populares y analítica de clics.' },
  'tls-handshake': { name: 'Handshake de TLS 1.3', description: 'Cómo acuerdan claves un navegador y un servidor, y cómo el certificado prueba quién es el servidor.' },
  'envelope-encryption': { name: 'Cifrado de sobre (KMS)', description: 'Cifra los datos con una clave de un solo uso y protégela con una clave maestra que nunca sale del KMS.' },
  'e2e-messaging': { name: 'Chat cifrado de extremo a extremo', description: 'Las claves públicas se comparten en un directorio; el servidor de reenvío solo ve texto cifrado.' },
  'code-signing': { name: 'Firmas digitales (firma de código)', description: 'La CI firma un hash del artefacto con una clave privada; el destino lo verifica con la clave pública.' },
  'password-hashing': { name: 'Almacenar contraseñas (sal + hash)', description: 'Nunca guardes contraseñas: guarda un hash lento con sal (bcrypt/argon2) y compáralo al iniciar sesión.' },
  observer: { name: 'Observer', description: 'Un sujeto mantiene una lista de observadores y los avisa a todos cuando cambia su estado.' },
  strategy: { name: 'Strategy', description: 'Cambia un algoritmo en tiempo de ejecución: el contexto delega en la estrategia que tenga conectada.' },
  decorator: { name: 'Decorator', description: 'Envuelve un objeto en capas que añaden comportamiento (compresión, cifrado) sin cambiarlo.' },
  adapter: { name: 'Adapter', description: 'Haz que una API de terceros incompatible encaje con la interfaz que tu código ya espera.' },
  'chain-of-responsibility': { name: 'Cadena de responsabilidad', description: 'Una petición pasa por una cadena de manejadores (middleware); cualquiera puede detenerla.' },
  'circuit-breaker': { name: 'Circuit breaker', description: 'Deja de llamar a una dependencia que falla durante un tiempo y responde rápido con una alternativa.' },
  outbox: { name: 'Outbox transaccional', description: 'Escribe el cambio y el evento en una sola transacción; un relay publica los eventos de forma fiable.' },
  'request-in-code': { name: 'Una petición HTTP dentro del código', description: 'Sigue «POST /orders» desde la ruta por el controlador, el servicio y el repositorio hasta la tabla.' },
  'classes-objects': { name: 'Clases, objetos y enums', description: 'La diferencia entre una clase (plano), sus objetos (instancias), una interfaz y un enum.' },
  'order-state-machine': { name: 'Máquina de estados de un pedido', description: 'El ciclo de vida de un pedido: qué eventos lo mueven de un estado al siguiente.' },
};
