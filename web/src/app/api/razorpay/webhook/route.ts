import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

// Webhook secret defined in your Razorpay Dashboard
const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || 'your_razorpay_webhook_secret_placeholder';

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-razorpay-signature');

    if (!signature) {
      return NextResponse.json({ error: 'Missing signature header' }, { status: 400 });
    }

    // Verify webhook signature signature verification
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    if (expectedSignature !== signature) {
      console.warn('[Razorpay Webhook] Signature verification failed');
      return NextResponse.json({ error: 'Signature mismatch' }, { status: 400 });
    }

    const payload = JSON.parse(rawBody);
    const event = payload.event;
    console.log(`[Razorpay Webhook] Received verified event: ${event}`);

    if (event === 'payment.captured' || event === 'order.paid') {
      const payment = payload.payload.payment.entity;
      const notes = payment.notes || {};
      const userId = notes.userId;
      const amount = payment.amount / 100; // convert paise to INR
      const paymentId = payment.id;

      if (!userId) {
        console.error('[Razorpay Webhook] Missing userId in payment notes');
        return NextResponse.json({ error: 'Missing userId in notes' }, { status: 400 });
      }

      // Instantiate Admin Supabase Client using the service role key to bypass RLS
      const supabaseAdmin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );

      // 1. Elevate subscription_status in users table
      const { error: userError } = await supabaseAdmin
        .from('users')
        .update({ subscription_status: 'active' })
        .eq('id', userId);

      if (userError) {
        console.error('[Razorpay Webhook] Error updating user status:', userError.message);
        throw userError;
      }

      // 2. Insert invoice details into billing_history
      const { error: billingError } = await supabaseAdmin
        .from('billing_history')
        .insert({
          id: paymentId,
          user_id: userId,
          amount: amount,
          currency: 'INR',
          status: 'paid',
        });

      if (billingError) {
        console.error('[Razorpay Webhook] Error writing billing history:', billingError.message);
        throw billingError;
      }

      console.log(`[Razorpay Webhook] User ${userId} upgraded successfully. Payment ID: ${paymentId}`);
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error('[Razorpay Webhook] Error processing webhook:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
