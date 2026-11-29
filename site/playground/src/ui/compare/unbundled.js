function unbundled() {
  throw new Error('Not bundled in the playground compare view.');
}

export class LiveTokenizer {
  constructor() {
    unbundled();
  }
}

export const themes = {
  getTheme() {
    return undefined;
  },
};

export {
  unbundled as default,
  unbundled as createOnigurumaEngine,
  unbundled as codeToTokens,
  unbundled as isSupportedLanguage,
  unbundled as registerLanguages,
  unbundled as createTwoFilesPatch,
  unbundled as diffChars,
  unbundled as diffWordsWithSpace,
};
