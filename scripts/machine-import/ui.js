function miMake(tag, attrs, text) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function miErrorText(error) {
  if (error && error.name === "ImportError") return error.message;
  return `The input could not be read: ${String((error && error.message) || error).slice(0, 200)}`;
}

function miRun(text, options) {
  const limit = options.timeoutMs || 10000;
  let worker = null;
  try {
    const url = URL.createObjectURL(new Blob([options.workerSource], { type: "text/javascript" }));
    worker = new Worker(url);
    URL.revokeObjectURL(url);
  } catch {
    worker = null;
  }
  if (!worker) {
    return new Promise((resolve, reject) => {
      try {
        resolve(options.parseHere(text));
      } catch (error) {
        reject(new Error(miErrorText(error)));
      }
    });
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new Error(`Reading took longer than ${Math.round(limit / 1000)} seconds and was stopped. Trim the file and try again.`));
    }, limit);
    worker.onmessage = (event) => {
      clearTimeout(timer);
      worker.terminate();
      const data = event.data || {};
      if (data.ok) resolve(data.value);
      else reject(new Error(String(data.message || "The input could not be read.")));
    };
    worker.onerror = (event) => {
      clearTimeout(timer);
      worker.terminate();
      event.preventDefault();
      reject(new Error("The reader stopped with an error. Check that the file is the expected format."));
    };
    worker.postMessage(text);
  });
}

function mountImport(options) {
  const id = options.id;
  const dialog = miMake("dialog", { class: "mi-dialog", "aria-labelledby": `${id}-title`, "aria-describedby": `${id}-intro` });
  const head = miMake("div", { class: "mi-head" });
  head.append(miMake("h2", { id: `${id}-title` }, options.title));
  const close = miMake("button", { type: "button", class: "mi-close", "aria-label": "Close" }, "×");
  head.append(close);
  const body = miMake("div", { class: "mi-body" });
  body.append(miMake("p", { id: `${id}-intro`, class: "mi-intro" }, options.intro));
  const formats = miMake("ul", { class: "mi-formats" });
  for (const line of options.formats) formats.append(miMake("li", {}, line));
  body.append(formats);
  const zone = miMake("div", { class: "mi-drop" });
  const fileLabel = miMake("label", { for: `${id}-file`, class: "mi-label" }, `Choose a file (up to ${Math.round(options.maxBytes / 1048576)} MB) or drop it here`);
  const file = miMake("input", { type: "file", id: `${id}-file`, accept: options.accept });
  zone.append(fileLabel, file);
  body.append(zone);
  const pasteLabel = miMake("label", { for: `${id}-paste`, class: "mi-label" }, "Or paste the text");
  const paste = miMake("textarea", { id: `${id}-paste`, rows: "6", spellcheck: "false", autocomplete: "off" });
  body.append(pasteLabel, paste);
  const sampleRow = miMake("div", { class: "mi-samples", role: "group", "aria-label": "Samples" });
  for (const sample of options.samples) {
    const button = miMake("button", { type: "button", class: "mi-sample" });
    button.append(miMake("strong", {}, sample.label), miMake("span", {}, sample.note));
    button.addEventListener("click", () => submit(sample.text, sample.name));
    sampleRow.append(button);
  }
  body.append(miMake("p", { class: "mi-label" }, "Or load a sample"), sampleRow);
  const status = miMake("p", { class: "mi-status", role: "status", "aria-live": "polite" });
  const error = miMake("p", { class: "mi-error", role: "alert" });
  error.hidden = true;
  body.append(status, error);
  body.append(miMake("p", { class: "mi-note" }, "Everything is read in this tab. Nothing is uploaded."));
  const foot = miMake("div", { class: "mi-foot" });
  const cancel = miMake("button", { type: "button", class: "mi-btn" }, "Cancel");
  const go = miMake("button", { type: "button", class: "mi-btn mi-btn--primary" }, "Load pasted text");
  foot.append(cancel, go);
  dialog.append(head, body, foot);
  document.body.append(dialog);
  let busy = false;

  const setError = (message) => {
    error.textContent = message || "";
    error.hidden = !message;
  };
  const setBusy = (on, message) => {
    busy = on;
    status.textContent = message || "";
    for (const node of dialog.querySelectorAll("button, input, textarea")) if (node !== close && node !== cancel) node.disabled = on;
  };
  async function submit(text, name) {
    if (busy) return;
    setError("");
    if (!text || !text.trim()) return setError("Nothing to load. Choose a file, paste text or load a sample.");
    if (text.length > options.maxBytes || new Blob([text]).size > options.maxBytes) return setError(`The input is larger than ${Math.round(options.maxBytes / 1048576)} MB. Trim it to one run and try again.`);
    setBusy(true, "Reading…");
    try {
      const value = await miRun(text, options);
      setBusy(false, "");
      dialog.close();
      options.onLoad(value, name || "pasted text");
    } catch (failure) {
      setBusy(false, "");
      setError(failure.message);
    }
  }
  async function readFile(picked) {
    if (!picked) return;
    if (picked.size > options.maxBytes) return setError(`${picked.name} is ${(picked.size / 1048576).toFixed(1)} MB, over the ${Math.round(options.maxBytes / 1048576)} MB limit. Trim it to one run.`);
    setBusy(true, `Opening ${picked.name}…`);
    let text = "";
    try {
      text = await picked.text();
    } catch {
      setBusy(false, "");
      return setError(`${picked.name} could not be opened.`);
    }
    setBusy(false, "");
    submit(text, picked.name);
  }
  file.addEventListener("change", () => {
    const picked = file.files && file.files[0];
    file.value = "";
    readFile(picked);
  });
  zone.addEventListener("dragover", (event) => {
    event.preventDefault();
    zone.classList.add("is-over");
  });
  zone.addEventListener("dragleave", () => zone.classList.remove("is-over"));
  zone.addEventListener("drop", (event) => {
    event.preventDefault();
    zone.classList.remove("is-over");
    readFile(event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]);
  });
  go.addEventListener("click", () => submit(paste.value, "pasted text"));
  close.addEventListener("click", () => dialog.close());
  cancel.addEventListener("click", () => dialog.close());
  options.trigger.addEventListener("click", () => {
    setError("");
    dialog.showModal();
  });
  return { dialog, submit };
}

function renderImportBanner(container, banner) {
  const box = miMake("div", { class: "mi-banner", role: "region", "aria-label": banner.heading });
  const top = miMake("div", { class: "mi-banner-head" });
  top.append(miMake("strong", {}, banner.heading));
  const exit = miMake("button", { type: "button", class: "mi-btn mi-btn--small" }, banner.exitLabel);
  exit.addEventListener("click", banner.onExit);
  top.append(exit);
  box.append(top);
  const facts = miMake("dl", { class: "mi-facts" });
  for (const [term, value] of banner.facts) {
    const row = miMake("div");
    row.append(miMake("dt", {}, term), miMake("dd", {}, value));
    facts.append(row);
  }
  box.append(facts);
  if (banner.warnings.length) {
    const list = miMake("ul", { class: "mi-warnings" });
    for (const warning of banner.warnings) list.append(miMake("li", {}, warning));
    box.append(list);
  }
  if (banner.note) box.append(miMake("p", { class: "mi-banner-note" }, banner.note));
  container.replaceChildren(box);
  container.hidden = false;
}

function clearImportBanner(container) {
  container.replaceChildren();
  container.hidden = true;
}

function renderTraceList(list, items, describe) {
  const rows = items.map((item) => {
    const row = miMake("li", { "data-type": item.type });
    for (const [className, text, em] of describe(item)) {
      const cell = miMake("span", { class: className }, text);
      if (em) cell.append(" ", miMake("em", {}, em));
      row.append(cell);
    }
    return row;
  });
  list.replaceChildren(...rows);
}
