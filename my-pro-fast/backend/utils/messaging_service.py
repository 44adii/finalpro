import os
from twilio.rest import Client
import logging

logger = logging.getLogger(__name__)

class MessagingService:
    def __init__(self):
        # We try to initialize Twilio if env vars are present.
        # Otherwise, we operate in mock/debug mode.
        self.twilio_sid = os.getenv("TWILIO_SID", "")
        self.twilio_token = os.getenv("TWILIO_TOKEN", "")
        self.twilio_phone = os.getenv("TWILIO_PHONE_NUMBER", "+1234567890")
        
        self.mock_mode = not (self.twilio_sid and self.twilio_token)
        
        if not self.mock_mode:
            try:
                self.twilio_client = Client(self.twilio_sid, self.twilio_token)
                logger.info("WhatsApp Twilio Client initialized.")
            except Exception as e:
                logger.error(f"Failed to initialize Twilio Client: {e}. Falling back to MOCK MODE.")
                self.mock_mode = True
        else:
            logger.info("TWILIO_SID not provided. Running MessagingService in MOCK MODE.")

    async def send_witness_link(self, phone: str, name: str, link: str, language: str = "en"):
        # Select template
        template = f"🏛️ *NyayaGPT - Witness Statement Request*\n\nDear {name},\n\nYou have been listed as a witness in a legal case. Please provide your statement by clicking the secure link below:\n\n🔗 {link}\n\n⏰ This link expires in 7 days.\n\nYour statement will be:\n✅ Encrypted and secure\n✅ Used only for legal proceedings\n✅ Digitally signed for authenticity\n\nNeed help? Reply to this message.\n\n- NyayaGPT Team"
        
        if self.mock_mode:
            print("="*60)
            print(f"[MOCK WHATSAPP/SMS SENT TO {phone}]")
            print(template)
            print("="*60)
            return True

        try:
            # Try WhatsApp first
            message = self.twilio_client.messages.create(
                from_=f"whatsapp:{self.twilio_phone}",
                body=template,
                to=f"whatsapp:{phone}"
            )
            return True
        except Exception as e:
            logger.warning(f"WhatsApp failed: {e}. Attempting SMS fallback...")
            try:
                # Fallback to SMS
                sms_template = f"NyayaGPT: You're listed as a witness. Submit statement: {link} Expires in 7 days."
                message = self.twilio_client.messages.create(
                    from_=self.twilio_phone,
                    body=sms_template,
                    to=phone
                )
                return True
            except Exception as sms_err:
                logger.error(f"SMS fallback failed: {sms_err}")
                return False

    async def send_reminder(self, phone: str, name: str, link: str):
        reminder_text = f"Reminder: We are waiting for your witness statement for NyayaGPT.\nLink: {link}"
        if self.mock_mode:
            print(f"[MOCK REMINDER SENT TO {phone}]: {reminder_text}")
            return True
            
        try:
            self.twilio_client.messages.create(
                from_=self.twilio_phone,
                body=reminder_text,
                to=phone
            )
            return True
        except Exception as e:
            return False
