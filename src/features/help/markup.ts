// Inline markup used in help articles (see types.ts):
// «UI label» | **bold** | [[key]] | [text](href)
export const TOKEN = /«([^»]+)»|\*\*([^*]+)\*\*|\[\[([^\]]+)\]\]|\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Plain-text version of a marked-up string (meta descriptions, JSON-LD, search index). */
export function plainText(text: string) {
  return text.replace(TOKEN, (_m, ui, bold, kbd, linkText) => ui ?? bold ?? kbd ?? linkText ?? "");
}
