import { AppShell } from '@ember-joinery/ember'
import AppHeader from 'kb/components/app-header'
import AppToasts from 'kb/components/app-toasts'
import DemoNotice from 'kb/components/demo-notice'

<template>
  <DemoNotice />
  <AppShell
    @name='kb'
    @fullscreen={{true}}
    @skipLinkLabel='Skip to the content'
    class='kb-shell'
    as |shell|
  >
    <shell.Header class='kb-bar'>
      <AppHeader />
    </shell.Header>
    <shell.Main class='kb-main'>
      {{outlet}}
    </shell.Main>
  </AppShell>
  <AppToasts />
</template>
