// The comment composer (Formwright): the body is 1 to 10000 characters. Send it empty to see the
// error.
import { createStoryActions, createStoryProps } from '@jig-ts/ember'
import CommentComposer from 'kb/components/comment-composer'
import { Margin } from '../support.gts'

const props = createStoryProps({
  label: { type: 'string', label: 'Label', defaultValue: 'Comment' },
  submitLabel: { type: 'string', label: 'Button', defaultValue: 'Comment' },
  placeholder: { type: 'string', label: 'Placeholder', defaultValue: 'Write a comment' },
})

const actions = createStoryActions({
  onSubmit: (body: string) => `sent: ${body}`,
  onCancel: () => 'cancelled',
})

export const story = { name: 'Comments/Composer', props, actions, parameters: { order: 1 } }

export const template = <template>
  <Margin>
    <CommentComposer
      @name='story-composer'
      @label={{props.label}}
      @submitLabel={{props.submitLabel}}
      @placeholder={{props.placeholder}}
      @onSubmit={{actions.onSubmit}}
      @onCancel={{actions.onCancel}}
    />
  </Margin>
</template>
