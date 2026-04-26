const { PrismaClient } = require('../src/generated/client');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding email templates...');

  const templates = [
    {
      name: 'Welcome & Account Activation',
      type: 'ACCOUNT_ACTIVATION',
      subject: 'Welcome to KalaKrut! Your Account is Ready.',
      body: `
        <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
            <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                <h1 style="color: #444; text-align: center;">Welcome to KalaKrut, {{name}}!</h1>
                <p>We are thrilled to have you join our community. Your request to join as a/an <strong>{{role}}</strong> has been approved.</p>
                <p>To get started, please set a password for your account by clicking the button below. This link is valid for the next 24 hours.</p>
                <div style="text-align: center; margin: 30px 0;">
                    <a href="{{link}}" style="background-color: #007bff; color: #ffffff; padding: 15px 25px; text-decoration: none; border-radius: 5px; font-size: 16px;">Set Your Password</a>
                </div>
                <p>If you're having trouble with the button, you can also copy and paste this link into your browser:</p>
                <p style="word-break: break-all; font-size: 12px;"><a href="{{link}}">{{link}}</a></p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                <h2 style="color: #444;">Here are a few tips to get you started:</h2>
                <ul>
                    {{roleSpecificTips}}
                    <li><strong>Complete Your Profile:</strong> A complete profile helps others find and connect with you.</li>
                    <li><strong>Explore:</strong> Check out the latest gigs, collaborations, and community discussions.</li>
                </ul>
                <p>Welcome to the community!</p>
                <p><em>— The KalaKrut Team</em></p>
            </div>
        </div>
      `,
    },
    {
      name: 'Password Reset',
      type: 'PASSWORD_RESET',
      subject: 'Password Reset Request for Your KalaKrut Account',
      body: `
      <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
          <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
              <h1 style="color: #444; text-align: center;">Password Reset Request</h1>
              <p>Hello {{name}},</p>
              <p>We received a request to reset the password for your KalaKrut account. You can reset your password by clicking the button below. This link is valid for the next hour.</p>
              <div style="text-align: center; margin: 30px 0;">
                  <a href="{{link}}" style="background-color: #dc3545; color: #ffffff; padding: 15px 25px; text-decoration: none; border-radius: 5px; font-size: 16px;">Reset Your Password</a>
              </div>
              <p>If you're having trouble with the button, you can also copy and paste this link into your browser:</p>
              <p style="word-break: break-all; font-size: 12px;"><a href="{{link}}">{{link}}</a></p>
              <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
              <p style="font-size: 12px; color: #777;">If you did not request a password reset, please ignore this email. Your account is still secure. Please do not forward this email to anyone.</p>
              <p>Thank you,</p>
              <p><em>— The KalaKrut Team</em></p>
          </div>
      </div>
      `,
    },
  ];

  for (const template of templates) {
    await prisma.emailTemplate.upsert({
      where: { type: template.type },
      update: { ...template },
      create: { ...template },
    });
    console.log(`Upserted template: ${template.name}`);
  }

  console.log('Seeding finished.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
