import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { joinPdfLines, readBookingText, type PdfItem } from '../../src/lib/bookingText';

// 진짜 pdf.js(앱이 쓰는 legacy 판)로 시험용 PDF를 읽어 글 잇기 + 뽑기가 이어지는지 본다
const require = createRequire(import.meta.url);
async function text(path: string): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = require.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(path)), isEvalSupported: false, disableFontFace: true }).promise;
  const tc = await (await doc.getPage(1)).getTextContent();
  await doc.destroy();
  return joinPdfLines(tc.items as PdfItem[]);
}

test('PDF 전자항공권 → 두 편, 이름·항공권 번호는 없음', async () => {
  const t = await text('tests/fixtures/e-ticket-sample.pdf');
  const r = readBookingText(t, '2026-12-23');
  assert.equal(r.kind, 'flight');
  assert.deepEqual(r.items.map((b) => [b.title, b.date, b.time, b.endTime, b.code]), [
    ['CI161 인천→타오위안', '2026-12-23', '09:00', '10:40', 'QK7P2M'],
    ['CI160 타오위안→인천', '2026-12-26', '11:50', '15:20', 'QK7P2M'],
  ]);
  assert.ok(!JSON.stringify(r).includes('HONG') && !JSON.stringify(r).includes('1234567890'));
});

test('PDF 숙소 예약증 → 숙소 하나', async () => {
  const r = readBookingText(await text('tests/fixtures/hotel-sample.pdf'), '2026-12-23');
  assert.equal(r.kind, 'stay');
  const s = r.items[0];
  assert.deepEqual([s.title, s.date, s.time, s.end, s.endTime, s.code], ['Sample Garden Hotel Zhongshan', '2026-12-23', '15:00', '2026-12-26', '11:00', '987654321']);
});

test('글자 없는 PDF(스캔) → empty', async () => {
  assert.equal(readBookingText(await text('tests/fixtures/scan-sample.pdf'), '2026-12-23').kind, 'empty');
});
