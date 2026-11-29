export function createCompare(host) {
  const pre = document.createElement('pre');
  host.append(pre);
  return {
    update({ name, before, after }) {
      pre.textContent = name + '\n' + before.length + ' -> ' + after.length;
    },
    destroy() {
      pre.remove();
    },
  };
}
