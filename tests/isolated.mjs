import path from 'node:path'
import assert from 'node:assert/strict'
import {root,at,json} from '../packages/core/paths.mjs'
// Deliberately destructive test fixtures are disallowed in the live installation.
export function isolated() {
  assert.match(path.basename(path.dirname(root)),/^acceptance-[0-9a-f]{8}$/)
  assert.equal(path.basename(path.dirname(path.dirname(root))),'.cache')
  assert.equal(json(at('qa-sandbox.json')).root,root,'Run node tests/clean-copy.mjs before using the isolated QA suite')
}
