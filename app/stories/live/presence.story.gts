// Who reads the page or writes the note with you: the avatars (Dovetail `AvatarStack`), and who
// types (`Typing`). The margin of a page and a note show them.
import { createStoryProps } from '@jig-ts/ember'
import { AvatarStack, Typing } from '@dovetail-ts/ember'
import { Margin, roomOf } from '../support.gts'
import { ANA, BEN, CAL } from '../../fake/fixtures.ts'

const props = createStoryProps({
  benTypes: { type: 'boolean', label: 'Ben types', defaultValue: true },
  calTypes: { type: 'boolean', label: 'Cal types', defaultValue: false },
  calAway: { type: 'boolean', label: 'Cal is away', defaultValue: true },
})

const room = (benTypes: boolean, calTypes: boolean, calAway: boolean) =>
  roomOf(ANA, { user: BEN, typing: benTypes }, { user: CAL, typing: calTypes, away: calAway })

export const story = { name: 'Live/Presence', props, parameters: { order: 6 } }

export const template = <template>
  <Margin>
    {{#let (room props.benTypes props.calTypes props.calAway) as |presence|}}
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem">
        <h2 class="kb-margin-title">Comments</h2>
        <AvatarStack @presence={{presence}} @max={{4}} />
      </div>
      <Typing @presence={{presence}} class="kb-margin-typing" />
    {{/let}}
  </Margin>
</template>
