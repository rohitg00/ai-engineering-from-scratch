import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const CORE_IMPORT = 'import * as C from "../machine-import/core.mjs";';

const exportsOf = (source) => [...source.matchAll(/^export (?:const|function|let) ([A-Za-z_$][\w$]*)/gm)].map((match) => match[1]);

function inline(source, name) {
  return `const ${name} = (() => {\n${source.replace(/^export /gm, "")}\nreturn { ${exportsOf(source).join(", ")} };\n})();`;
}

export function importBundle(adapterFile) {
  const core = inline(readFileSync(join(HERE, "core.mjs"), "utf8"), "MIC");
  const adapterSource = readFileSync(adapterFile, "utf8");
  if (!adapterSource.includes(CORE_IMPORT)) throw new Error(`${adapterFile} must import the core as C`);
  const adapter = inline(adapterSource.replace(CORE_IMPORT, "const C = MIC;"), "MIA");
  const worker = `${core}\n${adapter}\nself.onmessage = (event) => {\n  try {\n    self.postMessage({ ok: true, value: MIA.parse(event.data) });\n  } catch (error) {\n    self.postMessage({ ok: false, message: error && error.name === "ImportError" ? error.message : "The input could not be read: " + String((error && error.message) || error).slice(0, 200) });\n  }\n};\n`;
  return {
    script: `${core}\n${adapter}\nconst MI_WORKER = ${JSON.stringify(worker)};\n${readFileSync(join(HERE, "ui.js"), "utf8")}`,
    css: readFileSync(join(HERE, "import.css"), "utf8"),
  };
}

export function sample(file, label, note) {
  return { label, note, name: file.split("/").pop(), text: readFileSync(file, "utf8") };
}
