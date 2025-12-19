const nodemailer = require('nodemailer');
const htmlToText = require('html-to-text');

module.exports = class Email {
  constructor(user, url) {
    this.to = user.email;
    this.firstName = user.fullName.split(' ')[0];
    this.url = url;
    this.from = `Amrith <${process.env.EMAIL_FROM}>`;
  }

  newTransport() {
    if (process.env.NODE_ENV === 'development') {
      return nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: process.env.EMAIL_PORT,
        auth: {
          user: process.env.EMAIL_USERNAME,
          pass: process.env.EMAIL_PASSWORD
        }
      });
    }
    else {
      return nodemailer.createTransport({
        host: process.env.BREVO_HOST,
        port: process.env.BREVO_PORT,
        secure: false,
        auth: {
          user: process.env.BREVO_USER,
          pass: process.env.BREVO_APIKEY
        }
      });
    }
  }

  async send(template, subject) {
    const mailOptions = {
      from: this.from,
      to: this.to,
      subject,
      html: template,
      text: htmlToText.convert(template)
    }

    await this.newTransport().sendMail(mailOptions);
  }

  async sendWelcome() {
    const mailTemplate = `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f4f4f4; border: 1px solid #ddd;">
      <div style="text-align: center; padding: 10px 0;">
          <img src="https://i.imgur.com/XK2w1zZ.png" alt="EchoNet" style="max-width: 150px;">
      </div>
      <div style="background-color: #ffffff; padding: 30px; border-radius: 8px;">
          <h1 style="color: #333;">Welcome to EchoNet!</h1>
          <p style="color: #666; line-height: 1.5;">
              Hi ${this.firstName},
          </p>
          <p style="color: #666; line-height: 1.5;">
              Thank you for joining EchoNet! We're excited to have you on board. Explore and connect with others on our platform. 
              If you have any questions, feel free to reach out to our support team.
          </p>
          <div style="text-align: center; margin: 20px 0;">
              <a href="${this.url}" style="background-color: #d9534f; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">
                  Get Started
              </a>
          </div>
          <p style="color: #666; line-height: 1.5;">
              If you have any questions or need assistance, we're here to help. 
              Enjoy exploring EchoNet!
          </p>
      </div>
      <div style="text-align: center; padding: 10px 0; font-size: 12px; color: #888;">
          <p>EchoNet, 123 Social Avenue, Cityname</p>
          <p>Follow us: 
              <a href="https://linkedin.com/in/amrith-bharath-v-s-278542258/" style="color: #d9534f;">LinkedIn</a> | 
              <a href="https://github.com/amrith-git-01" style="color: #d9534f;">GitHub</a>
          </p>
      </div>
    </div>`;
    await this.send(mailTemplate, "Welcome to EchoNet!");
  }

  async sendPasswordReset() {
    const mailTemplate = `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f4f4f4; border: 1px solid #ddd;">
        <div style="text-align: center; padding: 10px 0;">
            <img src="https://i.imgur.com/your-logo.png" alt="Commercial Court Research Engine" style="max-width: 150px;">
        </div>
        <div style="background-color: #ffffff; padding: 30px; border-radius: 8px;">
            <h1 style="color: #333;">Reset Your Password</h1>
            <p style="color: #666; line-height: 1.5;">
                Hi ${this.firstName},
            </p>
            <p style="color: #666; line-height: 1.5;">
                We received a request to reset your password for your Commercial Court Research Engine account. Click the button below to reset your password. This link is valid for only 10 minutes.
            </p>
            <div style="text-align: center; margin: 20px 0;">
                <a href="${this.url}" style="background-color: #d9534f; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">
                    Reset Password
                </a>
            </div>
            <p style="color: #666; line-height: 1.5;">
                If you did not request this, please ignore this email or contact support if you have concerns.
            </p>
        </div>
        <div style="text-align: center; padding: 10px 0; font-size: 12px; color: #888;">
            <p>Commercial Court Research Engine, 123 Legal Avenue, Cityname</p>
            <p>Follow us: 
                <a href="https://linkedin.com/company" style="color: #d9534f;">LinkedIn</a> | 
                <a href="https://github.com/company" style="color: #d9534f;">GitHub</a>
            </p>
        </div>
    </div>`;

    await this.send(mailTemplate, "Reset Your Password");
  }
}