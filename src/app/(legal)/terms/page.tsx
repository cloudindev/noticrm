import Link from "next/link";
import { LEGAL_EMAIL, LegalDoc, type LegalSection } from "../legal-doc";

export const metadata = {
  title: "Términos de servicio - NotiCRM",
  description: "Condiciones que regulan el uso de NotiCRM.",
};

const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

const sections: LegalSection[] = [
  {
    id: "objeto",
    title: "Objeto y aceptación",
    body: (
      <>
        <p>
          Estos Términos de servicio (los «Términos») regulan el acceso y uso de NotiCRM, un software de gestión de
          relaciones con clientes ofrecido como servicio en la nube (el «Servicio») por NotiCRM («nosotros»).
        </p>
        <p>
          Al crear una cuenta o utilizar el Servicio aceptas estos Términos. Si lo haces en nombre de una empresa u
          organización (el «Cliente»), declaras que tienes capacidad para obligarla. El Servicio está dirigido a
          profesionales y empresas; no está destinado a consumidores.
        </p>
      </>
    ),
  },
  {
    id: "cuenta",
    title: "Registro y cuenta",
    body: (
      <ul>
        <li>Debes facilitar información veraz y mantenerla actualizada.</li>
        <li>
          Eres responsable de mantener la confidencialidad de tus credenciales y de toda la actividad que se realice
          desde tu cuenta. Avísanos de inmediato en {mail} si sospechas de un uso no autorizado.
        </li>
        <li>
          Los administradores de un espacio de trabajo pueden invitar a otros usuarios, asignarles roles y revocar su
          acceso. El Cliente es responsable del uso que hagan del Servicio los usuarios que invite.
        </li>
      </ul>
    ),
  },
  {
    id: "prueba",
    title: "Prueba gratuita",
    body: (
      <p>
        Los nuevos espacios de trabajo disponen de un periodo de prueba gratuito de 14 días, sin necesidad de introducir
        una tarjeta. Al finalizar la prueba podrás contratar un plan de pago para seguir usando el Servicio. Si no lo
        haces, el acceso podrá limitarse, pero conservaremos tus datos durante al menos 30 días para que puedas
        contratar un plan o exportarlos.
      </p>
    ),
  },
  {
    id: "planes",
    title: "Planes, precios y pago",
    body: (
      <ul>
        <li>
          Los planes, sus límites y sus precios son los publicados en nuestra web en el momento de la contratación. Salvo
          que se indique lo contrario, los precios no incluyen el IVA ni otros impuestos aplicables.
        </li>
        <li>
          Las suscripciones se facturan por adelantado, mensual o anualmente, y se renuevan automáticamente por periodos
          iguales hasta que se cancelen.
        </li>
        <li>
          Puedes cancelar la suscripción en cualquier momento desde la configuración del espacio de trabajo. La
          cancelación surte efecto al final del periodo ya pagado y no da lugar a reembolsos parciales, salvo que la ley
          disponga otra cosa.
        </li>
        <li>
          Podemos modificar los precios con un preaviso mínimo de 30 días. Los nuevos precios se aplicarán a partir de la
          siguiente renovación.
        </li>
        <li>
          Si un pago no se puede completar, te lo notificaremos y podremos suspender el acceso de pago tras un plazo
          razonable para regularizarlo.
        </li>
      </ul>
    ),
  },
  {
    id: "uso",
    title: "Uso aceptable",
    body: (
      <>
        <p>Al utilizar el Servicio te comprometes a no:</p>
        <ul>
          <li>Infringir la ley ni derechos de terceros, incluida la normativa de protección de datos y de comunicaciones comerciales.</li>
          <li>Enviar spam o comunicaciones comerciales no solicitadas a través del Servicio.</li>
          <li>Subir contenido ilícito, malicioso o que contenga virus o código dañino.</li>
          <li>Intentar acceder sin autorización a otros espacios de trabajo, sistemas o datos.</li>
          <li>
            Realizar ingeniería inversa, revender el Servicio sin autorización o usarlo para desarrollar un producto
            competidor.
          </li>
          <li>Sobrecargar deliberadamente la infraestructura o eludir los límites de uso de tu plan.</li>
        </ul>
      </>
    ),
  },
  {
    id: "datos-cliente",
    title: "Datos del Cliente",
    body: (
      <>
        <p>
          Toda la información que el Cliente introduce en el Servicio (los «Datos del Cliente») le pertenece. Nos concedes
          únicamente la autorización necesaria para alojarlos, procesarlos y mostrarlos con el fin de prestar el Servicio.
        </p>
        <p>
          Respecto de los datos personales incluidos en los Datos del Cliente, el Cliente es el responsable del
          tratamiento y NotiCRM actúa como encargado, en los términos descritos en nuestra{" "}
          <Link href="/privacy">Política de privacidad</Link>. El Cliente garantiza que dispone de una base jurídica
          válida para tratar esos datos con el Servicio.
        </p>
        <p>
          Puedes exportar tus datos en cualquier momento. Tras la cancelación, los conservaremos durante 30 días para
          facilitar su exportación y después los eliminaremos.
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
          El Servicio incluye funciones opcionales basadas en modelos de IA de terceros (como Claude, ChatGPT o Gemini).
          Al usarlas, el contenido necesario se envía al proveedor seleccionado para generar la respuesta.
        </p>
        <p>
          Los resultados generados por IA pueden ser inexactos o incompletos. El Cliente es responsable de revisarlos
          antes de utilizarlos o enviarlos a terceros, y de las decisiones que tome en base a ellos.
        </p>
      </>
    ),
  },
  {
    id: "facturacion",
    title: "Herramientas de facturación",
    body: (
      <p>
        NotiCRM incluye herramientas para emitir presupuestos y facturas adaptadas a la normativa española. Estas
        herramientas facilitan el cumplimiento, pero el Cliente sigue siendo el único responsable del contenido de sus
        documentos, de la exactitud de sus datos fiscales y del cumplimiento de sus obligaciones tributarias y contables.
      </p>
    ),
  },
  {
    id: "disponibilidad",
    title: "Disponibilidad y soporte",
    body: (
      <p>
        Trabajamos para que el Servicio esté disponible de forma continua, pero no garantizamos que esté libre de
        interrupciones o errores. Podremos realizar tareas de mantenimiento, procurando avisar con antelación cuando
        puedan afectar a su uso. También podremos mejorar o modificar funcionalidades, sin reducir de forma sustancial
        las prestaciones esenciales del plan contratado durante el periodo en curso.
      </p>
    ),
  },
  {
    id: "propiedad",
    title: "Propiedad intelectual",
    body: (
      <p>
        El Servicio, su software, diseño, marcas y documentación son propiedad de NotiCRM o de sus licenciantes. Estos
        Términos te conceden un derecho de uso limitado, no exclusivo e intransferible mientras dure la suscripción, sin
        que suponga cesión alguna de derechos de propiedad intelectual. Si nos envías sugerencias, podremos utilizarlas
        libremente para mejorar el Servicio.
      </p>
    ),
  },
  {
    id: "confidencialidad",
    title: "Confidencialidad",
    body: (
      <p>
        Cada parte se compromete a proteger la información confidencial de la otra con, al menos, el mismo grado de
        diligencia que aplica a la suya propia, y a utilizarla solo para los fines de estos Términos. Esta obligación
        permanecerá vigente tras la finalización de la relación.
      </p>
    ),
  },
  {
    id: "responsabilidad",
    title: "Limitación de responsabilidad",
    body: (
      <>
        <p>
          En la máxima medida permitida por la ley, NotiCRM no será responsable de daños indirectos, lucro cesante,
          pérdida de negocio o de datos derivada de un uso inadecuado del Servicio. La responsabilidad total de NotiCRM
          frente al Cliente por cualquier reclamación relacionada con el Servicio se limita al importe pagado por el
          Cliente en los 12 meses anteriores al hecho que la origine.
        </p>
        <p>Estas limitaciones no se aplican en caso de dolo o negligencia grave, ni en los demás supuestos en los que la ley no permita limitar la responsabilidad.</p>
      </>
    ),
  },
  {
    id: "terminacion",
    title: "Suspensión y terminación",
    body: (
      <ul>
        <li>Puedes dejar de usar el Servicio y cancelar tu suscripción en cualquier momento.</li>
        <li>
          Podremos suspender o cancelar una cuenta si se incumplen gravemente estos Términos, si existe riesgo para la
          seguridad del Servicio o de terceros, o si lo exige la ley. Salvo urgencia, te avisaremos previamente y te
          daremos la oportunidad de corregir la situación.
        </li>
        <li>
          Tras la terminación dispondrás de 30 días para exportar tus datos, transcurridos los cuales podrán eliminarse
          definitivamente.
        </li>
      </ul>
    ),
  },
  {
    id: "cambios",
    title: "Modificaciones de los Términos",
    body: (
      <p>
        Podemos actualizar estos Términos. Si los cambios son relevantes, te avisaremos por email o en la aplicación con
        al menos 30 días de antelación. Si no estás de acuerdo, puedes cancelar la suscripción antes de que entren en
        vigor; seguir utilizando el Servicio después implica su aceptación.
      </p>
    ),
  },
  {
    id: "ley",
    title: "Ley aplicable y jurisdicción",
    body: (
      <p>
        Estos Términos se rigen por la legislación española. Para cualquier controversia, las partes se someten a los
        juzgados y tribunales que correspondan conforme a la normativa aplicable, sin perjuicio de las normas imperativas
        que pudieran resultar de aplicación.
      </p>
    ),
  },
  {
    id: "contacto",
    title: "Contacto",
    body: <p>Si tienes cualquier duda sobre estos Términos, escríbenos a {mail}.</p>,
  },
];

export default function TermsPage() {
  return (
    <LegalDoc
      eyebrow="Legal"
      title="Términos de servicio"
      updated="30 de noviembre de 2026"
      intro={
        <p>
          Gracias por elegir NotiCRM. Te pedimos que leas con atención estas condiciones: explican tus derechos y
          obligaciones al usar el Servicio, y las nuestras. Hemos intentado redactarlas de forma clara y directa.
        </p>
      }
      sections={sections}
    />
  );
}
