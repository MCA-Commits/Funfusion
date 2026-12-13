'use strict';

const net = require('net');
const tls = require('tls');

function readSmtpReply(socket) {
  return new Promise((resolve, reject) => {
    let buffer = '';
    function onData(chunk) {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      const completeLines = lines.slice(0, -1);
      for (let i = 0; i < completeLines.length; i++) {
        const line = completeLines[i];
        if (/^\d{3}\s/.test(line)) {
          cleanup();
          resolve({ code: Number(line.slice(0, 3)), line: buffer.trim() });
          return;
        }
      }
    }
    function onErr(err) {
      cleanup();
      reject(err);
    }
    function cleanup() {
      socket.removeListener('data', onData);
      socket.removeListener('error', onErr);
    }
    socket.on('data', onData);
    socket.once('error', onErr);
  });
}

async function sendSmtpCommand(socket, command, expectedCodes) {
  if (command !== null) {
    socket.write(`${command}\r\n`);
  }
  const reply = await readSmtpReply(socket);
  if (!expectedCodes.includes(reply.code)) {
    throw new Error(`SMTP error (${reply.code}): ${reply.line}`);
  }
  return reply;
}

/**
 * Minimal zero-dependency SMTP sender supporting SMTPS (465) and AUTH LOGIN.
 */
async function sendMailViaSmtp(smtpConfig, { to, subject, text }) {
  const port = Number(smtpConfig.port) || 587;
  const socket = smtpConfig.secure || port === 465
    ? tls.connect({ host: smtpConfig.host, port, rejectUnauthorized: true })
    : net.createConnection({ host: smtpConfig.host, port });

  socket.setTimeout(10000);
  await new Promise((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('secureConnect', resolve);
    socket.once('error', reject);
    socket.once('timeout', () => reject(new Error('SMTP connection timeout')));
  });

  try {
    await sendSmtpCommand(socket, null, [220]);
    await sendSmtpCommand(socket, 'EHLO funfusion.local', [250]);

    if (smtpConfig.user && smtpConfig.pass) {
      await sendSmtpCommand(socket, 'AUTH LOGIN', [334]);
      await sendSmtpCommand(socket, Buffer.from(smtpConfig.user, 'utf8').toString('base64'), [334]);
      await sendSmtpCommand(socket, Buffer.from(smtpConfig.pass, 'utf8').toString('base64'), [235]);
    }

    const fromAddr = smtpConfig.from || smtpConfig.user || 'no-reply@funfusion.local';
    await sendSmtpCommand(socket, `MAIL FROM:<${fromAddr}>`, [250]);
    await sendSmtpCommand(socket, `RCPT TO:<${to}>`, [250, 251]);
    await sendSmtpCommand(socket, 'DATA', [354]);

    const body = [
      `From: FunFusion <${fromAddr}>`,
      `To: <${to}>`,
      `Subject: ${subject}`,
      'Content-Type: text/plain; charset=utf-8',
      '',
      text,
      '.'
    ].join('\r\n');
    await sendSmtpCommand(socket, body, [250]);
    await sendSmtpCommand(socket, 'QUIT', [221]);
  } finally {
    socket.destroy();
  }
}

/**
 * Create a password-reset code dispatcher honoring production/SMTP vs local dev behavior.
 */
function createMailer(options) {
  const opts = options || {};
  const smtp = opts.smtp || {};
  const isProduction = Boolean(opts.isProduction);
  const onResetCode = typeof opts.onResetCode === 'function' ? opts.onResetCode : null;

  function isSmtpConfigured() {
    return Boolean(smtp.host);
  }

  async function sendPasswordResetCode(email, code, expiresMinutes) {
    if (onResetCode) {
      onResetCode({ email, code, expiresMinutes });
    }

    if (isSmtpConfigured()) {
      await sendMailViaSmtp(smtp, {
        to: email,
        subject: 'FunFusion Password Reset Verification Code',
        text: `Your FunFusion password reset code is: ${code}\n\nThis code expires in ${expiresMinutes} minutes. If you did not request a reset, you can ignore this message.`
      });
      return { delivered: true, mode: 'smtp' };
    }

    if (!isProduction && !opts.silentConsole) {
      console.log(`[FunFusion Dev Mailer] Password reset code for ${email}: ${code} (expires in ${expiresMinutes} min)`);
      return { delivered: true, mode: 'console' };
    }

    return { delivered: false, mode: 'unconfigured' };
  }

  return {
    isSmtpConfigured,
    sendPasswordResetCode
  };
}

module.exports = {
  createMailer
};
