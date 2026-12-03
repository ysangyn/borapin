/**
 * '지금 바꾸기'를 눌렀을 때 (순수 흐름 · 시험: tests/unit/applyUpdate.test.ts · 쓰는 곳: components/system.tsx)
 * 사용자 신고 12-04: 눌러도 아무 일이 없었다 — updateServiceWorker(true)는 새 워커가 넘겨받았다는 신호가 와야만 새로 고치는데
 * 그 신호가 안 오는 때가 있다. 단추는 사용자가 고른 것이니: 넘겨받기를 부탁하고, 잠시 뒤에는 어떻든 새로 고친다.
 */
export interface UpdateDeps {
  update: () => Promise<void>;
  getWaiting: () => Promise<{ postMessage: (m: unknown) => void } | null>;
  reload: () => void;
  wait: (ms: number) => Promise<void>;
}

export async function applyNow(d: UpdateDeps): Promise<void> {
  // 업데이트 함수는 신호를 기다리느라 끝나지 않을 수 있어서 기다리지 않는다
  d.update().catch(() => undefined);
  await d.wait(1200);
  try { (await d.getWaiting())?.postMessage({ type: 'SKIP_WAITING' }); } catch { /* 없으면 그냥 새로 고친다 */ }
  await d.wait(600);
  d.reload();
}
