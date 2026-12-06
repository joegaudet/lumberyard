// The notifications of the user: Dovetail's inbox button opens Dovetail's inbox in a Joinery
// popover. The toasts come from `<ToastBridge>` in the application template.
import type { TOC } from '@ember/component/template-only'
import { Popover } from '@ember-joinery/ember'
import { Inbox, InboxButton } from '@dovetail-ts/notifications'
import type { NotificationInbox } from '@dovetail-ts/notifications'

const InboxMenu: TOC<{ Args: { inbox: NotificationInbox } }> = <template>
  <Popover @name='inbox' as |pop|>
    <InboxButton @inbox={{@inbox}} {{pop.trigger}} data-test-inbox-button />
    <pop.Content @side='bottom' @align='end' @sideOffset={{6}} class='kb-inbox' data-test-inbox>
      <pop.Title class='kb-visually-hidden'>Notifications</pop.Title>
      <Inbox @inbox={{@inbox}} />
    </pop.Content>
  </Popover>
</template>

export default InboxMenu
