import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {FONTS,getFont} from '../src/fonts.mjs';
test('subtitle font choices use bundled files and reject arbitrary font URLs',async()=>{
  assert.equal(FONTS.length,4);assert.equal(new Set(FONTS.map(font=>font.id)).size,4);
  assert.throws(()=>getFont('https://other.example/font.ttf'),/지원하지 않는/);
  for(const font of FONTS){assert.equal(getFont(font.id),font);for(const face of font.faces){assert.ok(!face.asset.includes('..'));assert.ok((await stat(new URL('../public/'+face.asset,import.meta.url))).size>0);}}
});
test('additional free fonts retain their SIL Open Font licenses',async()=>{
  for(const family of ['gowunbatang','gowundodum','nanummyeongjo'])assert.match(await readFile(new URL('../licenses/'+family+'-OFL.txt',import.meta.url),'utf8'),/SIL OPEN FONT LICENSE/);
});
