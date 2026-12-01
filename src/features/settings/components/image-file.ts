"use client";

/** Same limits as the server (`uploadImage` in ../actions.ts). */
export const IMAGE_ACCEPT = "image/png,image/jpeg,image/gif,image/webp";
const MAX_INPUT_BYTES = 5 * 1024 * 1024;
/** Server actions accept 1 MB bodies by default: anything larger is resized in the browser first. */
const MAX_UPLOAD_BYTES = 900 * 1024;
const MAX_SIDE = 512;

function loadImage(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode"));
    };
    img.src = url;
  });
}

/**
 * Validates an avatar/logo picked by the user and shrinks it (max 512 px, WebP) when it is too big
 * to send in a server action. Returns the file to upload or a user-facing error.
 */
export async function prepareImageUpload(file: File): Promise<{ file: File } | { error: string }> {
  if (!IMAGE_ACCEPT.split(",").includes(file.type)) return { error: "Formato no admitido. Usa PNG, JPG, GIF o WebP." };
  if (file.size > MAX_INPUT_BYTES) return { error: "La imagen no puede superar los 5 MB." };

  let img: HTMLImageElement;
  try {
    img = await loadImage(file);
  } catch {
    return { error: "No se pudo leer la imagen. Prueba con otro archivo." };
  }
  const big = Math.max(img.naturalWidth, img.naturalHeight) > MAX_SIDE;
  if (file.size <= MAX_UPLOAD_BYTES && (!big || file.type === "image/gif")) return { file };

  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
  if (!blob || blob.size > MAX_UPLOAD_BYTES) return { error: "La imagen es demasiado grande. Prueba con una más pequeña." };
  // Browsers without WebP encoding (Safari) fall back to PNG.
  const type = blob.type || "image/png";
  const name = `${file.name.replace(/\.[^.]+$/, "")}.${type === "image/webp" ? "webp" : "png"}`;
  return { file: new File([blob], name, { type }) };
}

/** Message for an upload whose server action threw (network error, body too large…). */
export const UPLOAD_FAILED = "No se pudo subir la imagen. Revisa tu conexión e inténtalo de nuevo.";
