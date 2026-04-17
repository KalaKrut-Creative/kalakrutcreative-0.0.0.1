      import sgMail from '@sendgrid/mail';

      const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
      if (SENDGRID_API_KEY) {
        sgMail.setApiKey(SENDGRID_API_KEY);
      }

      async function sendEmail(to, from, subject, text, html) {
        if (!SENDGRID_API_KEY) {
          return { success: false, error: new Error('SENDGRID_API_KEY is not configured') };
        }

        const sender = from || process.env.SENDGRID_FROM_EMAIL;
        if (!sender) {
          return { success: false, error: new Error('No sender email configured') };
        }

        const msg = {
          to,
          from: sender,
          subject,
          text,
          html,
        };

        try {
          await sgMail.send(msg);
          console.log('Email sent successfully');
          return { success: true };
        } catch (error) {
          console.error('Error sending email:', error);
          if (error.response) {
            console.error(error.response.body);
          }
          return { success: false, error };
        }
      }

      export { sendEmail };
