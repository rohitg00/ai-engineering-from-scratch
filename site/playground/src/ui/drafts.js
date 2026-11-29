const PREFIX = 'aiefs:pg:v1:';

export function fingerprint(text) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return text.length.toString(36) + '-' + (hash >>> 0).toString(36);
}

function read(storage, key) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function write(storage, key, value) {
  if (!storage) return false;
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
    return true;
  } catch (_) {
    return false;
  }
}

export function createDraftStore(storage, lessonPath, now = () => Date.now()) {
  const key = name => PREFIX + 'draft:' + lessonPath + ':' + name;

  return {
    available: Boolean(storage),
    load(name, lessonText) {
      const saved = read(storage, key(name));
      if (!saved || typeof saved.t !== 'string') return null;
      if (saved.t === lessonText) {
        write(storage, key(name), null);
        return null;
      }
      return { text: saved.t, savedAt: saved.s || 0, upstreamChanged: saved.b !== fingerprint(lessonText) };
    },
    save(name, text, lessonText) {
      if (text === lessonText) return write(storage, key(name), null);
      return write(storage, key(name), { t: text, b: fingerprint(lessonText), s: now() });
    },
    rebase(name, text, lessonText) {
      return this.save(name, text, lessonText);
    },
    remove(name) {
      return write(storage, key(name), null);
    },
  };
}

export function createPreferences(storage) {
  const key = name => PREFIX + 'pref:' + name;
  return {
    get(name, fallback) {
      const saved = read(storage, key(name));
      return saved === null || saved === undefined ? fallback : saved;
    },
    set(name, value) {
      return write(storage, key(name), value);
    },
  };
}
