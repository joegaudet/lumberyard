// The statecharts of the app (Switchyard): the mode of a thread card. Each state is a value of a
// State enum, and each event is a decorated method.
import { tracked } from '@glimmer/tracking'
import { Machine, State, transition } from '@switchyard-ts/core'

/** What a thread card shows: the comments, a reply form, an edit form, or a delete question. */
export class ThreadMode extends State {
  private declare readonly brand: never
  static Viewing = ThreadMode.of('viewing')
  static Replying = ThreadMode.of('replying')
  static Editing = ThreadMode.of('editing')
  static ConfirmingDelete = ThreadMode.of('confirming-delete')
}

const { Viewing, Replying, Editing, ConfirmingDelete } = ThreadMode

/**
 * The card of one thread. One form at a time: a reply, or the edit of one comment, or the
 * question before the delete of one comment. `commentId` is the comment of an edit or a delete.
 */
export class ThreadChart extends Machine<ThreadMode> {
  static states = ThreadMode

  @tracked commentId: string | null = null

  @transition({ from: [Viewing, Editing, ConfirmingDelete], to: Replying })
  reply(): void {
    this.commentId = null
  }

  @transition({ from: [Viewing, Replying, ConfirmingDelete, Editing], to: Editing })
  edit(commentId: string): void {
    this.commentId = commentId
  }

  @transition({ from: [Viewing, Replying, Editing], to: ConfirmingDelete })
  askDelete(commentId: string): void {
    this.commentId = commentId
  }

  /** Back to the comments: after a send, a cancel, or a delete. */
  @transition({ from: [Replying, Editing, ConfirmingDelete], to: Viewing })
  close(): void {
    this.commentId = null
  }

  /** True when the card edits the comment `id`. */
  isEditing(id: string): boolean {
    return this.matches(Editing) && this.commentId === id
  }

  /** True when the card asks about the delete of the comment `id`. */
  isConfirming(id: string): boolean {
    return this.matches(ConfirmingDelete) && this.commentId === id
  }
}
