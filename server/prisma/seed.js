
const { PrismaClient } = require('../src/generated/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Starting the seeding process...');

    // Use upsert to be idempotent. This will create the templates if they don't exist,
    // or update them if they do. This is crucial for ensuring the database always
    // reflects the correct template content defined in the code.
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
                         <a href="{{link}}" style="background-color: #007bff; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-size: 16px;">Set Your Password</a>
                     </div>
                     <p>If the button doesn't work, you can copy and paste the following link into your browser:</p>
                     <p style="word-break: break-all; text-align: center; font-size: 12px;"><a href="{{link}}">{{link}}</a></p>
                     <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                     <p style="font-size: 12px; color: #999; text-align: center;">If you did not request to join KalaKrut, please ignore this email.</p>
                 </div>
             </div>
            `
        },
        {
            name: 'Password Reset',
            type: 'PASSWORD_RESET',
            subject: 'Your KalaKrut Password Reset Request',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Password Reset Request</h1>
                    <p>Hello {{name}},</p>
                    <p>We received a request to reset the password for your KalaKrut account. Please click the button below to choose a new password. This link is valid for the next hour.</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="{{resetLink}}" style="background-color: #007bff; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-size: 16px;">Reset Your Password</a>
                    </div>
                    <p>If the button doesn't work, you can copy and paste the following link into your browser:</p>
                    <p style="word-break: break-all; text-align: center; font-size: 12px;"><a href="{{resetLink}}">{{resetLink}}</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">If you did not request a password reset, please ignore this email.</p>
                </div>
            </div>
            `
        },
    ];

    for (const template of templates) {
        await prisma.emailTemplate.upsert({
            where: { type: template.type },
            update: {
                name: template.name,
                subject: template.subject,
                body: template.body,
            },
            create: {
                name: template.name,
                type: template.type,
                subject: template.subject,
                body: template.body,
            },
        });
        console.log(`Upserted template: ${template.name}`);
    }

    console.log('Seeding process finished.');
}

main()
    .catch((e) => {
        console.error('An error occurred during seeding:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
