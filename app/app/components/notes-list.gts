// The notes, in a Lattice grid (title, project, status, owner, age, publish) or on a Lattice board
// by status, where a card moves to another status. The filters (status and text) are over both.
// The list is live: it loads `GET /api/documents`, and the `kb` room sends each change of a note.
import Component from '@glimmer/component'
import type Owner from '@ember/owner'
import { tracked } from '@glimmer/tracking'
import { service } from '@ember/service'
import { LinkTo } from '@ember/routing'
import { on } from '@ember/modifier'
import { array, fn, hash } from '@ember/helper'
import type RouterService from '@ember/routing/router-service'
import { Badge, Button, Empty, Input, Label, NativeSelect } from '@ember-joinery/ember'
import { LatticeBoard, LatticeGrid } from '@ember-lattice/ember'
import type { GridRow } from '@ember-lattice/ember'
import type { DovetailService } from '@dovetail-ts/ember'
import { DocumentStatus, PublishState } from 'kb/lib/enums'
import { kbRoom, nameOf, noteFields } from 'kb/lib/records'
import { timeAgo } from 'kb/lib/time'
import type KbService from 'kb/services/kb'
import type NotesService from 'kb/services/notes'
import { STATUSES } from './note-form.gts'

/** One row of the grid, and one card of the board: one note. */
export interface NoteRow {
  id: string
  title: string
  project: string
  status: DocumentStatus
  owner: string
  /** ISO 8601. It sorts as the time. */
  updatedAt: string
  publish: PublishState
}

export type NotesView = 'table' | 'board'

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  ...STATUSES.map(status => ({ value: status.value, label: status.label })),
]

const LANES: readonly string[] = STATUSES.map(status => status.value)

export default class NotesList extends Component {
  @service declare dovetail: DovetailService
  @service declare kb: KbService
  @service declare notes: NotesService
  @service declare router: RouterService

  @tracked view: NotesView = 'table'
  @tracked statusFilter = 'all'
  @tracked query = ''
  @tracked loading = true
  @tracked error: string | null = null
  /** The error of the last move on the board. */
  @tracked moveError: string | null = null

  constructor(owner: Owner, args: object) {
    super(owner, args)
    this.dovetail.subscribe(this, kbRoom())
    void this.load()
  }

  async load(): Promise<void> {
    this.loading = true
    this.error = null
    try {
      await this.notes.load()
    } catch (error) {
      this.error = error instanceof Error ? error.message : String(error)
    } finally {
      this.loading = false
    }
  }

  get allRows(): NoteRow[] {
    return this.notes.all.map(note => ({
      id: note.id,
      title: note.title,
      project: this.kb.project(note.project)?.name ?? note.project,
      status: note.status ?? DocumentStatus.Draft,
      owner: nameOf(note.owner),
      updatedAt: note.updatedAt ?? '',
      publish: note.publish?.state ?? PublishState.None,
    }))
  }

  get rows(): NoteRow[] {
    const words = this.query.trim().toLowerCase()
    return this.allRows.filter(row => {
      if (this.statusFilter !== 'all' && row.status.value !== this.statusFilter) return false
      if (!words) return true
      return [row.title, row.project, row.owner].some(text => text.toLowerCase().includes(words))
    })
  }

  get count(): string {
    const n = this.rows.length
    return n === 1 ? '1 note' : `${n} notes`
  }

  get isTable(): boolean {
    return this.view === 'table'
  }

  get isBoard(): boolean {
    return this.view === 'board'
  }

  show = (view: NotesView): void => {
    this.view = view
  }

  setStatus = (value: string): void => {
    this.statusFilter = value
  }

  setQuery = (value: string): void => {
    this.query = value
  }

  rowId = (row: NoteRow): string => row.id

  open = ({ row }: { row: GridRow }): void => {
    void this.router.transitionTo('notes.note', row.id)
  }

  ago = (iso: unknown): string => timeAgo(typeof iso === 'string' ? iso : undefined)

  laneOf = (row: NoteRow): string => row.status.value

  laneLabel = (lane: string): string => DocumentStatus.valueFor(lane)?.label ?? lane

  /** A card that moves to another lane: the note gets that status. */
  move = async (row: NoteRow, toLane: string): Promise<void> => {
    this.moveError = null
    const note = this.notes.note(row.id)
    if (!note || note.status?.value === toLane) return
    try {
      await this.notes.save(note, { ...noteFields(note), status: toLane })
    } catch (error) {
      this.moveError = error instanceof Error ? error.message : String(error)
      throw error
    }
  }

  <template>
    <section class='kb-notes' data-test-notes-list>
      <div class='kb-filters' role='search'>
        <div class='kb-filter'>
          <Label for='kb-notes-status'>Status</Label>
          <NativeSelect
            id='kb-notes-status'
            @size='sm'
            @name='status'
            @value={{this.statusFilter}}
            @onValueChange={{this.setStatus}}
            data-test-notes-status
            as |s|
          >
            {{#each STATUS_FILTERS as |filter|}}
              <s.Option @value={{filter.value}}>{{filter.label}}</s.Option>
            {{/each}}
          </NativeSelect>
        </div>
        <div class='kb-filter kb-filter--grow'>
          <Label for='kb-notes-query'>Filter</Label>
          <Input
            id='kb-notes-query'
            type='search'
            placeholder='Title, project or owner'
            @value={{this.query}}
            @onValueChange={{this.setQuery}}
            data-test-notes-query
          />
        </div>
        <p class='kb-muted kb-filter-count' data-test-notes-count>{{this.count}}</p>
        <div class='kb-view-switch' role='group' aria-label='View'>
          <Button
            @variant={{if this.isTable 'secondary' 'ghost'}}
            @size='sm'
            aria-pressed={{if this.isTable 'true' 'false'}}
            data-test-notes-view='table'
            {{on 'click' (fn this.show 'table')}}
          >Table</Button>
          <Button
            @variant={{if this.isBoard 'secondary' 'ghost'}}
            @size='sm'
            aria-pressed={{if this.isBoard 'true' 'false'}}
            data-test-notes-view='board'
            {{on 'click' (fn this.show 'board')}}
          >Board</Button>
        </div>
      </div>

      {{#if this.error}}
        <p class='kb-error' role='alert' data-test-notes-error>The notes did not load:
          {{this.error}}</p>
      {{else if this.isBoard}}
        {{#if this.moveError}}
          <p class='kb-error' role='alert' data-test-notes-move-error>The move did not save:
            {{this.moveError}}</p>
        {{/if}}
        <div class='kb-board-box'>
          <LatticeBoard
            @items={{this.rows}}
            @label='Notes by status'
            @getItemId={{this.rowId}}
            @lanes={{LANES}}
            @laneOf={{this.laneOf}}
            @laneLabel={{this.laneLabel}}
            @onMove={{this.move}}
            as |row|
          >
            <div class='kb-note-card'>
              <LinkTo
                @route='notes.note'
                @model={{row.id}}
                data-test-notes-open={{row.id}}
              >{{row.title}}</LinkTo>
              <span class='kb-muted'>{{row.project}} · {{row.owner}}</span>
            </div>
          </LatticeBoard>
        </div>
      {{else if this.rows.length}}
        <div class='kb-grid-box'>
          <LatticeGrid
            @data={{this.rows}}
            @label='Notes'
            @getRowId={{this.rowId}}
            @initialState={{hash sorting=(array (hash id='updatedAt' desc=true))}}
            @onCellActivate={{this.open}}
            as |g|
          >
            <g.Column @id='title' @label='Title' @sortable={{true}} @flex={{3}}>
              <:cell as |c|>
                <LinkTo
                  @route='notes.note'
                  @model={{c.data.id}}
                  data-test-notes-open={{c.data.id}}
                >{{c.data.title}}</LinkTo>
              </:cell>
            </g.Column>
            <g.Column @id='project' @label='Project' @sortable={{true}} @flex={{1}} />
            <g.Column @id='status' @label='Status' @size={{130}}>
              <:cell as |c|>
                <Badge
                  @variant={{c.data.status.badge}}
                  class={{c.data.status.className}}
                >{{c.data.status.label}}</Badge>
              </:cell>
            </g.Column>
            <g.Column @id='owner' @label='Owner' @sortable={{true}} @flex={{1}} />
            <g.Column @id='updatedAt' @label='Changed' @sortable={{true}} @size={{120}}>
              <:cell as |c|>{{this.ago c.value}}</:cell>
            </g.Column>
            <g.Column @id='publish' @label='Publish' @size={{170}}>
              <:cell as |c|>
                <Badge
                  @variant={{c.data.publish.badge}}
                  class={{c.data.publish.className}}
                >{{c.data.publish.label}}</Badge>
              </:cell>
            </g.Column>
          </LatticeGrid>
        </div>
      {{else if this.loading}}
        <p class='kb-muted' data-test-notes-loading>Loading the notes…</p>
      {{else}}
        <Empty data-test-notes-empty as |e|>
          <e.Header>
            <e.Title>No note</e.Title>
            <e.Description>No note matches the filters. Write a new one.</e.Description>
          </e.Header>
        </Empty>
      {{/if}}
    </section>
  </template>
}
