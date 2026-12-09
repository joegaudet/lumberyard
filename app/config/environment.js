'use strict'

module.exports = function (environment) {
  const ENV = {
    modulePrefix: 'kb',
    environment,
    rootURL: '/',
    locationType: 'history',
    EmberENV: {
      EXTEND_PROTOTYPES: false,
      FEATURES: {},
    },

    APP: {},

    // The app reads the flags from `GET /api/flags` (see app/services/flags.ts), not from the
    // Benchdog API. `live: false`: the server has no Benchdog stream.
    benchdog: { live: false },

    kb: {
      // The dev sign-in form shows only in development: the server answers `POST /auth/dev` only
      // when `KB_DEV_LOGIN=1`.
      devLogin: environment === 'development',
    },
  }

  // The demo of the site (vite-demo.mjs) is static files at /lumberyard/demo/: the routes go in
  // the hash, so a reload of a deep link loads the demo, not the 404 page of the site.
  if (process.env.LUMBERYARD_DEMO) {
    ENV.rootURL = '/lumberyard/demo/'
    ENV.locationType = 'hash'
  }

  if (environment === 'test') {
    ENV.locationType = 'none'
    ENV.APP.LOG_ACTIVE_GENERATION = false
    ENV.APP.LOG_VIEW_LOOKUPS = false
    ENV.APP.rootElement = '#ember-testing'
    ENV.APP.autoboot = false
    ENV.kb.devLogin = true
  }

  return ENV
}
