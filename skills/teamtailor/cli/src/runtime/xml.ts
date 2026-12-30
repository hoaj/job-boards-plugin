// job-boards: XML answers (Personio's feed). parse5 drops CDATA, so XML Operations parse with fast-xml-parser instead.
import { XMLParser, XMLValidator } from "fast-xml-parser";

/**
 * The XML text as an object: values stay strings (ids keep their leading zeros), CDATA joins the text, entities are
 * decoded, and the tags `arrays` names (a tag name, or a dotted path from the root) are always lists. Undefined when the
 * text is no well-formed XML document.
 */
export function parseXml(text: string, arrays: string[] = []): unknown {
  if (!text.trim().startsWith("<") || XMLValidator.validate(text) !== true) return undefined;
  const parser = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: true,
    htmlEntities: true,
    isArray: (name, jpath) => arrays.includes(name) || arrays.includes(String(jpath)),
  });
  try {
    return parser.parse(text);
  } catch {
    return undefined;
  }
}
