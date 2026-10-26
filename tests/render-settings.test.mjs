import test from 'node:test';
import assert from 'node:assert/strict';
import {renderConcurrency,renderBrowserMode} from '../scripts/render-settings.mjs';

test('rendering leaves room for other work and scales down when memory is scarce',()=>{
  const GiB=1024**3;
  assert.equal(renderConcurrency(1,8*GiB),1);
  assert.equal(renderConcurrency(12,8*GiB),2);
  assert.equal(renderConcurrency(12,3*GiB),2);
  assert.equal(renderConcurrency(12,GiB),1);
  assert.equal(renderConcurrency(64,64*GiB),4);
  assert.equal(renderConcurrency(12,8*GiB,true),4);
  assert.equal(renderConcurrency(12,3*GiB,true),2);
});

test('the rendering mode matches the actual browser binary',()=>{
  assert.equal(renderBrowserMode('C:\\runtime\\chrome-headless-shell.exe'),'headless-shell');
  assert.equal(renderBrowserMode('/runtime/chrome-headless-shell'),'headless-shell');
  assert.equal(renderBrowserMode('C:\\Chrome\\chrome.exe'),'chrome-for-testing');
});

