// FNV-1a 32-bit — small, dependency-free, deterministic across runtimes.
function fnv1a(str: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function ogETag(input: {
  template: string;
  locale: string;
  params: Record<string, string>;
}): string {
  const sortedParams = Object.keys(input.params)
    .sort()
    .map((k) => `${k}=${input.params[k]}`)
    .join("&");
  return `"${fnv1a(`${input.template}|${input.locale}|${sortedParams}`)}"`;
}
