import { NextResponse } from 'next/server';
import crypto from 'crypto';

export async function POST(req: Request) {
  try {
    const { request: message } = await req.json();
    if (!message) {
      return NextResponse.json({ error: 'Missing message to sign' }, { status: 400 });
    }

    const privateKey = process.env.QZ_PRIVATE_KEY;
    if (!privateKey) {
      console.warn('[QZ Sign API] QZ_PRIVATE_KEY env variable is not set. Returning empty signature.');
      // Return an empty signature to allow warning-based operations during local development
      return NextResponse.json({ signature: '' });
    }

    const sign = crypto.createSign('RSA-SHA256');
    sign.update(message);
    const signature = sign.sign(privateKey, 'base64');

    return NextResponse.json({ signature });
  } catch (err: any) {
    console.error('[QZ Sign API] Error signing data:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
