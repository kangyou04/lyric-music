import {bundle} from '@remotion/bundler';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {assertProjectPaths} from './project-paths.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
await assertProjectPaths(root);
const output=await bundle({entryPoint:path.join(root,'src/index.tsx'),outDir:path.join(root,'dist'),publicDir:path.join(root,'public')});
console.log(`빌드 완료: ${output}`);
