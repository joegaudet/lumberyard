// The signed-in user: the avatar, and a menu with the login and Sign out.
import Component from '@glimmer/component'
import { service } from '@ember/service'
import { Avatar, Button, DropdownMenu } from '@ember-joinery/ember'
import type SessionService from 'kb/services/session'

export default class UserMenu extends Component {
  @service declare session: SessionService

  get initials(): string {
    const name = this.session.user?.name || this.session.user?.login || '?'
    return name
      .split(/\s+/)
      .map(part => part.charAt(0))
      .join('')
      .slice(0, 2)
      .toUpperCase()
  }

  signOut = () => void this.session.signOut()

  <template>
    <DropdownMenu @name='user' as |m|>
      <Button @variant='ghost' @size='icon' data-test-user-menu {{m.trigger}}>
        <Avatar @size='sm' @src={{this.session.user.avatarUrl}} as |a|>
          <a.Image alt='' />
          <a.Fallback>{{this.initials}}</a.Fallback>
        </Avatar>
        {{! The name starts with the visible initials, for speech input (WCAG 2.5.3). }}
        <span class='kb-visually-hidden'>, account of {{this.session.user.name}}</span>
      </Button>
      <m.Content>
        <m.Label data-test-user-name>{{this.session.user.name}}
          <span class='kb-muted'>@{{this.session.user.login}}</span></m.Label>
        <m.Separator />
        <m.Item @onSelect={{this.signOut}} data-test-sign-out>Sign out</m.Item>
      </m.Content>
    </DropdownMenu>
  </template>
}
