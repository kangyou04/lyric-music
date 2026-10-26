import {availableParallelism,freemem} from 'node:os';

// Keep 2 GiB available for Windows and budget 512 MiB per rendering page.
export function renderConcurrency(cpus=availableParallelism(),freeBytes=freemem(),headlessShell=false){
  const cpuLimit=Math.max(1,Math.floor(cpus/(headlessShell?2:6)));
  const memoryLimit=Math.floor((freeBytes-2*1024**3)/(512*1024**2));
  return Math.max(1,Math.min(4,cpuLimit,memoryLimit));
}

export function renderBrowserMode(executable){
  return /(?:chrome-headless-shell|headless_shell)(?:\.exe)?$/i.test(executable)?'headless-shell':'chrome-for-testing';
}

