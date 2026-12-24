const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const bloodKeywords =
  "as|assert|break|catch|const|continue|defer|derive|else|enum|fail|fails|fn|for|if|impl|import|in|is|let|linear|loop|match|move|mut|namespace|needs|priv|provide|pub|return|struct|test|true|false|try|view|while";

const grammars: Readonly<Record<string, RegExp>> = {
  blood: new RegExp(
    [
      String.raw`(?<comment>\/\/[^\n]*)`,
      String.raw`(?<string>"(?:\\.|[^"\\])*")`,
      String.raw`(?<number>\b(?:0x[\da-fA-F_]+|\d[\d_]*)(?:[iuf]\d+)?\b)`,
      String.raw`(?<keyword>\b(?:${bloodKeywords})\b)`,
      String.raw`(?<type>\b(?:[A-Z]\w*|[iuf](?:8|16|32|64)|bool|str)\b)`,
      String.raw`(?<call>\b[a-z_]\w*(?=\())`,
    ].join("|"),
    "g",
  ),
  sh: /(?<comment>(?<=^|\s)#[^\n]*)|(?<string>"[^"\n]*"|'[^'\n]*')|(?<keyword>(?<=^|\n|&& |\| )[\w-]+)/g,
};

const paint = (code: string, grammar: RegExp) => {
  let html = "";
  let end = 0;
  for (const match of code.matchAll(grammar)) {
    const kind = Object.entries(match.groups ?? {}).find(([, text]) => text !== undefined)?.[0];
    html += `${escape(code.slice(end, match.index))}<span class="tk-${kind}">${escape(match[0])}</span>`;
    end = match.index + match[0].length;
  }
  return html + escape(code.slice(end));
};

export const highlight = (code: string, language: string): string => {
  const source = code.replace(/\n$/, "");
  const grammar = grammars[language];
  const html = grammar === undefined ? escape(source) : paint(source, grammar);
  return `<div class="code" data-language="${escape(language)}"><button class="copy-code" type="button">copy</button><pre tabindex="0"><code>${html}</code></pre></div>`;
};
