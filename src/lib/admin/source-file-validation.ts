export const MAX_SOURCE_PDF_BYTES = 50 * 1024 * 1024;

export function hasPdfSignature(bytes: Uint8Array) {
  const signature = [0x25, 0x50, 0x44, 0x46, 0x2d];
  const sampleLength = Math.min(bytes.length, 1024);
  for (let offset = 0; offset <= sampleLength - signature.length; offset += 1) {
    if (signature.every((byte, index) => bytes[offset + index] === byte)) {
      return true;
    }
  }
  return false;
}
