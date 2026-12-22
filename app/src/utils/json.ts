const TOKENS = /"[^"\\]*(?:\\.[^"\\]*)*"|[{}[\],:]|[^\s{}[\],:"]+/g;

/**
 * Formats JSON like JSON.stringify(value, null, 2), or returns null if it is invalid.
 *
 * Only the whitespace between tokens changes. Going through JSON.parse and JSON.stringify would
 * round large numbers, rewrite literals such as 1.0 and drop duplicate keys.
 */
export function formatJson(text: string): string | null {
  try {
    JSON.parse(text);
  } catch {
    return null;
  }

  const tokens = text.match(TOKENS) ?? [];

  let depth = 0;
  let formatted = "";

  const newLine = () => "\n" + "  ".repeat(depth);

  tokens.forEach((token, index) => {
    switch (token) {
      case "{":
      case "[":
        depth++;
        formatted += token;
        if (!isClosing(tokens[index + 1])) formatted += newLine();
        break;
      case "}":
      case "]":
        depth--;
        if (!isOpening(tokens[index - 1])) formatted += newLine();
        formatted += token;
        break;
      case ",":
        formatted += token + newLine();
        break;
      case ":":
        formatted += ": ";
        break;
      default:
        formatted += token;
    }
  });

  return formatted;
}

const isOpening = (token: string) => token === "{" || token === "[";
const isClosing = (token: string) => token === "}" || token === "]";
