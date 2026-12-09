import type { Locale } from './index';

/**
 * Terms of use and privacy policy, shared by the website and the mobile app.
 * Plain data (no markup) so both platforms can render it.
 *
 * DRAFT, NEEDS LEGAL REVIEW (version 2026-12-08.1, accounts, cloud storage and reports): written
 * without a lawyer. Before relying on it, have it reviewed (including El Salvador's
 * Ley para la Protección de Datos Personales, 2024, and its later reforms, plus GDPR if
 * EU/UK users are targeted) and fill in the operator's legal name, address and contact.
 * No company details are invented here on purpose.
 */
/** links: shown after the paragraphs; external ones open in a new tab. */
export interface LegalSection { h: string; p: string[]; links?: { label: string; href: string }[] }
export interface LegalDoc { title: string; updated: string; intro: string; sections: LegalSection[] }

export const LEGAL_VERSION = '2026-12-08.1';

export const TERMS: Record<Locale, LegalDoc> = {
  en: {
    title: 'Terms of use',
    updated: 'Last updated: 8 December 2026',
    intro: 'These terms govern your use of draw-as-code, including the website, the web studio, optional accounts with cloud storage, and the mobile app (together, the "Service"). By using the Service you agree to them. If you do not agree, do not use the Service.',
    sections: [
      { h: '1. What the Service is', p: ['draw-as-code is a tool to draw technical and architecture diagrams, describe them as text, animate how data moves through them and, with an account, combine them into reports. It is provided free of charge.'] },
      { h: '2. Your content', p: [
        'You keep all rights to the diagrams, reports, text and comments you create ("Your content"). We do not claim ownership of it.',
        'Without an account, your content is stored on your own device (in your browser, up to 5 diagrams, or in the app). Clearing your browser data or uninstalling the app deletes it.',
        'With an account, the diagrams and reports you save are stored on the Service\'s servers (see section 3). You give us only the permission we need to store, display and transmit your content to provide the Service: to you, to the collaborators you invite, and, for public projects and public reports, to anyone with the link.',
        'You are responsible for keeping copies of anything important. You must have the right to use anything you put in a diagram.',
      ] },
      { h: '3. Accounts and cloud storage', p: [
        'You can use the Service without an account. You may create one by signing in with Google or GitHub; we do not handle your password for those services. Accounts are personal: keep access to your sign-in account secure and tell the operator if you think someone else used yours.',
        'Free plan limits: up to 3 projects per account (the automatic "Default" project included); the Default project holds up to 5 diagrams and every other project up to 3; each diagram can be up to 2 MB of data. Each account can own up to 5 reports of up to 1 MB each. The Service refuses saves beyond these limits; it never deletes or shortens your content to make it fit. Limits may change; we will not remove content you already saved because of a change.',
        'Before your diagrams or reports are first saved to your account you are asked to accept these terms and the privacy policy. When they change in a way that matters, you are asked to accept them again before saving.',
      ] },
      { h: '4. Public projects, reports, collaborators and sharing', p: [
        'Each project is public or private, and its diagrams follow that setting. The Default project is always public: anyone who has the link can view (not edit) its diagrams, and they may be copied by viewers. Do not put secrets, personal data or confidential information in public projects. Moving diagrams from your browser into a public project makes them public; the Service asks for your confirmation first. When you copy a diagram from a private project, you choose where the copy goes; copying it into a public project makes the copy public.',
        'Private projects are visible only to you and the people you invite (up to 3 per project). Viewers can open the diagrams; editors can also change them and add new ones; only the owner can delete diagrams, manage people or delete the project. You are responsible for whom you invite.',
        'Reports are pages you write that can include copies of your diagrams. A copy is taken when you add the diagram and does not change when the original changes, unless you update it; a public report shows its copies to anyone with the link even if the original diagram is in a private project. Each report is public (anyone with the link can read it) or private (only you and up to 3 people you invite, as viewers or editors). Editors can change the content; only the owner can change who can read it, manage people or delete it.',
      ] },
      { h: '5. Saving, offline editing and data loss', p: [
        'When the Service\'s servers or your connection are unavailable, the studio lets you keep editing, but those changes are kept only in the open browser tab and are not saved anywhere else. Reloading or closing the tab, or your device or browser failing, before the connection returns and the changes are saved will lose them. The studio shows when changes are not saved.',
        'If the same diagram is changed in two places, the Service does not silently overwrite the newer version: it asks you which version to keep.',
        'We take reasonable care to keep stored data safe, but we do not guarantee that data will never be lost. Download copies of important diagrams.',
      ] },
      { h: '6. Optional features that use third parties', p: [
        'AI features: when you choose "Ask AI" or AI repository analysis, the text of your request and of your current diagram is sent, through the Service\'s server, to the AI provider you select (for example Anthropic or an OpenAI-compatible service), using the API key you provide or one configured by the operator. Your use of that provider is also subject to its own terms and policies.',
        'GitHub import: when you import a repository, the Service downloads public files from GitHub on your behalf. Only use repositories you are allowed to access.',
        'Share links: for a diagram saved in your account, the link points to the diagram on the Service, and the Service checks the project\'s visibility every time it is opened: a private diagram opens only for its owner and collaborators, signed in. For a diagram kept only in your browser, the link contains the whole diagram, compressed, inside the link itself: anyone who has it can open the diagram, and it cannot be revoked. Do not put secrets or personal data in diagrams you share.',
      ] },
      { h: '7. Acceptable use and community guidelines', p: [
        'Do not misuse the Service: do not try to break, overload or reverse-engineer its server routes, bypass limits or access controls, access other people\'s projects without permission, use it to attack other systems, or use it in a way that breaks the law.',
        'Do not store or publish content that is illegal, infringes the rights of others, contains malware or phishing, harasses or threatens people, exposes other people\'s personal data without permission, or sexually exploits minors. Public projects are visible to others: keep them suitable for a general technical audience.',
        'The operator may remove content or suspend accounts that break these rules, or when required by law. To report a public project, contact the operator (section 13) with its link.',
      ] },
      { h: '8. Templates and examples', p: ['The templates, element descriptions and examples are educational simplifications. They are not professional advice and may not fit your system. Check designs, especially security and cryptography designs, with a qualified professional before relying on them.'] },
      { h: '9. Open source and third-party software', p: ['The Service is built with open-source software whose licences continue to apply. Names of products and services shown in templates (such as AWS, Kafka or Redis) belong to their owners and are used only to describe them.'] },
      { h: '10. No warranty', p: ['The Service is provided "as is" and "as available", without warranties of any kind, express or implied, including fitness for a particular purpose, accuracy and availability. We do not guarantee that the Service will be uninterrupted, error-free, or that your content will never be lost.'] },
      { h: '11. Limitation of liability', p: ['To the maximum extent permitted by law, the operator of the Service will not be liable for any indirect, incidental, special or consequential damages, or for loss of data, profits or business, arising from your use of the Service. Nothing in these terms limits liability that cannot be limited by law, or your statutory rights as a consumer.'] },
      { h: '12. Changes, account deletion and termination', p: [
        'We may change or stop the Service, or update these terms. When the terms change we will update the date above and, for material changes, ask you to accept the new version in the studio and the app. If the cloud service is to be discontinued, we will try to give reasonable notice so you can download your diagrams.',
        'You can stop using the Service at any time. You can delete your account from the account menu in the studio: this deletes your account, your projects and their diagrams, and the reports you own. Diagrams you created in projects owned by other people stay in those projects. Guest diagrams can be deleted from your browser or the app settings.',
      ] },
      { h: '13. Contact', p: ['Questions about these terms can be sent to the operator of the Service through the contact details published where you obtained it.'] },
    ],
  },
  es: {
    title: 'Términos de uso',
    updated: 'Última actualización: 8 de diciembre de 2026',
    intro: 'Estos términos regulan el uso de draw-as-code, incluidos el sitio web, el estudio web, las cuentas opcionales con almacenamiento en la nube y la app móvil (en conjunto, el «Servicio»). Al usar el Servicio los aceptas. Si no estás de acuerdo, no uses el Servicio.',
    sections: [
      { h: '1. Qué es el Servicio', p: ['draw-as-code es una herramienta para dibujar diagramas técnicos y de arquitectura, describirlos como texto, animar cómo se mueven los datos por ellos y, con cuenta, reunirlos en reportes. Se ofrece de forma gratuita.'] },
      { h: '2. Tu contenido', p: [
        'Conservas todos los derechos sobre los diagramas, reportes, textos y comentarios que crees («Tu contenido»). No reclamamos su propiedad.',
        'Sin cuenta, tu contenido se guarda en tu propio dispositivo (en tu navegador, hasta 5 diagramas, o en la app). Borrar los datos del navegador o desinstalar la app lo elimina.',
        'Con cuenta, los diagramas y reportes que guardas se almacenan en los servidores del Servicio (ver sección 3). Nos das solo el permiso necesario para guardar, mostrar y transmitir tu contenido para prestar el Servicio: a ti, a los colaboradores que invites y, en los proyectos y reportes públicos, a cualquiera que tenga el enlace.',
        'Eres responsable de guardar copias de lo importante. Debes tener derecho a usar lo que incluyas en un diagrama.',
      ] },
      { h: '3. Cuentas y almacenamiento en la nube', p: [
        'Puedes usar el Servicio sin cuenta. Puedes crear una iniciando sesión con Google o GitHub; no gestionamos tu contraseña de esos servicios. Las cuentas son personales: mantén seguro el acceso a tu cuenta de inicio de sesión y avisa al operador si crees que otra persona usó la tuya.',
        'Límites del plan gratuito: hasta 3 proyectos por cuenta (incluido el proyecto automático «Default»); el proyecto Default admite hasta 5 diagramas y cada uno de los demás hasta 3; cada diagrama puede ocupar hasta 2 MB de datos. Cada cuenta puede tener hasta 5 reportes propios de hasta 1 MB cada uno. El Servicio rechaza los guardados que superen estos límites; nunca borra ni recorta tu contenido para que quepa. Los límites pueden cambiar; no eliminaremos contenido que ya guardaste por un cambio.',
        'Antes de que tus diagramas o reportes se guarden por primera vez en tu cuenta se te pide aceptar estos términos y la política de privacidad. Cuando cambien de forma relevante, se te pedirá aceptarlos de nuevo antes de guardar.',
      ] },
      { h: '4. Proyectos públicos, reportes, colaboradores y compartir', p: [
        'Cada proyecto es público o privado, y sus diagramas siguen esa configuración. El proyecto Default siempre es público: cualquiera que tenga el enlace puede ver (no editar) sus diagramas, y quien los vea puede copiarlos. No incluyas secretos, datos personales ni información confidencial en proyectos públicos. Mover diagramas de tu navegador a un proyecto público los hace públicos; el Servicio te pide confirmación antes. Cuando copias un diagrama de un proyecto privado, eliges dónde va la copia; copiarlo en un proyecto público hace pública la copia.',
        'Los proyectos privados solo son visibles para ti y las personas que invites (hasta 3 por proyecto). Los lectores pueden abrir los diagramas; los editores también pueden cambiarlos y crear nuevos; solo el propietario puede borrar diagramas, gestionar personas o eliminar el proyecto. Eres responsable de a quién invitas.',
        'Los reportes son páginas que escribes y que pueden incluir copias de tus diagramas. La copia se toma al añadir el diagrama y no cambia cuando cambia el original, salvo que la actualices; un reporte público muestra sus copias a cualquiera que tenga el enlace aunque el diagrama original esté en un proyecto privado. Cada reporte es público (cualquiera con el enlace puede leerlo) o privado (solo tú y hasta 3 personas que invites, como lectores o editores). Los editores pueden cambiar el contenido; solo el propietario puede cambiar quién lo lee, gestionar personas o eliminarlo.',
      ] },
      { h: '5. Guardado, edición sin conexión y pérdida de datos', p: [
        'Cuando los servidores del Servicio o tu conexión no están disponibles, el estudio te deja seguir editando, pero esos cambios se guardan solo en la pestaña abierta del navegador y en ningún otro sitio. Si recargas o cierras la pestaña, o tu dispositivo o navegador fallan, antes de que vuelva la conexión y se guarden, se perderán. El estudio indica cuándo hay cambios sin guardar.',
        'Si el mismo diagrama se cambia en dos sitios, el Servicio no sobrescribe en silencio la versión más reciente: te pregunta qué versión conservar.',
        'Ponemos un cuidado razonable en mantener seguros los datos guardados, pero no garantizamos que nunca se pierdan. Descarga copias de los diagramas importantes.',
      ] },
      { h: '6. Funciones opcionales que usan servicios de terceros', p: [
        'Funciones de IA: cuando eliges «Pedir a la IA» o el análisis de repositorios con IA, el texto de tu petición y de tu diagrama actual se envía, a través del servidor del Servicio, al proveedor de IA que elijas (por ejemplo Anthropic o un servicio compatible con OpenAI), usando la clave de API que proporciones o una configurada por el operador. El uso de ese proveedor también está sujeto a sus propios términos y políticas.',
        'Importación desde GitHub: cuando importas un repositorio, el Servicio descarga en tu nombre archivos públicos de GitHub. Usa solo repositorios a los que tengas permiso para acceder.',
        'Enlaces para compartir: para un diagrama guardado en tu cuenta, el enlace apunta al diagrama en el Servicio, que comprueba la visibilidad del proyecto cada vez que se abre: un diagrama privado solo se abre para su propietario y sus colaboradores, con sesión iniciada. Para un diagrama que solo está en tu navegador, el enlace contiene el diagrama completo, comprimido, dentro del propio enlace: cualquiera que lo tenga puede abrirlo y no se puede revocar. No incluyas secretos ni datos personales en los diagramas que compartas.',
      ] },
      { h: '7. Uso aceptable y normas de la comunidad', p: [
        'No hagas un mal uso del Servicio: no intentes romper, sobrecargar o aplicar ingeniería inversa a sus rutas de servidor, saltarte límites o controles de acceso, acceder a proyectos ajenos sin permiso, usarlo para atacar otros sistemas ni usarlo de forma contraria a la ley.',
        'No guardes ni publiques contenido ilegal, que infrinja derechos de terceros, que contenga software malicioso o phishing, que acose o amenace a personas, que exponga datos personales ajenos sin permiso o que explote sexualmente a menores. Los proyectos públicos son visibles para otras personas: mantenlos adecuados para un público técnico general.',
        'El operador puede retirar contenido o suspender cuentas que incumplan estas normas, o cuando lo exija la ley. Para denunciar un proyecto público, contacta con el operador (sección 13) indicando su enlace.',
      ] },
      { h: '8. Plantillas y ejemplos', p: ['Las plantillas, las descripciones de elementos y los ejemplos son simplificaciones educativas. No constituyen asesoramiento profesional y pueden no ajustarse a tu sistema. Revisa los diseños, sobre todo los de seguridad y criptografía, con un profesional cualificado antes de confiar en ellos.'] },
      { h: '9. Software libre y de terceros', p: ['El Servicio está construido con software de código abierto cuyas licencias siguen aplicándose. Los nombres de productos y servicios que aparecen en las plantillas (como AWS, Kafka o Redis) pertenecen a sus propietarios y solo se usan para describirlos.'] },
      { h: '10. Sin garantía', p: ['El Servicio se ofrece «tal cual» y «según disponibilidad», sin garantías de ningún tipo, expresas o implícitas, incluidas la idoneidad para un fin concreto, la exactitud y la disponibilidad. No garantizamos que el Servicio funcione sin interrupciones ni errores, ni que tu contenido nunca se pierda.'] },
      { h: '11. Limitación de responsabilidad', p: ['En la máxima medida permitida por la ley, el operador del Servicio no será responsable de daños indirectos, incidentales, especiales o consecuentes, ni de la pérdida de datos, beneficios o negocio derivados del uso del Servicio. Nada en estos términos limita la responsabilidad que la ley no permita limitar ni tus derechos legales como consumidor.'] },
      { h: '12. Cambios, eliminación de la cuenta y finalización', p: [
        'Podemos cambiar o dejar de ofrecer el Servicio, o actualizar estos términos. Cuando los términos cambien actualizaremos la fecha de arriba y, si el cambio es relevante, te pediremos aceptar la nueva versión en el estudio y en la app. Si el servicio en la nube fuera a cerrarse, intentaremos avisar con antelación razonable para que puedas descargar tus diagramas.',
        'Puedes dejar de usar el Servicio cuando quieras. Puedes eliminar tu cuenta desde el menú de cuenta del estudio: se eliminan tu cuenta, tus proyectos y sus diagramas, y los reportes de los que eres propietario. Los diagramas que creaste en proyectos de otras personas se quedan en esos proyectos. Los diagramas sin cuenta se borran desde tu navegador o desde los ajustes de la app.',
      ] },
      { h: '13. Contacto', p: ['Las preguntas sobre estos términos pueden enviarse al operador del Servicio a través de los datos de contacto publicados donde lo obtuviste.'] },
    ],
  },
};

export const PRIVACY: Record<Locale, LegalDoc> = {
  en: {
    title: 'Privacy policy',
    updated: 'Last updated: 8 December 2026',
    intro: 'draw-as-code is designed to collect as little personal data as possible. You can use it without an account. This policy explains what happens to your information when you use the website, the web studio (with or without an account) or the mobile app.',
    sections: [
      { h: 'Summary', p: ['Accounts are optional. Without one, your diagrams stay on your device. With one, we store your email address, name, sign-in provider and the diagrams and reports you save, to give you cloud storage and sharing. Anonymous visit counting (no analytics cookies unless you allow them). No ads on the website; the Android app shows them only if you turn them on. Diagram contents are never used for analytics or advertising.'] },
      { h: 'Accounts and cloud storage', p: [
        'When you sign in with Google or GitHub, that provider tells us your email address, your name and profile picture as you set them there, and an account identifier. We keep your email address, first and last name, which providers you linked, when the account was created and last signed in, and the version and date of the terms you accepted. We never receive your Google or GitHub password.',
        'We store the projects and diagrams you save, their names, sizes and change dates, who created and last changed each diagram, your collaborators and the email addresses you invite. Public projects (the Default project always is) can be viewed by anyone with the link; private ones only by you and your collaborators. Collaborators can see the diagrams of projects they belong to; the owner of a project can see the email addresses of its collaborators.',
        'Reports: we store each report\'s title, text, sections and footer, the copies of diagrams you add to it (with a reference to the original diagram), its size, version and change dates, whether it is public or private, and the people you invite to it (their email addresses and roles). Public reports can be read by anyone with the link; private ones only by you and the people you invite. The owner of a report can see the email addresses of its people.',
        'This data is stored with our database and authentication provider, Supabase, in the region chosen by the operator, and served through our hosting provider, Vercel. They process it on our behalf under their own terms. We use it only to provide the Service: to sign you in, keep your diagrams, share them as you choose, enforce the plan limits, keep the Service secure and answer your requests. We do not sell it or use it for advertising.',
        'Legal basis, where the law requires one: providing the Service you asked for (your account and diagrams), our legitimate interest in keeping it secure and working, and your consent for optional analytics cookies.',
        'While the Service is offline you can keep editing, but unsaved changes are kept only in memory in the open tab, never in your browser\'s storage, so they are lost if you close or reload it.',
      ] },
      { h: 'How long we keep data, and deleting it', p: [
        'Account data and saved diagrams are kept until you delete them or your account. Deleting a diagram, project or report removes it from the database at once. Deleting your account (account menu › "Delete account") removes your account, profile, projects, diagrams, the reports you own, memberships and invitations; diagrams you created in other people\'s projects stay there without your name. Encrypted database backups may still contain deleted data until they expire, normally within about 30 days, and are used only to restore the Service after a failure.',
        'Invitations expire after 14 days. Technical logs at our providers are kept for short periods under their policies.',
      ] },
      { h: 'Data stored on your device', p: [
        'Without an account: diagrams (up to 5 in the browser), your language and theme preferences, and (only if you tick "Remember the key") your AI API key are stored locally: in your browser (IndexedDB and local storage) or in the app\'s private storage on your phone.',
        'This data never leaves your device by itself. You can delete it at any time: in the browser by clearing site data, in the app from Settings › "Delete all my diagrams" or by uninstalling it. The app disables operating-system cloud backups of this data.',
      ] },
      { h: 'Data sent when you use optional features', p: [
        'Ask AI / AI repository analysis: your request text, your current diagram as text and, if you entered one, your API key are sent over an encrypted connection (HTTPS) to the Service\'s server route, which forwards them to the AI provider you chose and returns the answer. The server does not store them. The provider processes them under its own privacy policy.',
        'GitHub import: the repository address you enter is sent to the Service\'s server, which downloads public files from GitHub (api.github.com and raw.githubusercontent.com). GitHub may log those requests under its own policy.',
        'Feedback: when you press Send in the feedback form, the type (idea, bug, other), your message, the screenshot if you take one (only when you press the button and choose what to share), the email address if you give one, the page or screen you were on and your language are sent over HTTPS to the Service\'s server, which emails them to the operator through the email provider Resend. They are not stored in a database; the email stays in the operator\'s inbox until deleted. Your IP address is used only briefly, in memory, to limit how many messages can be sent. Do not include secrets or other people\'s personal data.',
        'Share links: for a diagram saved in your account, the link contains only the diagram\'s identifier; whoever opens it gets the diagram from our server only if its project is public or they are signed in as a collaborator. For a diagram kept only in your browser, the diagram is compressed into the link itself (after the "#"), so it is not sent to our server when someone opens it, and anyone you give the link to can read it.',
      ] },
      { h: 'Analytics', p: [
        'Vercel Web Analytics (from the company that hosts the Service) counts page views without cookies: it stores nothing on your device and identifies a visit only by a hash that changes every day. It receives the page address, referrer, browser type, device type and country.',
        'Google Analytics 4 counts visits and how the tools are used (for example "template opened", "diagram exported" or "share link copied"), so we can see which features help and which confuse. Events carry only categories and counts, such as the export format or the number of shapes in ranges; never the contents of your diagrams, your code, AI prompts, file names or anything you type. By default it runs in Google\'s consent mode without cookies: Google receives the page address, your browser type, an approximate location derived from your IP address and the event, but nothing is stored on your device. Only if you click "Allow cookies" does it set first-party cookies to recognise return visits. You can change your mind by clearing this site\'s data. Google processes this data under its own privacy policy (policies.google.com/privacy).',
        'Diagram and report contents are never sent to either service.',
      ] },
      { h: 'Server logs', p: ['Like any website, the hosting provider that serves the Service may keep short-lived technical logs (such as IP address, time and requested page) to operate and secure the service. They are not used to identify or profile you.'] },
      { h: 'Cookies', p: ['The Service itself does not use tracking cookies. If you sign in, strictly necessary cookies set by our authentication provider (named "sb-…") keep you signed in; they are removed when you sign out and are not used for tracking. Local storage is used only for the preferences and guest data described above. The website shows no ads. In the Android app, ads are off by default: if you choose "Show ads to support the project", the ad network serving them may receive your device and usage details under its own privacy policy. Turning ads off stops them.'] },
      { h: 'Children', p: ['The Service is a general-purpose technical tool and is not directed at children under 13 (or the minimum age in your country). It does not knowingly collect personal data from anyone.'] },
      { h: 'Security', p: ['Connections to the Service use HTTPS, the website sends strict security headers (including a Content Security Policy), the app blocks unencrypted network traffic, and API keys are never written to the server. No system is perfectly secure, so avoid putting secrets or personal data in diagrams.'] },
      { h: 'Your rights', p: [
        'Depending on where you live, you may have the right to access, correct, delete, object to or restrict the use of your personal data, to receive it in a portable format, and to withdraw consent. In El Salvador, the Personal Data Protection Law (Ley para la Protección de Datos Personales, 2024) recognises the rights of access, rectification, cancellation, opposition, portability, erasure ("olvido") and limitation; similar rights exist under laws such as the EU and UK GDPR.',
        'Without an account, these requests can be fulfilled directly on your device as described above. With an account, you can see and correct your diagrams in the studio, download them, and delete your projects or your whole account yourself. For anything else, contact the operator through the contact details published where you obtained the Service; we may need to confirm that the account is yours. You may also contact your local data-protection authority.',
      ] },
      { h: 'Changes', p: ['If this policy changes we will update the date above. For material changes, the studio and the app will ask you to review and accept it again before your diagrams are saved to your account.'] },
    ],
  },
  es: {
    title: 'Política de privacidad',
    updated: 'Última actualización: 8 de diciembre de 2026',
    intro: 'draw-as-code está diseñado para recopilar los mínimos datos personales posibles. Puedes usarlo sin cuenta. Esta política explica qué ocurre con tu información cuando usas el sitio web, el estudio web (con o sin cuenta) o la app móvil.',
    sections: [
      { h: 'Resumen', p: ['Las cuentas son opcionales. Sin cuenta, tus diagramas se quedan en tu dispositivo. Con cuenta, guardamos tu dirección de email, tu nombre, el proveedor con el que inicias sesión y los diagramas y reportes que guardas, para ofrecerte almacenamiento en la nube y la opción de compartir. Recuento anónimo de visitas (sin cookies de analítica salvo que las permitas). Sin anuncios en la web; la app de Android solo los muestra si los activas. El contenido de los diagramas nunca se usa para analítica ni publicidad.'] },
      { h: 'Cuentas y almacenamiento en la nube', p: [
        'Cuando inicias sesión con Google o GitHub, ese proveedor nos comunica tu dirección de email, tu nombre y foto de perfil tal como los tengas allí, y un identificador de cuenta. Guardamos tu email, nombre y apellidos, los proveedores que vinculaste, cuándo se creó la cuenta y cuándo iniciaste sesión por última vez, y la versión y fecha de los términos que aceptaste. Nunca recibimos tu contraseña de Google o GitHub.',
        'Guardamos los proyectos y diagramas que guardas, sus nombres, tamaños y fechas de cambio, quién creó y cambió por última vez cada diagrama, tus colaboradores y las direcciones de email que invitas. Los proyectos públicos (el proyecto Default siempre lo es) pueden verlos todos los que tengan el enlace; los privados, solo tú y tus colaboradores. Los colaboradores ven los diagramas de los proyectos a los que pertenecen; el propietario de un proyecto ve las direcciones de email de sus colaboradores.',
        'Reportes: guardamos el título, el texto, las secciones y el pie de cada reporte, las copias de los diagramas que le añades (con una referencia al diagrama original), su tamaño, versión y fechas de cambio, si es público o privado, y las personas que invitas (sus direcciones de email y sus roles). Los reportes públicos puede leerlos cualquiera que tenga el enlace; los privados, solo tú y las personas que invites. El propietario de un reporte ve las direcciones de email de sus personas.',
        'Estos datos se guardan en nuestro proveedor de base de datos y autenticación, Supabase, en la región elegida por el operador, y se sirven a través de nuestro proveedor de alojamiento, Vercel. Ellos los tratan por cuenta nuestra según sus propias condiciones. Solo los usamos para prestar el Servicio: iniciar tu sesión, guardar tus diagramas, compartirlos como elijas, aplicar los límites del plan, mantener el Servicio seguro y atender tus solicitudes. No los vendemos ni los usamos para publicidad.',
        'Base legal, donde la ley la exija: prestar el Servicio que pediste (tu cuenta y tus diagramas), nuestro interés legítimo en mantenerlo seguro y funcionando, y tu consentimiento para las cookies de analítica opcionales.',
        'Mientras el Servicio está sin conexión puedes seguir editando, pero los cambios sin guardar se mantienen solo en memoria en la pestaña abierta, nunca en el almacenamiento del navegador, así que se pierden si la cierras o la recargas.',
      ] },
      { h: 'Cuánto tiempo guardamos los datos y cómo borrarlos', p: [
        'Los datos de la cuenta y los diagramas guardados se conservan hasta que los borres o elimines tu cuenta. Borrar un diagrama, proyecto o reporte lo elimina de la base de datos en el acto. Eliminar tu cuenta (menú de cuenta › «Eliminar cuenta») elimina tu cuenta, perfil, proyectos, diagramas, los reportes de los que eres propietario, membresías e invitaciones; los diagramas que creaste en proyectos de otras personas se quedan allí sin tu nombre. Las copias de seguridad cifradas de la base de datos pueden contener datos borrados hasta que caducan, normalmente en unos 30 días, y solo se usan para restaurar el Servicio tras un fallo.',
        'Las invitaciones caducan a los 14 días. Los registros técnicos de nuestros proveedores se conservan durante periodos cortos según sus políticas.',
      ] },
      { h: 'Datos guardados en tu dispositivo', p: [
        'Sin cuenta: los diagramas (hasta 5 en el navegador), tus preferencias de idioma y tema y (solo si marcas «Recordar la clave») tu clave de API de IA se guardan localmente: en tu navegador (IndexedDB y almacenamiento local) o en el almacenamiento privado de la app en tu teléfono.',
        'Estos datos nunca salen de tu dispositivo por sí solos. Puedes borrarlos cuando quieras: en el navegador, borrando los datos del sitio; en la app, desde Ajustes › «Eliminar todos mis diagramas» o desinstalándola. La app desactiva las copias de seguridad en la nube del sistema operativo para estos datos.',
      ] },
      { h: 'Datos que se envían al usar funciones opcionales', p: [
        'Pedir a la IA / análisis de repositorios con IA: el texto de tu petición, tu diagrama actual como texto y, si la introdujiste, tu clave de API se envían por una conexión cifrada (HTTPS) a la ruta del servidor del Servicio, que los reenvía al proveedor de IA que elegiste y devuelve la respuesta. El servidor no los guarda. El proveedor los trata según su propia política de privacidad.',
        'Importación desde GitHub: la dirección del repositorio que introduces se envía al servidor del Servicio, que descarga archivos públicos de GitHub (api.github.com y raw.githubusercontent.com). GitHub puede registrar esas peticiones según su propia política.',
        'Opiniones: al pulsar Enviar en el formulario de opinión, el tipo (idea, error, otro), tu mensaje, la captura si haces una (solo cuando pulsas el botón y eliges qué compartir), el email si lo indicas, la página o pantalla en la que estabas y tu idioma se envían por HTTPS al servidor del Servicio, que los manda por email al responsable mediante el proveedor de email Resend. No se guardan en ninguna base de datos; el email permanece en el buzón del responsable hasta que se borra. Tu dirección IP se usa solo un momento, en memoria, para limitar cuántos mensajes se pueden enviar. No incluyas secretos ni datos personales de otras personas.',
        'Enlaces para compartir: para un diagrama guardado en tu cuenta, el enlace solo contiene el identificador del diagrama; quien lo abre recibe el diagrama de nuestro servidor solo si su proyecto es público o si ha iniciado sesión como colaborador. Para un diagrama que solo está en tu navegador, el diagrama se comprime dentro del propio enlace (después del «#»), así que no se envía a nuestro servidor cuando alguien lo abre, y cualquiera a quien des el enlace puede leerlo.',
      ] },
      { h: 'Analítica', p: [
        'Vercel Web Analytics (de la empresa que aloja el Servicio) cuenta las páginas vistas sin cookies: no guarda nada en tu dispositivo e identifica una visita solo con un hash que cambia cada día. Recibe la dirección de la página, la página de origen, el tipo de navegador, el tipo de dispositivo y el país.',
        'Google Analytics 4 cuenta visitas y cómo se usan las herramientas (por ejemplo «plantilla abierta», «diagrama exportado» o «enlace copiado»), para saber qué funciones ayudan y cuáles confunden. Los eventos solo llevan categorías y recuentos, como el formato de exportación o el número de formas por rangos; nunca el contenido de tus diagramas, tu código, las instrucciones a la IA, nombres de archivo ni nada que escribas. Por defecto funciona en el modo de consentimiento de Google sin cookies: Google recibe la dirección de la página, el tipo de navegador, una ubicación aproximada derivada de tu dirección IP y el evento, pero no se guarda nada en tu dispositivo. Solo si pulsas «Permitir cookies» se guardan cookies propias para reconocer visitas repetidas. Puedes cambiar de opinión borrando los datos de este sitio. Google trata estos datos según su propia política de privacidad (policies.google.com/privacy).',
        'El contenido de los diagramas y reportes nunca se envía a ninguno de los dos servicios.',
      ] },
      { h: 'Registros del servidor', p: ['Como cualquier sitio web, el proveedor de alojamiento que sirve el Servicio puede guardar registros técnicos de corta duración (como la dirección IP, la hora y la página solicitada) para operar y proteger el servicio. No se usan para identificarte ni crear perfiles.'] },
      { h: 'Cookies', p: ['El Servicio en sí no usa cookies de seguimiento. Si inicias sesión, nuestro proveedor de autenticación guarda cookies estrictamente necesarias (con nombre «sb-…») para mantener tu sesión; se eliminan al cerrar sesión y no se usan para seguimiento. El almacenamiento local se usa solo para las preferencias y los datos sin cuenta descritos arriba. La web no muestra anuncios. En la app de Android los anuncios están desactivados por defecto: si eliges «Mostrar anuncios para apoyar el proyecto», la red publicitaria que los sirve puede recibir datos de tu dispositivo y de uso según su propia política de privacidad. Al desactivarlos dejan de mostrarse.'] },
      { h: 'Menores', p: ['El Servicio es una herramienta técnica de uso general y no está dirigido a menores de 13 años (o de la edad mínima de tu país). No recopila datos personales de nadie de forma consciente.'] },
      { h: 'Seguridad', p: ['Las conexiones con el Servicio usan HTTPS, el sitio web envía cabeceras de seguridad estrictas (incluida una Content Security Policy), la app bloquea el tráfico de red sin cifrar y las claves de API nunca se guardan en el servidor. Ningún sistema es perfectamente seguro, así que evita incluir secretos o datos personales en los diagramas.'] },
      { h: 'Tus derechos', p: [
        'Según dónde vivas, puedes tener derecho a acceder a tus datos personales, rectificarlos, suprimirlos, oponerte a su uso o limitarlo, recibirlos en un formato portable y retirar tu consentimiento. En El Salvador, la Ley para la Protección de Datos Personales (2024) reconoce los derechos de acceso, rectificación, cancelación, oposición, portabilidad, olvido y limitación; existen derechos similares en normas como el RGPD de la UE y del Reino Unido.',
        'Sin cuenta, estas solicitudes pueden atenderse directamente en tu dispositivo como se explica arriba. Con cuenta, puedes ver y corregir tus diagramas en el estudio, descargarlos y eliminar tú mismo tus proyectos o toda tu cuenta. Para cualquier otra cosa, contacta con el operador mediante los datos de contacto publicados donde obtuviste el Servicio; puede que necesitemos confirmar que la cuenta es tuya. También puedes acudir a tu autoridad local de protección de datos.',
      ] },
      { h: 'Cambios', p: ['Si esta política cambia actualizaremos la fecha de arriba. Si el cambio es relevante, el estudio y la app te pedirán que la revises y la aceptes de nuevo antes de guardar diagramas en tu cuenta.'] },
    ],
  },
};

/** Hidden for now: the creator's name and link are left out of the About page and the homepage data. */
export const SHOW_CREATOR = false;
/** Hidden while the support/donation links are hidden (see SUPPORT_ENABLED in src/support/config.ts). */
const SHOW_DONATIONS = false;

/** About page (website only): what the project is, who runs it, how it is paid for, how to get in touch. */
export const ABOUT: Record<Locale, LegalDoc> = {
  en: {
    title: 'About draw-as-code',
    updated: '',
    intro: 'draw-as-code is a free tool to draw technical and architecture diagrams, write them as code, and animate how data moves through them, step by step. It runs in your browser and on Android; an optional free account saves your diagrams and reports and lets you share them with your team.',
    sections: [
      { h: 'Why it exists', p: [
        'Most architecture diagrams are static: boxes and arrows that hide the order in which things happen. Explaining a checkout, an OAuth login or a Kafka pipeline usually means pointing at a whiteboard and talking. draw-as-code turns that explanation into a flow you can play, pause and share.',
        'The same diagram is both a picture and plain text, so it can live next to the code, in a pull request or in documentation, and stay up to date.',
      ] },
      { h: 'What you can do with it', p: [
        'Draw on a canvas or write the diagram as code, with both views in sync. Start from 81 templates (system design, cloud, Kubernetes, BPMN, UML, ER, algorithms). Record flows by clicking, run steps in parallel, and export PNG, SVG, an animated GIF or MP4, or a link that opens the live diagram. Diagrams can also be generated with AI from a description or a GitHub repository.',
      ] },
      ...(SHOW_CREATOR ? [{ h: 'Who makes it', p: [
        'draw-as-code is an independent project designed, built and maintained by Walter Marroquin, a software engineer in San Salvador, El Salvador. There is no company, no investors and no sales team behind it.',
      ], links: [{ label: 'About the creator: waltermarroquin.com', href: 'https://waltermarroquin.com/projects/draw-as-code' }] }] : []),
      { h: 'How it is paid for', p: [
        `The tool is free and has no paid plan. ${SHOW_DONATIONS ? 'It is supported by voluntary donations. ' : ''}The website has no ads; the Android app has optional ads that are off by default and only appear if you turn them on. Without an account your diagrams stay in your browser; with a free account they are saved in your account so you can open them anywhere and share them.`,
      ] },
      { h: 'Contact', p: [
        'Use the Feedback button in the studio to report a bug, ask a question or suggest a feature; you can attach a screenshot. Every message is read.',
      ] },
    ],
  },
  es: {
    title: 'Acerca de draw-as-code',
    updated: '',
    intro: 'draw-as-code es una herramienta gratuita para dibujar diagramas técnicos y de arquitectura, escribirlos como código y animar cómo se mueven los datos por ellos, paso a paso. Funciona en el navegador y en Android; una cuenta gratuita y opcional guarda tus diagramas y reportes y te permite compartirlos con tu equipo.',
    sections: [
      { h: 'Por qué existe', p: [
        'La mayoría de los diagramas de arquitectura son estáticos: cajas y flechas que esconden el orden en que pasan las cosas. Explicar un pago, un inicio de sesión con OAuth o un pipeline de Kafka suele significar señalar una pizarra y hablar. draw-as-code convierte esa explicación en un flujo que puedes reproducir, pausar y compartir.',
        'El mismo diagrama es a la vez una imagen y texto plano, así que puede vivir junto al código, en un pull request o en la documentación, y mantenerse al día.',
      ] },
      { h: 'Qué puedes hacer', p: [
        'Dibuja en un lienzo o escribe el diagrama como código, con ambas vistas sincronizadas. Empieza desde 81 plantillas (diseño de sistemas, nube, Kubernetes, BPMN, UML, ER, algoritmos). Graba flujos con clics, ejecuta pasos en paralelo y exporta PNG, SVG, GIF animado o MP4, o un enlace que abre el diagrama en vivo. También se pueden generar diagramas con IA desde una descripción o un repositorio de GitHub.',
      ] },
      ...(SHOW_CREATOR ? [{ h: 'Quién lo hace', p: [
        'draw-as-code es un proyecto independiente diseñado, creado y mantenido por Walter Marroquin, ingeniero de software en San Salvador, El Salvador. No hay empresa, inversores ni equipo comercial detrás.',
      ], links: [{ label: 'Sobre el creador: waltermarroquin.com', href: 'https://waltermarroquin.com/projects/draw-as-code' }] }] : []),
      { h: 'Cómo se financia', p: [
        `La herramienta es gratuita y no tiene plan de pago. ${SHOW_DONATIONS ? 'Se sostiene con donaciones voluntarias. ' : ''}La web no tiene anuncios; la app de Android tiene anuncios opcionales, desactivados por defecto, que solo aparecen si los activas. Sin cuenta tus diagramas se quedan en tu navegador; con una cuenta gratuita se guardan en tu cuenta para abrirlos en cualquier sitio y compartirlos.`,
      ] },
      { h: 'Contacto', p: [
        'Usa el botón Opinión del estudio para avisar de un error, hacer una pregunta o proponer una función; puedes adjuntar una captura. Se leen todos los mensajes.',
      ] },
    ],
  },
};
