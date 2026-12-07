// The config of the app (`kb/config/environment`) in the guide tests. The app reads its config
// from a <meta> tag of its own index.html, and the guide has no such tag. The samples use only
// these values.
export default {
  modulePrefix: 'kb',
  environment: 'test',
  rootURL: '/',
  locationType: 'none',
  APP: {},
  benchdog: { live: false },
  kb: { devLogin: true },
}
