// On a laptop managed by the company (MDM), pages may only be sent pictures: a pasted screenshot is fine,
// a document is not. These are the pure parts; main/uploads.ts applies them.

// `profiles status -type enrollment` on macOS. "MDM enrollment: No" is the only unmanaged answer.
export function isMdmEnrolled(output: string): boolean {
  const line = /^\s*MDM enrollment:\s*(.+)$/im.exec(output);
  return !!line && /^yes/i.test(line[1].trim());
}

// macOS leaves the type empty for some pictures (HEIC from an iPhone), so the name counts too.
// Self-contained: it is also copied into web pages as source text.
export function isImageUpload(name: string, type: string): boolean {
  if (type) return /^image\//i.test(type) && !/svg/i.test(type); // SVG is a document that can carry script
  return /\.(png|jpe?g|gif|webp|bmp|heic|heif|avif|tiff?)$/i.test(name);
}
