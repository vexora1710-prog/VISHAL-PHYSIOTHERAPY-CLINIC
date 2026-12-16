import assert from 'node:assert/strict';
import test from 'node:test';

test('appointment and contact notices use Resend safely and report provider failure', async () => {
  process.env.RESEND_API_KEY = 're_test_mock_key';
  process.env.VERIFIED_SENDER_EMAIL = 'notifications@example.test';
  process.env.CLINIC_EMAIL = 'vishalphysioclinic@gmail.com';
  process.env.SMTP_USER = 'smtp-user@example.test';
  process.env.SMTP_PASS = 'smtp-app-password';

  const mailer = await import('../src/services/mailer.js');
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  let failureResponse: Response | null = null;
  globalThis.fetch = async (input, init) => {
    requests.push({ url: String(input), init });
    return failureResponse
      ? failureResponse
      : new Response(JSON.stringify({ id: `mock-email-${requests.length}` }), { status: 200 });
  };

  try {
    await mailer.sendAppointmentNotice({
      bookingId: 'VPC-TEST-001',
      name: 'Sample Patient',
      age: 35,
      gender: 'Female',
      email: 'patient@example.test',
      phone: '+91 90000 00000',
      date: '2030-01-15',
      treatment: 'Spine Care',
      healthConcern: '<script>sample</script>',
      notes: 'Additional note',
      consent: true,
      createdAt: new Date('2030-01-01T10:00:00.000Z'),
    }, 'appointment-test-key');

    await mailer.sendContactNotice({
      name: 'Visitor\r\nInjected: header',
      email: 'visitor@example.test',
      message: 'Please contact me.',
    }, 'contact-test-key', 'VPC-ENQ-TEST-001');

    const appointment = JSON.parse(String(requests[0].init?.body)) as {
      from: string;
      to: string[];
      subject: string;
      reply_to: string;
      text: string;
      html: string;
      attachments: Array<{ content_id: string; content: string }>;
    };
    assert.equal(requests[0].url, 'https://api.resend.com/emails');
    assert.equal(appointment.from, 'Vishal Physiotherapy Clinic <notifications@example.test>');
    assert.deepEqual(appointment.to, ['vishalphysioclinic@gmail.com']);
    assert.equal(appointment.subject, 'NEW APPOINTMENT REQUEST – Sample Patient');
    assert.equal(appointment.reply_to, 'patient@example.test');
    for (const field of [
      'Patient Full Name: Sample Patient',
      'Email Address: patient@example.test',
      'Mobile Number: +91 90000 00000',
      'Age: 35',
      'Gender: Female',
      'Preferred Appointment Date:',
      'Selected Treatment: Spine Care',
      'Brief Description of Health Concern:',
      'Additional Notes: Additional note',
      'Consent Status: Granted',
      'Submission Date and Time:',
    ]) {
      assert.ok(appointment.text.includes(field), `Expected appointment email to include ${field}`);
    }
    assert.ok(appointment.html.includes('&lt;script&gt;sample&lt;/script&gt;'));
    assert.equal(appointment.attachments[0].content_id, 'clinic-logo');
    assert.ok(appointment.attachments[0].content.length > 0);
    assert.equal(new Headers(requests[0].init?.headers).get('Idempotency-Key'), 'appointment-test-key');

    const contact = JSON.parse(String(requests[1].init?.body)) as {
      from: string;
      to: string[];
      subject: string;
      reply_to: string;
      text: string;
      html: string;
    };
    assert.equal(contact.from, 'Vishal Physiotherapy Clinic <notifications@example.test>');
    assert.deepEqual(contact.to, ['vishalphysioclinic@gmail.com']);
    assert.equal(contact.subject, 'New Contact Enquiry – Vishal Physiotherapy Clinic');
    assert.equal(contact.reply_to, 'visitor@example.test');
    assert.ok(contact.text.includes('Sender Name: Visitor'));
    assert.ok(contact.text.includes('Sender Email: visitor@example.test'));
    assert.ok(contact.text.includes('Enquiry ID: VPC-ENQ-TEST-001'));
    assert.ok(contact.text.includes('Please contact me.'));
    assert.ok(contact.html.includes('Submission Date and Time'));
    assert.equal(new Headers(requests[1].init?.headers).get('Idempotency-Key'), 'contact-test-key');

    await mailer.sendAppointmentAcknowledgement({
      bookingId: 'VPC-TEST-001',
      name: 'Sample Patient',
      email: 'patient@example.test',
      date: '2030-01-15',
      treatment: 'Spine Care',
      createdAt: new Date('2030-01-01T10:00:00.000Z'),
    }, 'appointment-ack-key');

    const acknowledgement = JSON.parse(String(requests[2].init?.body)) as {
      to: string[];
      subject: string;
      reply_to: string;
      text: string;
    };
    assert.deepEqual(acknowledgement.to, ['patient@example.test']);
    assert.equal(acknowledgement.subject, 'Appointment Request Received – Vishal Physiotherapy Clinic');
    assert.equal(acknowledgement.reply_to, 'vishalphysioclinic@gmail.com');
    assert.ok(acknowledgement.text.includes('Your appointment request has been received. The clinic will contact you to confirm your appointment. This is not a confirmed appointment.'));
    assert.ok(acknowledgement.text.includes('Booking Reference: VPC-TEST-001'));

    failureResponse = new Response(JSON.stringify({ message: 'invalid API key' }), { status: 401 });
    assert.deepEqual(
      mailer.emailFailureDiagnostics(new Error('private provider response')),
      { code: 'EMAIL_DELIVERY_FAILED' },
    );
    await assert.rejects(
      mailer.sendContactNotice({ name: 'Visitor', email: 'visitor@example.test', message: 'Hello there.' }),
      (error: unknown) => {
        assert.deepEqual(mailer.emailFailureDiagnostics(error), {
          code: 'EMAIL_PROVIDER_HTTP_401',
          providerStatus: 401,
          providerCategory: 'RESEND_AUTHENTICATION_REJECTED',
        });
        return true;
      },
    );

    failureResponse = new Response(
      JSON.stringify({ message: 'The sender domain is not verified: private.example.test' }),
      { status: 422 },
    );
    await assert.rejects(
      mailer.sendContactNotice({ name: 'Visitor', email: 'visitor@example.test', message: 'Hello there.' }),
      (error: unknown) => {
        assert.deepEqual(mailer.emailFailureDiagnostics(error), {
          code: 'EMAIL_PROVIDER_HTTP_422',
          providerStatus: 422,
          providerCategory: 'RESEND_SENDER_DOMAIN_UNVERIFIED',
        });
        assert.ok(!JSON.stringify(mailer.emailFailureDiagnostics(error)).includes('private.example.test'));
        return true;
      },
    );

    failureResponse = new Response(
      JSON.stringify({ message: 'Invalid recipient email address.' }),
      { status: 422 },
    );
    await assert.rejects(
      mailer.sendContactNotice({ name: 'Visitor', email: 'visitor@example.test', message: 'Hello there.' }),
      (error: unknown) => mailer.emailFailureDiagnostics(error).providerCategory === 'RESEND_RECIPIENT_REJECTED',
    );

    failureResponse = new Response(JSON.stringify({ message: 'Rate limit exceeded.' }), { status: 429 });
    await assert.rejects(
      mailer.sendContactNotice({ name: 'Visitor', email: 'visitor@example.test', message: 'Hello there.' }),
      (error: unknown) => mailer.emailFailureDiagnostics(error).providerCategory === 'RESEND_RATE_LIMITED',
    );
    assert.equal(
      mailer.emailFailureMessage(new Error('private provider response')),
      'We could not send your request right now. Please try again later or contact the clinic by phone.',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
