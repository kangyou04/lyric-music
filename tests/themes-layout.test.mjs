import test from 'node:test';
import assert from 'node:assert/strict';
import {THEMES,getTheme} from '../src/themes.mjs';
import {createLyricLayout,MIN_LYRIC_SIZE,LYRIC_WIDTH} from '../src/lyric-layout.mjs';
test('five selectable designs have distinct artwork and reject unknown IDs',()=>{
  assert.equal(THEMES.length,5);assert.equal(new Set(THEMES.map(theme=>theme.id)).size,5);
  assert.equal(new Set(THEMES.map(theme=>theme.artwork)).size,5);
  for(const theme of THEMES)assert.equal(getTheme(theme.id),theme);
  assert.throws(()=>getTheme('../../outside'),/지원하지 않는/);
});
test('a lyric wider than the old area stays on one line in the expanded area',()=>{
  const measure=(text,size)=>Array.from(text).length*size;
  const lyric='가'.repeat(21),layout=createLyricLayout(lyric,measure);
  assert.equal(layout.lines.length,1);assert.ok(layout.activeSize>=MIN_LYRIC_SIZE);
  assert.ok(measure(lyric,layout.activeSize)<LYRIC_WIDTH);
  assert.ok(measure(lyric,MIN_LYRIC_SIZE)>640);
});
test('long lyrics still split safely into two lines instead of clipping',()=>{
  const layout=createLyricLayout('가'.repeat(36),(text,size)=>text.length*size);
  assert.equal(layout.lines.length,2);for(const line of layout.lines)assert.ok(line.length*layout.activeSize<LYRIC_WIDTH);
});
