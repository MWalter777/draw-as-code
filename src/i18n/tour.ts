import type { Locale } from './index';

/**
 * Guided-tour texts. Light markup: **bold**, [[key]] for keyboard keys, and a line
 * starting with "> " becomes a small tip under the text.
 */
export interface TourText { title: string; body: string; primary?: string; autoLabel?: string }
export type TourKey =
  | 'intro' | 'client' | 'service' | 'database' | 'connect1' | 'connect2' | 'label' | 'flow' | 'record'
  | 'play' | 'code' | 'share' | 'done';

export const TOUR: Record<Locale, Record<TourKey, TourText> & { shapeTitle: string; shapeBody: string; names: Record<'client' | 'service' | 'database', string> }> = {
  en: {
    shapeTitle: 'Add a {name}',
    shapeBody: 'Drag **{name}** from the Shapes panel onto the canvas, or just click it. {extra}',
    names: { client: 'Web client', service: 'Microservice', database: 'SQL database' },
    intro: { title: 'Build your first animated diagram', body: "In about two minutes you'll draw a **web app → API → database** architecture, connect it, and make a request travel through it. We'll start on a blank canvas; your current diagram stays saved under **Mine**.", primary: 'Start on a blank canvas' },
    client: { title: '', body: 'This is who sends the requests.' },
    service: { title: '', body: 'Put it to the right of the client.' },
    database: { title: '', body: 'This is where the API stores data.' },
    connect1: { title: 'Connect client → API', body: 'Hover the **Web client**: small dots appear on its sides. Drag from a dot onto the **Microservice** to draw an arrow.' },
    connect2: { title: 'Connect API → database', body: 'Same again: drag from the **Microservice** to the **SQL database**.' },
    label: { title: 'Label a connection', body: 'Click the arrow between the client and the API, then type a protocol such as **HTTPS** in the **Inspector** on the right and press Enter.' },
    flow: { title: 'Create a data flow', body: 'A **flow** is a script of steps that animates how a request moves. Open the **Flows** tab and press **New**.' },
    record: { title: 'Record the steps', body: 'Recording is on. Click the **client → API** arrow, then the **API → database** arrow.\n> Tip: [[Shift]]+click an arrow to add a reply travelling back.', autoLabel: 'Record a request + reply for me' },
    play: { title: 'Press Play', body: 'Watch the request travel through your system. Use the play bar at the bottom, or press [[Space]]. You can scrub, step and change the speed.' },
    code: { title: "It's also code", body: 'Everything you drew is plain text. Open the **Code** panel: edit a line and the canvas updates, or drag on the canvas and the code updates.' },
    share: { title: 'Share it', body: 'Open **Export** to download a PNG/SVG, or an animated **GIF** or **MP4** of your flow.' },
    done: { title: "You're all set! 🎉", body: 'You built an animated architecture diagram. Next, explore the **templates** (autoscaling, read replicas, sagas, Kubernetes…) or press [[Ctrl]]+[[K]] for every command.', primary: 'Browse templates' },
  },
  es: {
    shapeTitle: 'Añade «{name}»',
    shapeBody: 'Arrastra **{name}** desde el panel de Formas al lienzo, o simplemente haz clic. {extra}',
    names: { client: 'Cliente web', service: 'Microservicio', database: 'Base de datos SQL' },
    intro: { title: 'Crea tu primer diagrama animado', body: 'En unos dos minutos dibujarás una arquitectura **app web → API → base de datos**, la conectarás y harás que una petición viaje por ella. Empezaremos en un lienzo en blanco; tu diagrama actual queda guardado en **Míos**.', primary: 'Empezar en un lienzo en blanco' },
    client: { title: '', body: 'Es quien envía las peticiones.' },
    service: { title: '', body: 'Ponlo a la derecha del cliente.' },
    database: { title: '', body: 'Aquí es donde la API guarda los datos.' },
    connect1: { title: 'Conecta cliente → API', body: 'Pasa el ratón sobre el **Cliente web**: aparecen puntos en sus lados. Arrastra desde un punto hasta el **Microservicio** para dibujar una flecha.' },
    connect2: { title: 'Conecta API → base de datos', body: 'Otra vez: arrastra desde el **Microservicio** hasta la **Base de datos SQL**.' },
    label: { title: 'Etiqueta una conexión', body: 'Haz clic en la flecha entre el cliente y la API, escribe un protocolo como **HTTPS** en el **Inspector** de la derecha y pulsa Intro.' },
    flow: { title: 'Crea un flujo de datos', body: 'Un **flujo** es un guion de pasos que anima cómo se mueve una petición. Abre la pestaña **Flujos** y pulsa **Nuevo**.' },
    record: { title: 'Graba los pasos', body: 'La grabación está activa. Haz clic en la flecha **cliente → API** y luego en la flecha **API → base de datos**.\n> Consejo: [[Mayús]]+clic en una flecha añade una respuesta de vuelta.', autoLabel: 'Graba una petición y su respuesta por mí' },
    play: { title: 'Pulsa Reproducir', body: 'Mira cómo viaja la petición por tu sistema. Usa la barra de reproducción de abajo o pulsa [[Espacio]]. Puedes avanzar, ir paso a paso y cambiar la velocidad.' },
    code: { title: 'También es código', body: 'Todo lo que dibujaste es texto. Abre el panel **Código**: edita una línea y el lienzo se actualiza, o arrastra en el lienzo y el código se actualiza.' },
    share: { title: 'Compártelo', body: 'Abre **Exportar** para descargar un PNG/SVG, o un **GIF** o **MP4** animado de tu flujo.' },
    done: { title: '¡Todo listo! 🎉', body: 'Creaste un diagrama de arquitectura animado. Ahora explora las **plantillas** (autoescalado, réplicas de lectura, sagas, Kubernetes…) o pulsa [[Ctrl]]+[[K]] para ver todos los comandos.', primary: 'Ver plantillas' },
  },
};
