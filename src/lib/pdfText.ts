import { joinPdfLines, type PdfItem } from './bookingText';

/**
 * PDF → 글 (폰 안에서만). pdf.js는 PDF를 고를 때만 불러온다(앱 첫 화면 무게에 안 얹음, PWA 미리 받기에서도 뺌).
 * 파일은 어디에도 보내거나 저장하지 않는다: 메모리에서 읽고 글만 돌려준 뒤 문서를 닫는다.
 * 페이지는 앞 4쪽만 (예약 내용은 거의 첫 장에 있다).
 */
export const PDF_MAX_BYTES = 10 * 1024 * 1024;

export async function pdfToText(file: Blob, maxPages = 4): Promise<string> {
  if (file.size > PDF_MAX_BYTES) throw new Error('too-big');
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const worker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const data = new Uint8Array(await file.arrayBuffer());
  // 한글·중국어·일본어 글꼴이 쓰는 글자표는 같은 주소에서 (바깥 서비스 아님)
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, cMapUrl: '/pdfjs/cmaps/', cMapPacked: true }).promise;
  try {
    const parts: string[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, maxPages); n++) {
      const page = await doc.getPage(n);
      const tc = await page.getTextContent();
      parts.push(joinPdfLines(tc.items.filter((i) => 'str' in i) as unknown as PdfItem[]));
      page.cleanup();
    }
    return parts.join('\n');
  } finally {
    // data는 pdf.js 일꾼에게 넘어가(transfer) 여기선 빈 버퍼가 된다 — 지울 것이 남지 않는다
    await doc.destroy();
  }
}
