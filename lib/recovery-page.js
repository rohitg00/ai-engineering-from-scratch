function escapeText(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

module.exports = function recoveryPage(title, detail, { certification = false } = {}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${escapeText(title)} - AI Engineering from Scratch</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=VT323&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/style.css?v=20261214a">
  <script>
    let theme;
    try { theme = localStorage.getItem('theme'); } catch (_) {}
    if (theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.dataset.theme = 'dark';
    }
  </script>
</head>
<body>
  <main class="container recovery-page">
    <a href="/" class="logo"><span class="logo-icon" aria-hidden="true"></span> AI / FROM SCRATCH</a>
    <h1>${escapeText(title)}</h1>
    <p>${escapeText(detail)}</p>
    <nav class="course-routes" aria-label="Recovery links">
      ${certification ? '<a href="/certifications.html">Certification paths</a>' : ''}
      <a href="/catalog">Course catalog</a>
      <a href="/sitemap.xml">Sitemap</a>
      <a href="/llms.txt">Agent curriculum index</a>
    </nav>
  </main>
</body>
</html>`;
};
