import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import test from 'node:test';

// Minimal plaintext SMTP stub: enough of EHLO/AUTH/MAIL/RCPT/DATA for Nodemailer.
test('contact notice is delivered through Gmail SMTP when Resend is not configured', async () => {
  const received: string[] = [];
  const smtp = createServer((socket) => {
    let buffer = '';
    let inData = false;
    let authStage = 0;
    socket.write('220 clinic.test ESMTP ready\r\n');
    socket.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      let lineIndex = buffer.indexOf('\r\n');
      while (lineIndex >= 0) {
        const line = buffer.slice(0, lineIndex);
        buffer = buffer.slice(lineIndex + 2);
        if (inData) {
          if (line === '.') {
            inData = false;
            received.push(dataLines.join('\r\n'));
            dataLines.length = 0;
            socket.write('250 2.0.0 Ok: queued as TESTSMTP1\r\n');
          } else {
            dataLines.push(line);
          }
        } else if (authStage === 1) {
          authStage = 2;
          socket.write('334 UGFzc3dvcmQ6\r\n');
        } else if (authStage === 2) {
          authStage = 0;
          socket.write('235 2.7.0 Authentication successful\r\n');
        } else {
          const command = line.toUpperCase();
          if (command.startsWith('EHLO') || command.startsWith('HELO')) {
            socket.write('250-clinic.test greets\r\n250-AUTH LOGIN\r\n250 OK\r\n');
          } else if (command.startsWith('AUTH LOGIN')) {
            authStage = 1;
            socket.write('334 VXNlcm5hbWU6\r\n');
          } else if (command.startsWith('MAIL FROM')) {
            socket.write('250 2.1.0 Ok\r\n');
          } else if (command.startsWith('RCPT TO')) {
            socket.write('250 2.1.5 Ok\r\n');
          } else if (command === 'DATA') {
            inData = true;
            dataLines.length = 0;
            socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
          } else if (command === 'QUIT') {
            socket.end('221 2.0.0 Bye\r\n');
            return;
          } else {
            socket.write('250 2.0.0 Ok\r\n');
          }
        }
        lineIndex = buffer.indexOf('\r\n');
      }
    });
  });
  const dataLines: string[] = [];
  await new Promise<void>((resolve) => smtp.listen(0, '127.0.0.1', resolve));
  const { port } = smtp.address() as AddressInfo;

  process.env.RESEND_API_KEY = '';
  process.env.VERIFIED_SENDER_EMAIL = '';
  process.env.GMAIL_USER = '';
  process.env.GMAIL_PASS = '';
  process.env.GMAIL_APP_PASSWORD = '';
  process.env.SMTP_HOST = '127.0.0.1';
  process.env.SMTP_PORT = String(port);
  process.env.SMTP_SECURE = 'false';
  process.env.SMTP_USER = 'vishalphysioclinic@gmail.com';
  process.env.SMTP_PASS = 'test-app-password';
  process.env.MAIL_FROM = 'vishalphysioclinic@gmail.com';
  process.env.CLINIC_EMAIL = 'vishalphysioclinic@gmail.com';

  try {
    const mailer = await import('../src/services/mailer.js');
    await mailer.sendContactNotice({
      name: 'SMTP Visitor',
      email: 'visitor@example.test',
      message: 'Please send this through SMTP.',
    }, 'smtp-test-key', 'VPC-ENQ-SMTP-001');

    assert.equal(received.length, 1);
    const raw = received[0];
    assert.match(raw, /To: vishalphysioclinic@gmail\.com/);
    assert.match(raw, /Reply-To: visitor@example\.test/);
    assert.match(raw, /Please send this through SMTP\./);
    assert.match(raw, /Sender Email: visitor@example\.test/);
    assert.match(raw, /Enquiry ID: VPC-ENQ-SMTP-001/);
    assert.match(raw, /New Contact Enquiry/);
  } finally {
    await new Promise<void>((resolve) => smtp.close(() => resolve()));
  }
});
