import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import ts from 'typescript'
import { translated } from '../app/i18n'
import { offerDetails, phrases } from '../app/languages'
import { sampleOffers } from '../lib/demo'
import { describe, placeName, places } from '../lib/travel'
import { generic, options } from '../lib/model'

test('customer prompts have Hindi, Thai and Chinese equivalents', () => {
  const files = readdirSync('app')
    .filter((f) => f.endsWith('.tsx'))
    .map((f) => 'app/' + f)
  for (const file of [...files, 'lib/itinerary.ts', 'lib/travel.ts', 'lib/model.ts']) {
    const src = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
    function check(n: ts.Node) {
      if (ts.isCallExpression(n) && ['t', 'say'].includes(n.expression.getText(src))) {
        const [key, hi] = n.arguments
        const keys = key && ts.isConditionalExpression(key) ? [key.whenTrue, key.whenFalse] : [key]
        for (const en of keys) {
          if (!en || !ts.isStringLiteral(en)) continue
          assert.ok(
            phrases[en.text]?.every((text) => text.trim()),
            file + ' • ' + en.text,
          )
          assert.ok(hi && (!ts.isStringLiteral(hi) || hi.text.trim()), file + ' • ' + en.text)
        }
      }
      ts.forEachChild(n, check)
    }
    check(src)
  }
})

test('translated choices keep stop names and provider data intact', () => {
  for (const loc of ['hi', 'th', 'zh'] as const) {
    const t = translated(loc)
    for (const offer of sampleOffers) {
      assert.notEqual(offerDetails(offer, t), offer.info)
      assert.equal(offerDetails({ ...offer, id: 'local-provider' }, t), offer.info)
    }
    for (const city of ['gaya', 'bodh'] as const) {
      for (const stop of places[city]) assert.notEqual(placeName(stop.name, t), stop.name)
      assert.notEqual(options(city, 0, t)[0].title, options(city, 0)[0].title)
    }
    assert.equal(placeName('Guest House 2', t), 'Guest House 2')
    const meal = { ...generic('meal'), choice: { plates: 2, dining: 'pickup' as const } }
    assert.doesNotMatch(describe(meal, 0, t), /servings|pickup|pick up/i)
    assert.match(describe(meal, 0, t), /2/)
  }
})
