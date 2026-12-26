import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toUrl } from '../src/windows.ts'
test('typed addresses', () => {
  assert.equal(toUrl('notion.so'), 'https://notion.so/')
  assert.equal(toUrl('http://a.com/x'), 'https://a.com/x')
  for (const bad of ['', 'hello', 'two words.com', 'javascript:alert(1)', 'file:///etc/passwd', 'https://a@b.com']) assert.equal(toUrl(bad), null, bad)
})
