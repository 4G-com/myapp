const twilio = require('twilio');

export default async function handler(request, response) {
    if (request.method !== 'POST') {
        return response.status(405).json({ message: 'Method Not Allowed' });
    }

    const { phone } = request.body;
    if (!phone) {
        return response.status(400).json({ message: 'Phone number is required' });
    }

    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const verifySid = process.env.TWILIO_VERIFY_SID; 

    const client = twilio(accountSid, authToken);

    try {
        await client.verify.v2.services(verifySid)
            .verifications
            .create({ to: `+${phone}`, channel: 'sms' });

        response.status(200).json({ success: true, message: 'OTP sent successfully' });

    } catch (error) {
        console.error('Twilio Error:', error);
        response.status(500).json({ success: false, message: 'Failed to send OTP' });
    }
}
