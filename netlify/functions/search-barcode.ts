import type { Handler, HandlerEvent, HandlerResponse } from '@netlify/functions';
import { load } from 'cheerio';

const barcodeBgBaseUrl = 'https://barcode.bg/barcode/BG/Информация-за-баркод.htm';
const responseHeaders: Record<string, string | number> = {
  'content-type': 'application/json',
};
const userAgents: string[] = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:149.0) Gecko/20100101 Firefox/149.0',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36 Edg/137.0.0.0',
  'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:149.0) Gecko/20100101 Firefox/149.0',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36',
];

const pickRandomUserAgent = (): string => userAgents[Math.trunc(Math.random() * userAgents.length)];

const parseBarcodeResult = (html: string): string | null => {
  const $ = load(html);
  const $table = $('.randomBarcodes');

  if ($table.length === 0) {
    return null;
  }

  const title = $('.pageTitle').text();
  const titleParts = title.split(' - Баркод:');
  return titleParts[0];
};

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (!event.queryStringParameters?.['barcode']) {
    return {
      statusCode: 400,
      headers: responseHeaders,
      body: JSON.stringify({ message: 'Missing barcode parameter' }),
    };
  }

  try {
    const url = new URL(barcodeBgBaseUrl);
    url.searchParams.set('barcode', event.queryStringParameters['barcode']);

    const httpRes = await fetch(url, {
      headers: {
        'User-Agent': pickRandomUserAgent(),
      },
      signal: AbortSignal.timeout(10 * 1000),
    });

    if (!httpRes.ok) {
      throw new Error(`barcode.bg request failed with status ${httpRes.status}`);
    }

    const html = await httpRes.text();

    return {
      statusCode: 200,
      headers: responseHeaders,
      body: JSON.stringify({ product: parseBarcodeResult(html) }),
    };
  } catch (err) {
    return {
      statusCode: 422,
      headers: responseHeaders,
      body: JSON.stringify({ message: (err as Error).message }),
    };
  }
};

export { handler };
