import { StreamLanguage } from '@codemirror/language';

const clike = () => import('@codemirror/legacy-modes/mode/clike');
const javascript = () => import('@codemirror/legacy-modes/mode/javascript');

const MODES = {
  typescript: () => javascript().then(module => module.typescript),
  javascript: () => javascript().then(module => module.javascript),
  rust: () => import('@codemirror/legacy-modes/mode/rust').then(module => module.rust),
  julia: () => import('@codemirror/legacy-modes/mode/julia').then(module => module.julia),
  go: () => import('@codemirror/legacy-modes/mode/go').then(module => module.go),
  shell: () => import('@codemirror/legacy-modes/mode/shell').then(module => module.shell),
  c: () => clike().then(module => module.c),
  cpp: () => clike().then(module => module.cpp),
  java: () => clike().then(module => module.java),
};

export function loadLanguage(name) {
  const mode = MODES[name];
  if (!mode) return Promise.resolve(null);
  return mode().then(parser => StreamLanguage.define(parser), () => null);
}
