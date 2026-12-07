import type { HelpArticle } from "../types";
import { ASISTENTE_IA } from "./asistente-ia";
import { CORREOS } from "./correos";
import { CUENTA_Y_SUSCRIPCION } from "./cuenta-y-suscripcion";
import { EMPRESAS_Y_PERSONAS } from "./empresas-y-personas";
import { EQUIPO_Y_AJUSTES } from "./equipo-y-ajustes";
import { FACTURACION } from "./facturacion";
import { FIRMA_ELECTRONICA } from "./firma-electronica";
import { INFORMES } from "./informes";
import { INTEGRACIONES } from "./integraciones";
import { OPORTUNIDADES } from "./oportunidades";
import { PRIMEROS_PASOS } from "./primeros-pasos";
import { TAREAS_Y_ACTIVIDAD } from "./tareas-y-actividad";

/** Every help article, grouped by category in reading order. */
export const ARTICLES: HelpArticle[] = [
  ...PRIMEROS_PASOS,
  ...EMPRESAS_Y_PERSONAS,
  ...OPORTUNIDADES,
  ...TAREAS_Y_ACTIVIDAD,
  ...CORREOS,
  ...ASISTENTE_IA,
  ...FACTURACION,
  ...FIRMA_ELECTRONICA,
  ...INFORMES,
  ...INTEGRACIONES,
  ...EQUIPO_Y_AJUSTES,
  ...CUENTA_Y_SUSCRIPCION,
];
