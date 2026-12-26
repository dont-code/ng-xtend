const { withNativeFederation, fromPackageJson } = require('@angular-architects/native-federation/config');

module.exports = withNativeFederation({

  name: 'report-plugin',

  exposes: {
    './ReportViewerComponent': './projects/report/src/lib/report-viewer/report-viewer.component.ts',
    './Register': './projects/report/src/lib/register.ts'
  },

  shared: fromPackageJson({ singleton: true, strictVersion: true, requiredVersion: 'auto' })
    .patch(['@angular/animations', '@angular/common', '@angular/core', '@angular/forms', '@angular/platform-browser', '@angular/router', '@openng/optimus-ui'], { includeSecondaries: { keepAll: true } }),

  features: {
    ignoreUnusedDeps: true,
    denseExternals: true
  },
  skip: [
    'rxjs/ajax',
    'rxjs/fetch',
    'rxjs/testing',
    'rxjs/webSocket',
    'chart.js/auto',
    '@openng/optimus-ui/chart',
    '@openng/optimus-ui/editor',
    'primeicons'
  ]

});
