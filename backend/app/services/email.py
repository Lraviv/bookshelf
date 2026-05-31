import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import os
from dotenv import load_dotenv

load_dotenv()

SMTP_SERVER = "smtp.gmail.com"
SMTP_PORT = 587
SENDER_EMAIL = os.getenv("SMTP_EMAIL")
SENDER_PASSWORD = os.getenv("SMTP_APP_PASSWORD")

def send_verification_email(to_email: str, verify_link: str):
    """
    Sends a verification email to the user.
    """
    if not SENDER_EMAIL or not SENDER_PASSWORD:
        print("Warning: SMTP credentials not found in environment. Email not sent.")
        print(f"Mock Verify Link: {verify_link}")
        return False

    message = MIMEMultipart("alternative")
    message["Subject"] = "Verify your Bookshelf Account"
    message["From"] = SENDER_EMAIL
    message["To"] = to_email

    text = f"""
    Welcome to Bookshelf!
    
    Please click the link below to verify your account:
    {verify_link}
    """
    
    html = f"""
    <html>
      <body>
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #6366f1;">Welcome to Bookshelf! 📚</h2>
            <p>Thank you for registering. To complete your signup and access your library, please verify your email address by clicking the button below:</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="{verify_link}" style="background-color: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Verify My Account</a>
            </div>
            <p style="color: #666; font-size: 12px;">If the button doesn't work, you can copy and paste this link into your browser:</p>
            <p style="color: #666; font-size: 12px; word-break: break-all;">{verify_link}</p>
        </div>
      </body>
    </html>
    """

    part1 = MIMEText(text, "plain")
    part2 = MIMEText(html, "html")
    message.attach(part1)
    message.attach(part2)

    try:
        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
            server.starttls()
            server.login(SENDER_EMAIL, SENDER_PASSWORD)
            server.sendmail(SENDER_EMAIL, to_email, message.as_string())
        print(f"Verification email successfully sent to {to_email}")
        return True
    except Exception as e:
        print(f"Failed to send email to {to_email}. Error: {e}")
        print(f"Mock Verify Link: {verify_link}")
        return False
