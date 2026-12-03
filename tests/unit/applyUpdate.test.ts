import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyNow } from '../../src/lib/applyUpdate';

/*
 * 사용자 신고 12-04: 업데이트 띠의 '지금 바꾸기'를 눌러도 아무 일이 없다.
 * updateServiceWorker(true)는 기다리는 새 서비스 워커가 '넘겨받았다'는 신호가 와야만 새로 고치는데,
 * 그 신호가 안 오면(다른 창이 먼저 받음, 대기 중인 워커가 없음 등) 화면이 그대로다.
 * 단추는 사용자가 고른 것이니: 넘겨받기를 부탁하고, 잠시 뒤에는 어떻든 새로 고친다.
 */
const fake = (opts: { updateHangs?: boolean; waiting?: boolean } = {}) => {
  const log: string[] = [];
  return {
    log,
    deps: {
      update: () => { log.push('update'); return opts.updateHangs ? new Promise<void>(() => undefined) : Promise.resolve(); },
      getWaiting: async () => (opts.waiting ? { postMessage: (m: unknown) => log.push(`post:${(m as { type: string }).type}`) } : null),
      reload: () => log.push('reload'),
      wait: async (ms: number) => { log.push(`wait:${ms}`); },
    },
  };
};

test('넘겨받기 신호가 안 와도 결국 새로 고친다', async () => {
  const f = fake({ updateHangs: true });
  await applyNow(f.deps);
  assert.ok(f.log.includes('update'));
  assert.equal(f.log.at(-1), 'reload');
});

test('기다리는 새 워커가 있으면 넘겨받기를 직접 부탁한 뒤 새로 고친다', async () => {
  const f = fake({ waiting: true });
  await applyNow(f.deps);
  assert.ok(f.log.indexOf('post:SKIP_WAITING') > f.log.indexOf('update'));
  assert.equal(f.log.at(-1), 'reload');
});

test('업데이트 함수가 실패해도 새로 고친다', async () => {
  const f = fake();
  f.deps.update = () => Promise.reject(new Error('x'));
  await applyNow(f.deps);
  assert.equal(f.log.at(-1), 'reload');
});
