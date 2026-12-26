// Stands in for Resend, so tests never send a real email. GET / lists what it was asked to send.
import { createServer } from 'node:http';

const sent = [];
createServer(async (request, response) => {
  const reply = (status, body) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  if (request.method === 'GET') return reply(200, sent);
  let body = '';
  for await (const chunk of request) body += chunk;
  const email = JSON.parse(body);
  if (email.text.includes('please fail')) return reply(403, { name: 'validation_error', message: 'Refused on purpose', statusCode: 403 });
  sent.push(email);
  reply(200, { id: 'test' });
}).listen(4399);
