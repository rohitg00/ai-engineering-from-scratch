const VERSION = '1';
const KEY = 'pg=';
const CHUNK = 0x8000;

export const MAX_SHARE_TEXT = 200000;
export const MAX_SHARE_LENGTH = 12000;

function toBase64Url(bytes) {
  let binary = '';
  for (let index = 0; index < bytes.length; index += CHUNK) binary += String.fromCharCode.apply(null, bytes.subarray(index, index + CHUNK));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text) {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  } catch (_) {
    return null;
  }
}

async function transform(bytes, stream, limit) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function decodeText(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (_) {
    return null;
  }
}

export async function encodeShare(name, text) {
  if (text.length > MAX_SHARE_TEXT) return null;
  const raw = new TextEncoder().encode(text);
  let kind = 'u';
  let body = raw;
  if (typeof CompressionStream === 'function') {
    try {
      const packed = await transform(raw, new CompressionStream('deflate-raw'), Infinity);
      if (packed && packed.length < raw.length) {
        kind = 'z';
        body = packed;
      }
    } catch (_) {}
  }
  const fragment = KEY + VERSION + '.' + toBase64Url(new TextEncoder().encode(name)) + '.' + kind + toBase64Url(body);
  return fragment.length > MAX_SHARE_LENGTH ? null : fragment;
}

export async function decodeShare(hash) {
  const fragment = String(hash || '').replace(/^#/, '');
  if (!fragment.startsWith(KEY) || fragment.length > MAX_SHARE_LENGTH) return null;
  const parts = fragment.slice(KEY.length).split('.');
  if (parts.length !== 3 || parts[0] !== VERSION || !parts[2]) return null;
  const kind = parts[2][0];
  if (kind !== 'u' && kind !== 'z') return null;
  const nameBytes = fromBase64Url(parts[1]);
  const body = fromBase64Url(parts[2].slice(1));
  if (!nameBytes || !body) return null;
  const name = decodeText(nameBytes);
  if (!name) return null;
  let bytes = body;
  if (kind === 'z') {
    if (typeof DecompressionStream !== 'function') return null;
    try {
      bytes = await transform(body, new DecompressionStream('deflate-raw'), MAX_SHARE_TEXT * 4);
    } catch (_) {
      return null;
    }
  }
  if (!bytes) return null;
  const text = decodeText(bytes);
  if (text === null || text.length > MAX_SHARE_TEXT) return null;
  return { name, text };
}
