/**
 * Claude's structured answers refuse some JSON Schema limits (`maxItems`, `maxLength`, number ranges…) with a 400, where other services take them.
 * The format sent to Claude leaves them out; the platform checks the answer against the full schema afterwards, so the limits still hold.
 */
const UNSUPPORTED = new Set(['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf', 'minLength', 'maxLength', 'maxItems', 'uniqueItems', 'minContains', 'maxContains']);
/** Keys whose value is a map of schemas: its keys are names, never keywords. */
const SCHEMA_MAPS = new Set(['properties', '$defs', 'definitions', 'patternProperties']);
/** Keys whose value is a schema or a list of schemas. */
const SUBSCHEMAS = new Set(['items', 'additionalProperties', 'not', 'anyOf', 'oneOf', 'allOf', 'prefixItems']);

export function forClaude(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(forClaude);
  if (!schema || typeof schema !== 'object') return schema;
  const kept = Object.entries(schema).filter(([key, value]) => !UNSUPPORTED.has(key) && !(key === 'minItems' && Number(value) > 1));
  return Object.fromEntries(kept.map(([key, value]) => [key, converted(key, value)]));
}

function converted(key: string, value: unknown): unknown {
  if (SCHEMA_MAPS.has(key)) return mapOf(value);
  return SUBSCHEMAS.has(key) ? forClaude(value) : value;
}

function mapOf(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([name, schema]) => [name, forClaude(schema)]));
}
