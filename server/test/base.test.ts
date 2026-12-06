// The <base href> of a served page: the first child of <head>, and no other change.
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parse } from 'parse5'
import { withBase } from '../src/base.ts'
import { attr, findElement } from '../src/page-text.ts'

const HREF = 'https://docs.example/p/a/'
const TAG = `<base href="${HREF}">`

/** The first element child of the head of the parsed page. */
function firstInHead(html: string) {
  const head = findElement(parse(html), e => e.tagName === 'head')
  assert.ok(head)
  return head.childNodes.find(n => 'tagName' in n)
}

describe('withBase', () => {
  const cases: [string, string, string][] = [
    [
      'an explicit head',
      '<!doctype html><html><head><title>T</title></head><body><img src="a.png"></body></html>',
      '<!doctype html><html><head>',
    ],
    [
      'a head with attributes, in capitals',
      '<!DOCTYPE html>\n<HTML>\n<HEAD profile="x">\n<TITLE>T</TITLE>',
      '<!DOCTYPE html>\n<HTML>\n<HEAD profile="x">',
    ],
    [
      'an html tag and no head tag',
      '<html lang="en"><meta charset="utf-8"><title>T</title>',
      '<html lang="en">',
    ],
    [
      'a doctype only (a Skillsaw page)',
      '<!doctype html>\n<meta charset="utf-8">\n<title>T</title>\n<main></main>',
      '<!doctype html>',
    ],
    [
      'a comment before the doctype',
      '<!-- c --><!doctype html><p>Text',
      '<!-- c --><!doctype html>',
    ],
    [
      'a head tag in a comment',
      '<!doctype html><!-- <head> --><meta charset="utf-8">',
      '<!doctype html>',
    ],
    ['no doctype and no tags', 'Hello <b>x</b>', ''],
  ]

  for (const [name, html, before] of cases) {
    it(`puts the base first in the head: ${name}`, () => {
      const result = withBase(html, HREF)
      assert.equal(result, before + TAG + html.slice(before.length), 'no other change')
      const first = firstInHead(result)
      assert.ok(first && 'tagName' in first)
      assert.equal(first.tagName, 'base')
      assert.equal(attr(first, 'href'), HREF)
    })
  }

  it('keeps a page that has a base with an href', () => {
    for (const html of [
      '<!doctype html><head><base href="https://other.example/"></head><p>x',
      '<!doctype html><BASE HREF="/docs/"><p>x',
      '<!doctype html><title>T</title><body><base href="x/"><p>x',
    ])
      assert.equal(withBase(html, HREF), html)
  })

  it('adds the base to a page whose base has no href', () => {
    const html = '<!doctype html><head><base target="_blank"></head>'
    assert.equal(withBase(html, HREF), `<!doctype html><head>${TAG}<base target="_blank"></head>`)
  })

  it('escapes the href', () => {
    const result = withBase('<!doctype html><p>x', 'https://docs.example/a"b&c/')
    assert.equal(result, '<!doctype html><base href="https://docs.example/a&quot;b&amp;c/"><p>x')
    const base = findElement(parse(result), e => e.tagName === 'base')
    assert.equal(base && attr(base, 'href'), 'https://docs.example/a"b&c/')
  })
})
