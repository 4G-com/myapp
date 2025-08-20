import { createClient } from '@supabase/supabase-js';
const twilio = require('twilio');

export default async function handler(request, response) {
    if (request.method !== 'POST') {
        return response.status(405).json({ message: 'Method Not Allowed' });
    }

    const { phone, code } = request.body;
    if (!phone || !code) {
        return response.status(400).json({ message: 'Phone number and code are required' });
    }

    // --- 1. التحقق من الرمز عبر Twilio ---
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const verifySid = process.env.TWILIO_VERIFY_SID;
    const twilioClient = twilio(accountSid, authToken);

    try {
        const verification_check = await twilioClient.verify.v2.services(verifySid)
            .verificationChecks
            .create({ to: `+${phone}`, code: code });

        if (verification_check.status !== 'approved') {
            return response.status(400).json({ success: false, message: 'Invalid OTP code.' });
        }

        // --- 2. إذا نجح التحقق، قم بالاتصال بـ Supabase ---
        const supabaseUrl = process.env.SUPABASE_URL;
        const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        const supabase = createClient(supabaseUrl, supabaseKey);

        // --- 3. احفظ المستخدم في قاعدة البيانات ---
        // "users" هو اسم الجدول الذي أنشأته
        // "phone_number" هو اسم العمود الذي يحفظ رقم الهاتف
        const { data, error } = await supabase
            .from('users')
            .insert([
                { phone_number: phone } 
            ])
            .select();

        if (error) {
            // إذا كان المستخدم موجودًا بالفعل، تجاهل الخطأ وأكمل بنجاح
            if (error.code === '23505') { // 23505 هو رمز خطأ "unique constraint violation"
                console.log('User already exists, proceeding.');
            } else {
                // لأي خطأ آخر، أبلغ عن المشكلة
                throw error;
            }
        }

        // --- 4. أرسل ردًا ناجحًا ---
        response.status(200).json({ success: true, message: 'Verification and user creation successful!' });

    } catch (error) {
        console.error('Server Error:', error);
        response.status(500).json({ success: false, message: 'An error occurred on the server.' });
    }
}
