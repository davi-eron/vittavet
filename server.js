import { createServer } from 'node:http';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { readFileSync, mkdirSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { demoAccounts, seedDemo } from './demo.js';

const file = name => new URL(name, import.meta.url);
const demo = process.argv.includes('--demo');
const dbPath = demo ? ':memory:' : process.env.DB_PATH;
const sessionCookie = demo ? 'demo_session' : 'session';
if (!dbPath) mkdirSync(file('data/'), { recursive: true });
const db = new DatabaseSync(dbPath || fileURLToPath(file('data/clinic.sqlite')));
db.exec(readFileSync(file('schema.sql'), 'utf8'));
const all = (sql, ...args) => db.prepare(sql).all(...args);
const get = (sql, ...args) => db.prepare(sql).get(...args);
const run = (sql, ...args) => db.prepare(sql).run(...args);

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}

for (const service of ['Consulta clínica', 'Vacinação', 'Retorno', 'Exames']) {
  run('INSERT OR IGNORE INTO services(name) VALUES (?)', service);
}
if (demo) {
  seedDemo(db, hashPassword);
} else if (!get("SELECT id FROM users WHERE role = 'admin'")) {
  const credentials = process.env.ADMIN_PASSWORD || randomBytes(12).toString('base64url');
  if (credentials.length < 8) throw new Error('ADMIN_PASSWORD precisa ter ao menos 8 caracteres.');
  const email = process.env.ADMIN_EMAIL || 'admin@casadosanimais.local';
  run('INSERT INTO users(name,email,password,role) VALUES (?,?,?,?)',
    'Administração', email, hashPassword(credentials), 'admin');
  console.log('Administrador inicial:', email);
  if (!process.env.ADMIN_PASSWORD) console.log('Senha inicial gerada:', credentials);
}

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const required = (value, label, max = 120) => {
  const result = typeof value === 'string' ? value.trim() : '';
  if (!result || result.length > max) fail(400, 'Confira o campo ' + label + '.');
  return result;
};
const optional = (value, max = 120) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const number = (value, min = 0) => {
  const result = Number(value);
  if (value === '' || value == null || !Number.isSafeInteger(result) || result < min) fail(400, 'Informe um número válido.');
  return result;
};
const option = (value, values) => {
  if (!values.includes(value)) fail(400, 'Selecione uma opção válida.');
  return value;
};
const statuses = ['Solicitada', 'Confirmada', 'Concluída', 'Cancelada'];
const categories = ['Medicamento', 'Ração', 'Brinquedo', 'Coleira e acessórios', 'Higiene', 'Outros'];
const tokenHash = token => createHash('sha256').update(token).digest('hex');
const selectUser = 'SELECT id,name,email,role FROM users';
const appointments = `SELECT a.*, p.name AS pet_name, u.name AS owner_name,
  GROUP_CONCAT(s.name, ', ') AS services
  FROM appointments a JOIN pets p ON p.id = a.pet_id JOIN users u ON u.id = p.owner_id
  JOIN appointment_services aps ON aps.appointment_id = a.id JOIN services s ON s.id = aps.service_id`;

async function readBody(req) {
  let data = '';
  for await (const chunk of req.setEncoding('utf8')) {
    data += chunk;
    if (Buffer.byteLength(data) > 16384) fail(413, 'Envio muito grande.');
  }
  try {
    const body = JSON.parse(data);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body;
  } catch { fail(400, 'Dados inválidos.'); }
}

function listPosts(user) {
  const posts = all(`SELECT p.*, u.name AS author,
    (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS likes,
    EXISTS(SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = ?) AS liked
    FROM posts p JOIN users u ON u.id = p.author_id ORDER BY p.id DESC LIMIT 100`, user.id);
  const comments = db.prepare(`SELECT c.*, u.name AS author FROM comments c JOIN users u
    ON u.id = c.author_id WHERE c.post_id = ? ORDER BY c.id`);
  return posts.map(post => ({ ...post, comments: comments.all(post.id) }));
}

function manageUser(method, id, b, actor) {
  if (method === 'GET') return all(selectUser + ' ORDER BY name');
  const existing = id && get(selectUser + ' WHERE id = ?', id);
  if (id && !existing) fail(404, 'Usuário não encontrado.');
  if (method === 'DELETE' && id) {
    if (id === actor.id) fail(400, 'Sua conta ativa não pode ser excluída.');
    run('DELETE FROM users WHERE id = ?', id);
    return {};
  }
  if (!((method === 'POST' && !id) || (method === 'PUT' && id))) fail(405, 'Operação inválida.');
  const name = required(b.name, 'nome');
  const email = required(b.email, 'e-mail').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Informe um e-mail válido.');
  const role = option(b.role, ['admin', 'tutor']);
  if (id === actor.id && role !== 'admin') fail(400, 'Sua conta ativa precisa manter o perfil administrador.');
  if (role !== 'tutor' && id && get('SELECT id FROM pets WHERE owner_id = ?', id)) {
    fail(400, 'Transfira os animais antes de alterar o perfil do tutor.');
  }
  let password;
  if (!id || b.password) {
    if (typeof b.password !== 'string' || b.password.length < 8 || b.password.length > 128) {
      fail(400, 'Use uma senha de 8 a 128 caracteres.');
    }
    password = hashPassword(b.password);
  }
  if (!id) run('INSERT INTO users(name,email,password,role) VALUES (?,?,?,?)', name, email, password, role);
  else {
    run('UPDATE users SET name=?,email=?,role=?,password=COALESCE(?,password) WHERE id=?', name, email, role, password ?? null, id);
    if (password) run('DELETE FROM sessions WHERE user_id = ?', id);
  }
  return {};
}

const resources = {
  pets: {
    list: 'SELECT p.*, u.name AS owner_name FROM pets p JOIN users u ON u.id = p.owner_id',
    fields: ['name', 'species', 'breed', 'birth_date', 'owner_id'],
    values(b) {
      const owner = number(b.owner_id, 1);
      if (!get("SELECT id FROM users WHERE id=? AND role='tutor'", owner)) fail(400, 'Selecione um tutor cadastrado.');
      const birth = optional(b.birth_date);
      if (birth && (!/^\d{4}-\d{2}-\d{2}$/.test(birth) || !get("SELECT date(?) = ? AS valid", birth, birth).valid)) fail(400, 'Informe uma data válida.');
      return [required(b.name, 'nome'), required(b.species, 'espécie'), optional(b.breed), birth, owner];
    }
  },
  stock: {
    list: 'SELECT * FROM stock',
    fields: ['name', 'category', 'brand', 'quantity', 'minimum'],
    values(b) {
      return [required(b.name, 'nome'), option(b.category, categories), optional(b.brand), number(b.quantity), number(b.minimum)];
    }
  }
};

function createAppointment(body, user) {
  const pet = get('SELECT * FROM pets WHERE id=?', number(body.pet_id, 1));
  if (!pet || (user.role !== 'admin' && pet.owner_id !== user.id)) fail(404, 'Animal não encontrado.');
  const scheduled = required(body.scheduled_at, 'data e horário');
  const parsed = new Date(scheduled + ':00-03:00');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(scheduled) ||
      !get('SELECT strftime(\'%Y-%m-%dT%H:%M\', ?) = ? AS valid', scheduled, scheduled).valid ||
      !(parsed.getTime() > Date.now())) fail(400, 'Escolha uma data e hora futuras válidas.');
  const ids = Array.isArray(body.services) ? [...new Set(body.services.map(value => number(value, 1)))] : [];
  if (!ids.length || ids.some(id => !get('SELECT id FROM services WHERE id=?', id))) fail(400, 'Selecione pelo menos um serviço válido.');
  db.exec('BEGIN');
  try {
    const result = run('INSERT INTO appointments(pet_id,scheduled_at,notes,seen) VALUES (?,?,?,?)',
      pet.id, scheduled, optional(body.notes, 1000), Number(user.role === 'admin'));
    for (const id of ids) run('INSERT INTO appointment_services VALUES (?,?)', result.lastInsertRowid, id);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return {};
}

async function api(req, res, path) {
  const method = req.method;
  const [, , section, identifier, action, ...extra] = path.split('/');
  if (extra.length || (identifier && !/^\d+$/.test(identifier))) fail(404, 'Rota não encontrada.');
  const id = identifier ? Number(identifier) : 0;
  const b = ['POST', 'PUT', 'PATCH'].includes(method) ? await readBody(req) : {};
  if (section === 'config' && method === 'GET' && !identifier) return { demo: demo ? demoAccounts : null };
  const token = req.headers.cookie?.match(new RegExp('(?:^|;\\s*)' + sessionCookie + '=([a-f0-9]{64})(?:;|$)'))?.[1];
  if (section === 'login' && method === 'POST' && !id) {
    const email = required(b.email, 'e-mail');
    if (typeof b.password !== 'string' || !b.password.length || b.password.length > 128) fail(400, 'Confira o campo senha.');
    const user = get('SELECT * FROM users WHERE email=?', email);
    const stored = user?.password ?? '00000000000000000000000000000000:' + '0'.repeat(128);
    const digest = hashPassword(b.password, stored.split(':')[0]);
    if (!timingSafeEqual(Buffer.from(digest), Buffer.from(stored)) || !user) fail(401, 'E-mail ou senha incorretos.');
    run('DELETE FROM sessions WHERE expires <= ?', Date.now());
    const key = randomBytes(32).toString('hex');
    run('INSERT INTO sessions VALUES (?,?,?)', tokenHash(key), user.id, Date.now() + 28800000);
    res.setHeader('Set-Cookie', sessionCookie + '=' + key + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800');
    return get(selectUser + ' WHERE id=?', user.id);
  }
  const user = token && get(`SELECT u.id,u.name,u.email,u.role FROM sessions s
    JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?`, tokenHash(token), Date.now());
  if (!user) fail(401, 'Entre para continuar.');
  const admin = user.role === 'admin';
  const requireAdmin = () => { if (!admin) fail(403, 'Acesso exclusivo da administração.'); };
  if (section === 'me' && method === 'GET') return user;
  if (section === 'logout' && method === 'POST') {
    run('DELETE FROM sessions WHERE token=?', tokenHash(token));
    res.setHeader('Set-Cookie', sessionCookie + '=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return {};
  }
  if (section === 'users') {
    requireAdmin();
    return manageUser(method, id, b, user);
  }
  if (Object.hasOwn(resources, section)) {
    if (section === 'stock' || method !== 'GET') requireAdmin();
    const { list, fields, values } = resources[section];
    if (method === 'GET') return admin ? all(list + ' ORDER BY name') : all(list + ' WHERE p.owner_id=? ORDER BY p.name', user.id);
    if (method === 'POST' && !id) run(`INSERT INTO ${section} (${fields.join(',')}) VALUES (${fields.map(() => '?').join(',')})`, ...values(b));
    else if (method === 'PUT' && id) run(`UPDATE ${section} SET ${fields.map(field => field + '=?').join(',')} WHERE id=?`, ...values(b), id);
    else if (method === 'DELETE' && id) run(`DELETE FROM ${section} WHERE id=?`, id);
    else fail(405, 'Operação inválida.');
    return {};
  }
  if (section === 'services' && method === 'GET') return all('SELECT * FROM services ORDER BY name');
  if (section === 'appointments') {
    if (method === 'GET') return admin
      ? all(appointments + ' GROUP BY a.id ORDER BY a.scheduled_at DESC')
      : all(appointments + ' WHERE p.owner_id=? GROUP BY a.id ORDER BY a.scheduled_at DESC', user.id);
    if (method === 'POST' && !id) return createAppointment(b, user);
    if (method === 'PATCH' && id) {
      const row = get('SELECT a.*,p.owner_id FROM appointments a JOIN pets p ON p.id=a.pet_id WHERE a.id=?', id);
      if (!row || (!admin && row.owner_id !== user.id)) fail(404, 'Consulta não encontrada.');
      if (action === 'read') {
        requireAdmin();
        run('UPDATE appointments SET seen=1 WHERE id=?', id);
      } else {
        const status = option(b.status, statuses);
        const legal = { Solicitada: ['Confirmada', 'Cancelada'], Confirmada: ['Concluída', 'Cancelada'] };
        if (!legal[row.status]?.includes(status) || (!admin && status !== 'Cancelada')) fail(400, 'Alteração de status indisponível.');
        run('UPDATE appointments SET status=?,seen=? WHERE id=?', status, admin ? 1 : row.seen, id);
      }
      return {};
    }
  }
  if (section === 'notifications' && method === 'GET') {
    requireAdmin();
    return all(appointments + " WHERE a.seen=0 AND a.status='Solicitada' GROUP BY a.id ORDER BY a.id DESC");
  }
  if (section === 'dashboard' && method === 'GET') {
    requireAdmin();
    return {
      pets: get('SELECT COUNT(*) AS total FROM pets').total,
      tutors: get("SELECT COUNT(*) AS total FROM users WHERE role='tutor'").total,
      pending: get("SELECT COUNT(*) AS total FROM appointments WHERE status='Solicitada'").total,
      low: all('SELECT * FROM stock WHERE quantity <= minimum ORDER BY quantity,name'),
      upcoming: all(appointments + " WHERE a.status IN ('Solicitada','Confirmada') AND a.scheduled_at>=strftime('%Y-%m-%dT%H:%M','now','-3 hours') GROUP BY a.id ORDER BY a.scheduled_at LIMIT 5")
    };
  }
  if (section === 'posts') {
    if (method === 'GET') return listPosts(user);
    if (method === 'POST' && !id) run('INSERT INTO posts(author_id,body) VALUES (?,?)', user.id, required(b.body, 'publicação', 1000));
    else {
      const post = get('SELECT * FROM posts WHERE id=?', id);
      if (!post) fail(404, 'Publicação não encontrada.');
      if (method === 'DELETE' && (admin || post.author_id === user.id)) run('DELETE FROM posts WHERE id=?', id);
      else if (method === 'POST' && action === 'like') {
        if (!run('DELETE FROM likes WHERE user_id=? AND post_id=?', user.id, id).changes) {
          run('INSERT INTO likes VALUES (?,?)', user.id, id);
        }
      } else if (method === 'POST' && action === 'comment') {
        run('INSERT INTO comments(post_id,author_id,body) VALUES (?,?,?)', id, user.id, required(b.body, 'comentário', 400));
      } else fail(403, 'Operação indisponível.');
    }
    return {};
  }
  fail(404, 'Rota não encontrada.');
}

const assets = {
  '/': ['index.html', 'text/html'],
  '/styles.css': ['styles.css', 'text/css'],
  '/app.js': ['app.js', 'text/javascript'],
  '/icons.js': ['icons.js', 'text/javascript'],
  '/casa-hero.webp': ['casa-hero.webp', 'image/webp']
};
const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self'; img-src 'self' data:; frame-ancestors 'none'");
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path.startsWith('/api/')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(await api(req, res, path)));
      return;
    }
    const asset = assets[path];
    if (!asset || req.method !== 'GET') fail(404, 'Página não encontrada.');
    res.setHeader('Content-Type', asset[1] + (asset[1].startsWith('text/') ? '; charset=utf-8' : ''));
    res.end(readFileSync(file('public/' + asset[0])));
  } catch (error) {
    let message = error.status ? error.message : 'Erro interno.';
    res.statusCode = error.status || 500;
    if (error.message.includes('UNIQUE constraint failed')) {
      res.statusCode = 409;
      message = error.message.includes('scheduled_at') ? 'Esse horário já tem uma consulta confirmada.' : 'Esse cadastro já existe.';
    } else if (error.message.includes('FOREIGN KEY constraint failed')) {
      res.statusCode = 409;
      message = 'Este cadastro possui registros vinculados e não pode ser excluído.';
    }
    if (res.statusCode === 500) console.error(error);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: message }));
  }
});

server.listen(Number(process.env.PORT ?? (demo ? 3001 : 3000)), demo ? '127.0.0.1' : process.env.HOST || '0.0.0.0', () => {
  const { port, address: host } = server.address();
  console.log('Local: http://' + (demo ? '127.0.0.1' : 'localhost') + ':' + port);
  if (demo) console.log('Demonstração Casa dos Animais. Use os botões de acesso na tela de login.');
  if (host === '0.0.0.0') {
    for (const addresses of Object.values(networkInterfaces())) {
      for (const address of addresses) {
        if (!address.internal && address.family === 'IPv4') console.log('Rede: http://' + address.address + ':' + port);
      }
    }
  }
});
