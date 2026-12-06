import { AppShell } from '@ember-joinery/ember'
import AppHeader from 'kb/components/app-header'

<template>
  <AppShell @name="kb" @fullscreen={{true}} @skipLinkLabel="Skip to the content" as |shell|>
    <shell.Header class="kb-bar">
      <AppHeader />
    </shell.Header>
    <shell.Main class="kb-main">
      {{outlet}}
    </shell.Main>
  </AppShell>
</template>
