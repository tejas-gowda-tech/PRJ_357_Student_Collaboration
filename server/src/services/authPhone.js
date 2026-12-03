const twilio = require('twilio');

function getTwilioClient() {
    const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET } = process.env;
    if (!TWILIO_ACCOUNT_SID || !process.env.TWILIO_PHONE_NUMBER) {
        throw new Error('Twilio account SID and sender number are required.');
    }
    if (TWILIO_API_KEY_SID && TWILIO_API_KEY_SECRET) {
        return twilio(TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET, { accountSid: TWILIO_ACCOUNT_SID });
    }
    if (TWILIO_AUTH_TOKEN) return twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
    throw new Error('Set a Twilio Auth Token or both API Key SID and API Key Secret.');
}

async function sendPhoneOtp(phoneNumber, code) {
    await getTwilioClient().messages.create({
        to: phoneNumber,
        from: process.env.TWILIO_PHONE_NUMBER,
        body: `Your Student Project Collaboration verification code is ${code}. It expires in 10 minutes.`
    });
}

module.exports = { sendPhoneOtp };