import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank, sample, THEMES, slugify, validSlug, safeUrl, validatePortfolio} from '../src/model.ts';
test('ten unique themes',()=>{assert.equal(THEMES.length,10);assert.equal(new Set(THEMES.map(t=>t.id)).size,10);});
test('slug normalization and validation',()=>{assert.equal(slugify('Émilie Dîaz'),'emilie-diaz');for(const s of ['../test','a','Amina','abc/def','abc-','-abc'])assert.equal(validSlug(s),false);assert.equal(validSlug('emilie-diaz'),true);});
test('HTTPS only',()=>{assert.equal(safeUrl('javascript:alert(1)'),'');assert.equal(safeUrl('http://example.com'),'');assert.equal(safeUrl('https://user:pass@example.com'),'');assert.equal(safeUrl('https://example.com'),'https://example.com/');});
test('valid draft and sample',()=>{assert.deepEqual(validatePortfolio(blank()),blank());assert.deepEqual(validatePortfolio(sample),sample);});
test('reject invalid links, theme, oversized entries and accents',()=>{for(const p of [{...sample,photo:'javascript:alert(1)'},{...sample,theme:'fake'},{...sample,accent:'red'},{...sample,skills:Array(31).fill('X')},{...sample,bio:'x'.repeat(3001)}])assert.throws(()=>validatePortfolio(p));});
test('unrecognized fields excluded',()=>{assert.equal('secret' in validatePortfolio({...sample,secret:'ignore'}),false);});
