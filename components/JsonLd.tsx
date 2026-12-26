import * as React from 'react';

/**
 * Turns a JSON-LD value into text that is safe inside a `<script>` element.
 *
 * A raw `<` in a title (for example `</script>`) would close the element early,
 * so every `<` becomes its JSON unicode escape. U+2028 and U+2029 are escaped
 * too: they are valid inside JSON strings but are line terminators in older
 * JavaScript parsers. The result is still plain JSON that parses back to the
 * original value.
 */
export function serializeJsonLd(value: unknown): string {
  const json = JSON.stringify(value);
  return (json === undefined ? 'null' : json)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Renders one JSON-LD document in the HTML the server sends. Nothing here is
 * client-only, so the same component works in server and client trees and
 * crawlers that never run JavaScript still read the structured data.
 */
export function JsonLd({ data }: { data: unknown }): React.ReactElement {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
