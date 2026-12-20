// Picks the logo a kit's demo page shows. Load it with a plain <script src="../logo/pick.js"></script> before the page's
// own code; it sets window.LOGO_NAME and loads the logo's data (window.LOGO):
//   demo-logo.html                 the committed sample mark, ../sample/logo.js (an original made-up logo)
//   demo-logo.html?logo=<name>     ../logos/<name>/logo.js, made by: python3 scripts/logo_prep.py logo.svg kits/logos/<name>
//   demo-logo.html#<name>          the same as ?logo=<name>
// A page may also set window.LOGO_NAME before loading this file.
(function () {
  var q = new URLSearchParams(location.search).get('logo') || location.hash.slice(1).split('?')[0] || window.LOGO_NAME || '';
  q = q.replace(/[^a-z0-9_-]/gi, '');
  var src = q && q !== 'sample' ? '../logos/' + q + '/logo.js' : '../sample/logo.js';
  window.LOGO_NAME = q || 'sample';
  document.write('<script src="' + src + '"><\/script><script>if(!window.LOGO)console.error("no logo data: ' + src +
    ' did not load. Make it with: python3 scripts/logo_prep.py your-logo.svg kits/logos/' + window.LOGO_NAME + '")<\/script>');
})();
