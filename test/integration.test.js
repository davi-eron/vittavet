import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { test } from 'node:test';

async function launch(t, args = []) {
  const server = spawn(process.execPath, ['server.js', ...args], {
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', DB_PATH: ':memory:', ADMIN_EMAIL: 'admin@test.local', ADMIN_PASSWORD: 'Test-admin-123' },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  t.after(() => server.kill());
  const address = await new Promise((resolve, reject) => {
    let output = '';
    server.stdout.on('data', chunk => {
      output += chunk;
      const match = output.match(/Local: (http:\/\/(?:localhost|127\.0\.0\.1):\d+)/);
      if (match) resolve(match[1].replace('localhost', '127.0.0.1'));
    });
    server.on('error', reject);
    server.on('exit', code => reject(new Error('Servidor encerrou com código ' + code)));
  });

  async function request(path, { cookie, method = 'GET', body, status = 200 } = {}) {
    const response = await fetch(address + '/api/' + path, {
      method,
      headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body && JSON.stringify(body)
    });
    const result = await response.json();
    assert.equal(response.status, status, path + ': ' + JSON.stringify(result));
    return { result, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }

  return { address, request };
}

test('fluxo da clínica com administração e dois tutores', { timeout: 15000 }, async t => {
  const { address, request } = await launch(t);
  const html = await fetch(address);
  assert.equal(html.status, 200);
  assert.match(await html.text(), /Casa dos Animais/);
  for (const file of ['app.js', 'styles.css', 'icons.js']) {
    assert.equal((await fetch(address + '/' + file)).status, 200);
  }
  assert.deepEqual((await request('config')).result, { demo: null });
  await request('me', { status: 401 });
  await request('login', { method: 'POST', body: { email: 'admin@test.local', password: 'incorreta' }, status: 401 });
  const login = async (email, password) => (await request('login', { method: 'POST', body: { email, password } })).cookie;
  const admin = await login('admin@test.local', 'Test-admin-123');
  for (const name of ['Maria', 'João']) {
    await request('users', { cookie: admin, method: 'POST', body: { name, email: name + '@tutor.local', password: 'Test-tutor-123', role: 'tutor' } });
  }
  const { result: users } = await request('users', { cookie: admin });
  const maria = users.find(user => user.name === 'Maria');
  const joao = users.find(user => user.name === 'João');
  assert.ok(users.every(user => !('password' in user)));
  await request('users/' + maria.id, { cookie: admin, method: 'PUT', body: { ...maria, name: 'Maria Lima' } });
  const tutor = await login(maria.email, 'Test-tutor-123');
  const other = await login(joao.email, 'Test-tutor-123');
  await request('users', { cookie: tutor, status: 403 });
  await request('dashboard', { cookie: tutor, status: 403 });
  await request('pets', { cookie: admin, method: 'POST', body: { name: 'Luna', species: 'Canina', owner_id: maria.id } });
  const { result: pets } = await request('pets', { cookie: tutor });
  assert.equal(pets[0].owner_name, 'Maria Lima');
  assert.deepEqual((await request('pets', { cookie: other })).result, []);
  const { result: services } = await request('services', { cookie: tutor });
  const appointment = {
    pet_id: pets[0].id, scheduled_at: (new Date().getUTCFullYear() + 1) + '-06-15T14:00',
    services: services.slice(0, 2).map(service => service.id)
  };
  await request('appointments', { cookie: other, method: 'POST', body: appointment, status: 404 });
  await request('appointments', { cookie: tutor, method: 'POST', body: appointment });
  await request('appointments', { cookie: tutor, method: 'POST', body: appointment });
  assert.deepEqual((await request('appointments', { cookie: other })).result, []);
  const { result: notices } = await request('notifications', { cookie: admin });
  assert.equal(notices.length, 2);
  assert.equal(notices[0].services.split(', ').length, 2);
  await request('appointments/' + notices[0].id + '/read', { cookie: admin, method: 'PATCH', body: {} });
  assert.equal((await request('notifications', { cookie: admin })).result.length, 1);
  await request('appointments/' + notices[0].id, { cookie: admin, method: 'PATCH', body: { status: 'Confirmada' } });
  await request('appointments/' + notices[1].id, { cookie: admin, method: 'PATCH', body: { status: 'Confirmada' }, status: 409 });
  assert.ok((await request('appointments', { cookie: tutor })).result.some(row => row.status === 'Confirmada'));

  await request('stock', { cookie: admin, method: 'POST', body: { name: 'Shampoo', category: 'Higiene', quantity: 2, minimum: 4 } });
  const { result: dashboard } = await request('dashboard', { cookie: admin });
  assert.equal(dashboard.low[0].name, 'Shampoo');
  await request('posts', { cookie: tutor, method: 'POST', body: { body: 'A Luna adorou a consulta.' } });
  const { result: posts } = await request('posts', { cookie: other });
  const post = 'posts/' + posts[0].id;
  await request(post + '/like', { cookie: other, method: 'POST', body: {} });
  await request(post + '/comment', { cookie: other, method: 'POST', body: { body: 'Que legal!' } });
  const { result: feed } = await request('posts', { cookie: tutor });
  assert.equal(feed[0].likes, 1);
  assert.equal(feed[0].comments[0].author, 'João');
  await request(post, { cookie: other, method: 'DELETE', status: 403 });
  await request('users/' + joao.id, { cookie: admin, method: 'DELETE' });
  await request('me', { cookie: other, status: 401 });
});

test('demonstração da Casa dos Animais com dados e sessão independentes', { timeout: 15000 }, async t => {
  const { address, request } = await launch(t, ['--demo']);
  const { result: { demo } } = await request('config');
  const login = async email => (await request('login', { method: 'POST', body: { email, password: demo.password } })).cookie;
  const gestor = await login(demo.admin);
  const tutora = await login(demo.tutor);
  assert.match(gestor, /^demo_session=/);
  assert.match(tutora, /^demo_session=/);
  await request('me', { cookie: tutora.replace('demo_session=', 'session='), status: 401 });
  const { result: dashboard } = await request('dashboard', { cookie: gestor });
  assert.equal(dashboard.tutors, 8);
  assert.equal(dashboard.pets, 9);
  assert.equal(dashboard.low.length, 4);
  assert.equal(dashboard.pending, 3);
  assert.ok(dashboard.upcoming.length > 0);
  assert.equal((await request('stock', { cookie: gestor })).result.length, 18);
  assert.equal((await request('posts', { cookie: tutora })).result.length, 4);
  assert.equal((await request('notifications', { cookie: gestor })).result.length, 3);
  const { result: pets } = await request('pets', { cookie: tutora });
  assert.deepEqual(pets.map(pet => pet.name), ['Luna', 'Nina']);
  const { result: visits } = await request('appointments', { cookie: tutora });
  assert.ok(visits.some(visit => visit.pet_name === 'Luna' && visit.status === 'Confirmada' && visit.services.includes('Vacinação')));
  await request('stock', { cookie: tutora, status: 403 });
  const image = await fetch(address + '/casa-hero.webp');
  assert.equal(image.headers.get('content-type'), 'image/webp');
  assert.ok((await image.arrayBuffer()).byteLength > 0);
});
