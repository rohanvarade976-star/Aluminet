import { lazy } from 'react';

// React.lazy with a preload handle: page.preload() starts downloading the chunk (and is safe to call many times).
export default function lazyPage(loader) {
  let promise;
  const load = () => (promise ||= loader());
  const Page = lazy(load);
  Page.preload = () => { load().catch(() => { promise = undefined; }); };
  return Page;
}
