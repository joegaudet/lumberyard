import EmberRouter from '@embroider/router'
import config from 'kb/config/environment'

export default class Router extends EmberRouter {
  location = config.locationType
  rootURL = config.rootURL
}

Router.map(function () {
  // A page id has slashes (`millwork/prd/2026-11-20-codegen`), so the segment is a wildcard.
  this.route('page', { path: '/p/*page_id' })
  this.route('comments')
  this.route('notes', function () {
    this.route('new')
    this.route('note', { path: '/:note_id' })
  })
  this.route('not-found', { path: '/*path' })
})
