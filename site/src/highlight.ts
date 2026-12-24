const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const bloodKeywords =
  "as|assert|break|catch|const|continue|defer|derive|else|enum|fail|fails|fn|for|if|impl|import|in|is|let|linear|loop|match|move|mut|namespace|needs|priv|provide|pub|return|struct|test|true|false|try|view|while";

const blood = new RegExp(
  [
    String.raw`(?<comment>\/\/[^\n]*)`,
    String.raw`(?<string>"(?:\\.|[^"\\])*")`,
    String.raw`(?<number>\b(?:0x[\da-fA-F_]+|\d[\d_]*)(?:[iuf]\d+)?\b)`,
    String.raw`(?<keyword>\b(?:${bloodKeywords})\b)`,
    String.raw`(?<type>\b(?:[A-Z]\w*|[iuf](?:8|16|32|64)|bool|str)\b)`,
    String.raw`(?<call>\b[a-z_]\w*(?=\())`,
  ].join("|"),
  "g",
);

const paint = (code: string, marked: string | undefined) => {
  let html = "";
  let end = 0;
  const plain = (text: string) => (marked === undefined ? escape(text) : escape(text).replaceAll(new RegExp(`\\b${marked}\\b`, "g"), "<mark>$&</mark>"));
  for (const match of code.matchAll(blood)) {
    const kind = Object.entries(match.groups ?? {}).find(([, text]) => text !== undefined)?.[0];
    html += `${plain(code.slice(end, match.index))}<span class="tk-${kind}">${escape(match[0])}</span>`;
    end = match.index + match[0].length;
  }
  return html + plain(code.slice(end));
};

/** `mark=name` after the language stamps each use of that name. */
export const highlight = (code: string, language: string, meta: string): string => {
  const source = code.replace(/\n$/, "");
  const html = language === "blood" ? paint(source, /mark=(\w+)/.exec(meta)?.[1]) : escape(source);
  return `<div class="code" data-language="${escape(language)}"><button class="copy-code" type="button">copy</button><pre tabindex="0"><code>${html}</code></pre></div>`;
};
