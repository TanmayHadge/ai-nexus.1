// PDF and DOCX text extraction utilities

export async function extractTextFromFile(file: File): Promise<string> {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'txt') return extractTxt(file);
    if (ext === 'pdf') return extractPdf(file);
    if (ext === 'doc' || ext === 'docx') return extractDocx(file);
    if (['jpg', 'jpeg', 'png', 'webp', 'bmp'].includes(ext || '')) return extractImage(file);
    throw new Error(`Unsupported file type: ${ext}`);
}

async function extractTxt(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.onerror = reject;
        reader.readAsText(file);
    });
}

async function extractPdf(file: File): Promise<string> {
    try {
        console.log('Starting PDF extraction for:', file.name);
        const arrayBuffer = await file.arrayBuffer();

        // Use a more reliable way to import pdfjs
        const pdfjsLib = await import('pdfjs-dist');

        // Use the local worker file from public directory (copied in previous step)
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        console.log('PDF Worker Path set to:', pdfjsLib.GlobalWorkerOptions.workerSrc);

        const loadingTask = pdfjsLib.getDocument({
            data: arrayBuffer,
            useWorkerFetch: true,
            isEvalSupported: false,
        });

        const pdf = await loadingTask.promise;
        const texts: string[] = [];

        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            const strings = content.items.map((item: any) => {
                if ('str' in item) return item.str;
                return '';
            });
            texts.push(strings.join(' '));
        }

        const fullText = texts.join('\n\n').trim();
        if (!fullText) {
            console.warn('PDF extraction returned no text. This might be a scanned document.');
            return '[Scanned PDF - No text content found. Please upload a searchable PDF or an image for OCR.]';
        }

        return fullText;
    } catch (error) {
        console.error('PDF Extraction Error:', error);
        throw new Error(`PDF extraction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}

async function extractDocx(file: File): Promise<string> {
    try {
        console.log('Starting DOCX extraction for:', file.name);
        const arrayBuffer = await file.arrayBuffer();
        const mammoth = await import('mammoth');
        const result = await mammoth.extractRawText({ arrayBuffer });
        console.log('DOCX extraction complete. Length:', result.value.length);
        return result.value || '[Empty DOCX]';
    } catch (error) {
        console.error('DOCX Extraction Error:', error);
        throw new Error(`DOCX extraction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}

async function extractImage(file: File): Promise<string> {
    try {
        console.log('Starting Image OCR for:', file.name);
        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker('eng');
        const { data: { text } } = await worker.recognize(file);
        await worker.terminate();
        console.log('Image OCR complete. Length:', text.length);
        return text || '[OCR returned no text]';
    } catch (error) {
        console.error('Image OCR Error:', error);
        throw new Error(`Image OCR failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}
