import { LinkTo } from '@ember/routing'
import NotesList from 'kb/components/notes-list'

<template>
  <div class='kb-page kb-page--wide' data-test-route='notes/index'>
    <header class='kb-page-head kb-page-head--actions'>
      <div>
        <h1>Notes</h1>
        <p class='kb-muted'>The notes that people write here, live. A note goes to git as a page
          when it is published.</p>
      </div>
      <LinkTo @route='notes.new' class='kb-button-link' data-test-notes-new>New note</LinkTo>
    </header>
    <NotesList />
  </div>
</template>
