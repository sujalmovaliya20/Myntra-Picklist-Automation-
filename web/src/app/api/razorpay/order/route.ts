import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { createClient } from '@/utils/supabase/server';

export async function POST() {
  try {
    const supabase = createClient();

    // Verify session
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const key_id = process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder_id';
    const key_secret = process.env.RAZORPAY_KEY_SECRET || 'rzp_test_placeholder_secret';

    const razorpay = new Razorpay({
      key_id,
      key_secret,
    });

    const amountInPaise = 99900; // ₹999.00
    const options = {
      amount: amountInPaise,
      currency: 'INR',
      receipt: `receipt_order_${Date.now()}`,
      notes: {
        userId: user.id,
        email: user.email!,
      },
    };

    const order = await razorpay.orders.create(options);

    return NextResponse.json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      key: key_id,
    });
  } catch (err: any) {
    console.error('Error creating Razorpay order:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
