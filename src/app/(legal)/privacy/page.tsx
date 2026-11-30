import Link from "next/link";
import { LEGAL_EMAIL, LegalDoc, type LegalSection } from "../legal-doc";

export const metadata = {
  title: "Política de privacidad - NotiCRM",
  description: "Cómo trata NotiCRM los datos personales conforme al RGPD y la LOPDGDD.",
};

const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

const sections: LegalSection[] = [
  {
    id: "responsable",
    title: "Responsable del tratamiento",
    body: (
      <>
        <p>
          El responsable del tratamiento de los datos personales descritos en esta política es <strong>NotiCRM</strong>{" "}
          (en adelante, «NotiCRM» o «nosotros»), titular del servicio disponible en este sitio web.
        </p>
        <p>
          Para cualquier cuestión relacionada con la protección de datos, incluido el ejercicio de tus derechos, puedes
          escribirnos a {mail}.
        </p>
      </>
    ),
  },
  {
    id: "datos",
    title: "Qué datos tratamos",
    body: (
      <>
        <p>Dependiendo de cómo utilices NotiCRM, tratamos las siguientes categorías de datos:</p>
        <ul>
          <li>
            <strong>Datos de cuenta:</strong> nombre, email, contraseña (almacenada siempre cifrada mediante hash), foto
            de perfil opcional y los espacios de trabajo a los que perteneces.
          </li>
          <li>
            <strong>Datos de facturación:</strong> razón social, NIF/CIF, dirección fiscal y datos de suscripción. Los
            datos de tarjeta los gestiona directamente nuestro proveedor de pagos; NotiCRM no los almacena.
          </li>
          <li>
            <strong>Datos técnicos y de uso:</strong> dirección IP, tipo de navegador, fecha y hora de acceso y registros
            de actividad necesarios para la seguridad y el funcionamiento del servicio.
          </li>
          <li>
            <strong>Comunicaciones:</strong> los mensajes que nos envías al solicitar soporte o contactar con nosotros.
          </li>
          <li>
            <strong>Datos de clientes del CRM:</strong> la información que tú o tu equipo introducís en NotiCRM (contactos,
            empresas, oportunidades, presupuestos, facturas, notas, etc.). Respecto de estos datos actuamos como encargado
            del tratamiento (ver apartado 4).
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "finalidades",
    title: "Finalidades y bases jurídicas",
    body: (
      <ul>
        <li>
          <strong>Prestar el servicio</strong> (crear y gestionar tu cuenta, alojar tus datos, permitir la colaboración
          entre miembros del equipo y enviarte comunicaciones operativas como restablecimiento de contraseña o
          invitaciones). Base jurídica: ejecución del contrato (art. 6.1.b RGPD).
        </li>
        <li>
          <strong>Facturar y cobrar</strong> la suscripción y cumplir las obligaciones contables y fiscales. Base
          jurídica: ejecución del contrato y cumplimiento de obligaciones legales (art. 6.1.b y 6.1.c RGPD).
        </li>
        <li>
          <strong>Garantizar la seguridad</strong> del servicio, prevenir el fraude y los usos abusivos, y mejorar la
          plataforma mediante datos agregados. Base jurídica: interés legítimo (art. 6.1.f RGPD).
        </li>
        <li>
          <strong>Enviarte novedades del producto</strong> cuando lo hayas aceptado. Base jurídica: consentimiento
          (art. 6.1.a RGPD), que puedes retirar en cualquier momento desde el enlace incluido en cada comunicación.
        </li>
      </ul>
    ),
  },
  {
    id: "encargado",
    title: "NotiCRM como encargado del tratamiento",
    body: (
      <>
        <p>
          Los datos personales que el Cliente introduce en el CRM pertenecen al Cliente, que actúa como responsable del
          tratamiento. NotiCRM los trata únicamente por cuenta del Cliente, siguiendo sus instrucciones y con la única
          finalidad de prestar el servicio, conforme al artículo 28 del RGPD.
        </p>
        <p>
          NotiCRM no vende estos datos, no los utiliza para fines propios ni los comunica a terceros salvo a los
          subencargados necesarios para prestar el servicio o cuando lo exija la ley. Si necesitas un contrato de
          encargo del tratamiento firmado, solicítalo en {mail}.
        </p>
      </>
    ),
  },
  {
    id: "ia",
    title: "Funciones de inteligencia artificial",
    body: (
      <>
        <p>
          NotiCRM ofrece funciones opcionales de asistencia mediante IA. Solo se utilizan cuando un usuario las activa o
          las invoca. En ese momento, el contenido necesario para generar la respuesta (por ejemplo, el texto de la
          consulta y los registros del CRM relevantes) se envía al proveedor de IA que haya elegido el espacio de trabajo:
          Anthropic (Claude), OpenAI (ChatGPT) o Google (Gemini).
        </p>
        <p>
          Estos proveedores actúan como subencargados y tratan los datos conforme a sus condiciones contractuales para
          clientes de API, que no contemplan por defecto el uso de dichos datos para entrenar sus modelos. Las respuestas
          generadas por IA pueden contener errores y deben revisarse antes de utilizarse.
        </p>
      </>
    ),
  },
  {
    id: "destinatarios",
    title: "Destinatarios y subencargados",
    body: (
      <>
        <p>Para prestar el servicio contamos con proveedores que tratan datos por nuestra cuenta, en particular:</p>
        <ul>
          <li>Alojamiento, base de datos e infraestructura en la nube, con los datos de la plataforma almacenados en la Unión Europea.</li>
          <li>Envío de correo electrónico transaccional (verificaciones, invitaciones, recuperación de contraseña).</li>
          <li>Procesamiento de pagos y gestión de suscripciones.</li>
          <li>Proveedores de IA, solo si se utilizan las funciones descritas en el apartado 5.</li>
        </ul>
        <p>
          Todos ellos han suscrito las garantías exigidas por el artículo 28 del RGPD. Puedes solicitar la lista
          actualizada de subencargados en {mail}. Además, podremos comunicar datos a autoridades públicas cuando exista
          una obligación legal.
        </p>
      </>
    ),
  },
  {
    id: "transferencias",
    title: "Transferencias internacionales",
    body: (
      <p>
        Algunos proveedores pueden tratar datos fuera del Espacio Económico Europeo. En esos casos, la transferencia se
        realiza únicamente a países con una decisión de adecuación de la Comisión Europea (incluido el Marco de
        Privacidad de Datos UE-EE. UU. para entidades certificadas) o bajo las cláusulas contractuales tipo aprobadas
        por la Comisión, junto con las medidas complementarias que resulten necesarias.
      </p>
    ),
  },
  {
    id: "conservacion",
    title: "Plazos de conservación",
    body: (
      <ul>
        <li>Los datos de cuenta se conservan mientras la cuenta esté activa.</li>
        <li>
          Tras la cancelación, los datos del espacio de trabajo se mantienen durante 30 días para que puedas exportarlos y
          después se eliminan de forma segura, salvo las copias de seguridad, que se sobrescriben en ciclos periódicos.
        </li>
        <li>
          Los datos de facturación se conservan durante los plazos exigidos por la normativa mercantil y tributaria
          (con carácter general, hasta seis años).
        </li>
        <li>Los registros técnicos de seguridad se conservan durante un máximo de 12 meses.</li>
      </ul>
    ),
  },
  {
    id: "derechos",
    title: "Tus derechos",
    body: (
      <>
        <p>
          Puedes ejercer en cualquier momento tus derechos de <strong>acceso</strong>, <strong>rectificación</strong>,{" "}
          <strong>supresión</strong>, <strong>oposición</strong>, <strong>limitación del tratamiento</strong> y{" "}
          <strong>portabilidad</strong>, así como a no ser objeto de decisiones basadas únicamente en el tratamiento
          automatizado, escribiendo a {mail}. Podemos pedirte que acredites tu identidad para atender la solicitud.
        </p>
        <p>
          Si tus datos forman parte del CRM de uno de nuestros clientes, dirige tu solicitud a esa empresa; nosotros le
          ayudaremos a atenderla.
        </p>
        <p>
          Si consideras que no hemos tratado tus datos correctamente, puedes presentar una reclamación ante la Agencia
          Española de Protección de Datos (
          <a href="https://www.aepd.es" target="_blank" rel="noopener noreferrer">
            www.aepd.es
          </a>
          ).
        </p>
      </>
    ),
  },
  {
    id: "seguridad",
    title: "Seguridad",
    body: (
      <p>
        Aplicamos medidas técnicas y organizativas adecuadas al riesgo: cifrado de las comunicaciones (HTTPS), contraseñas
        almacenadas con hash, aislamiento de los datos de cada espacio de trabajo, control de accesos por roles y copias
        de seguridad periódicas. Si se produjera una violación de seguridad que afecte a datos personales, la
        notificaremos a la autoridad de control y, cuando proceda, a los afectados, en los plazos que marca el RGPD.
      </p>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <p>
        NotiCRM utiliza únicamente cookies técnicas estrictamente necesarias, como la cookie de sesión que mantiene tu
        inicio de sesión y las de protección frente a ataques CSRF. Estas cookies están exentas de consentimiento conforme
        al artículo 22.2 de la LSSI. No utilizamos cookies publicitarias ni de seguimiento de terceros. Si en el futuro
        incorporamos otras cookies, te pediremos tu consentimiento previamente.
      </p>
    ),
  },
  {
    id: "menores",
    title: "Menores de edad",
    body: (
      <p>
        NotiCRM es un servicio dirigido a profesionales y empresas. No está destinado a menores de 18 años y no
        recopilamos conscientemente datos de menores.
      </p>
    ),
  },
  {
    id: "cambios",
    title: "Cambios en esta política",
    body: (
      <p>
        Podemos actualizar esta política para reflejar cambios en el servicio o en la normativa. Publicaremos la nueva
        versión en esta página indicando la fecha de actualización y, si los cambios son relevantes, te lo comunicaremos
        por email o dentro de la aplicación. Consulta también nuestros <Link href="/terms">Términos de servicio</Link>.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalDoc
      eyebrow="Legal"
      title="Política de privacidad"
      updated="30 de noviembre de 2026"
      intro={
        <p>
          En NotiCRM nos tomamos en serio la privacidad. Esta política explica qué datos personales tratamos, con qué
          finalidad, durante cuánto tiempo y qué derechos tienes, de acuerdo con el Reglamento (UE) 2016/679 General de
          Protección de Datos (RGPD) y la Ley Orgánica 3/2018 de Protección de Datos Personales y garantía de los derechos
          digitales (LOPDGDD).
        </p>
      }
      sections={sections}
    />
  );
}
