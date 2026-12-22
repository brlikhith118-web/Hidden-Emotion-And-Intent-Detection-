import * as mammoth from 'mammoth';
import * as pdfjs from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

if (typeof window !== 'undefined' && pdfjs.GlobalWorkerOptions) {
  pdfjs.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

function cleanExtractedText(raw: string): string {
  return (raw || '')
    .replace(/\ufb00/g, 'ff')
    .replace(/\ufb01/g, 'fi')
    .replace(/\ufb02/g, 'fl')
    .replace(/\ufb03/g, 'ffi')
    .replace(/\ufb04/g, 'ffl')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/([A-Za-z]{2,})-\s*\r?\n\s*([a-z]{2,})/g, '$1$2')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extracts clean text from user-uploaded PDF, DOCX, DOC, TXT, or Markdown files.
 * Preserves page/paragraph boundaries and detects empty or encrypted files clearly.
 */
export async function extractTextFromFile(file: File): Promise<{ text: string; fileName: string; pageCount: number }> {
  const fileName = file.name;
  const extension = fileName.split('.').pop()?.toLowerCase() || '';

  if (!['pdf', 'docx', 'doc', 'txt', 'md'].includes(extension)) {
    throw new Error('Unsupported file format. Please upload a PDF, DOCX, TXT, or Markdown file.');
  }

  if (file.size === 0) {
    throw new Error('The uploaded file is empty.');
  }

  if (extension === 'docx' || extension === 'doc') {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      const cleaned = cleanExtractedText(result.value || '');
      if (cleaned.split(/\s+/).filter(Boolean).length >= 4) {
        return { text: cleaned, fileName, pageCount: 1 };
      }
      throw new Error('DOCX document contains no readable text.');
    } catch (err: any) {
      if (extension === 'doc') {
        throw new Error('Legacy binary .doc files are not supported in browser extraction. Please convert to .docx or .pdf.');
      }
      throw new Error(err?.message || 'Unable to parse DOCX file. Ensure it is not corrupted or encrypted.');
    }
  }

  if (extension === 'pdf') {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({
        data: new Uint8Array(arrayBuffer),
        useSystemFonts: true,
        disableFontFace: true
      });
      const pdf = await loadingTask.promise;

      const pages: string[] = [];
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        // Reconstruct lines using Y-coordinate changes so headings and paragraphs stay intact
        let lastY: number | null = null;
        let lineAcc: string[] = [];
        const pageLines: string[] = [];

        for (const item of textContent.items as any[]) {
          const str = (item.str || '').trim();
          const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
            if (lineAcc.length > 0) pageLines.push(lineAcc.join(' '));
            lineAcc = [];
          }
          if (str) lineAcc.push(str);
          if (y !== null) lastY = y;
        }
        if (lineAcc.length > 0) pageLines.push(lineAcc.join(' '));

        const pageText = cleanExtractedText(pageLines.join('\n'));
        if (pageText) pages.push(pageText);
      }

      const fullText = pages.join('\n\n').trim();
      if (fullText.split(/\s+/).filter(Boolean).length >= 4) {
        return { text: fullText, fileName, pageCount: pdf.numPages };
      }
      throw new Error('No readable selectable text found in PDF.');
    } catch (pdfErr: any) {
      const msg = String(pdfErr?.message || '');
      if (/password|encrypt/i.test(msg)) {
        throw new Error('This PDF is password-protected or encrypted and cannot be analyzed.');
      }
      const text = cleanExtractedText(await extractRawPdfStrings(file));
      if (text.split(/\s+/).filter(Boolean).length >= 4) {
        return { text, fileName, pageCount: 1 };
      }
      throw new Error(msg || 'No readable text found in PDF. Please verify the document contains selectable text.');
    }
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = cleanExtractedText((e.target?.result as string) || '');
      if (!text || text.split(/\s+/).filter(Boolean).length < 4) {
        reject(new Error('File is empty or contains fewer than 4 words.'));
        return;
      }
      resolve({ text, fileName, pageCount: 1 });
    };
    reader.onerror = () => reject(new Error('Failed to read file contents.'));
    reader.readAsText(file);
  });
}

async function extractRawPdfStrings(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    const code = bytes[i];
    if ((code >= 32 && code <= 126) || code === 10 || code === 13) {
      binary += String.fromCharCode(code);
    } else {
      binary += ' ';
    }
  }
  const matches = binary.match(/\(([^()]{3,})\)/g);
  if (matches && matches.length > 0) {
    return matches.map(m => m.slice(1, -1)).join(' ');
  }
  return '';
}
