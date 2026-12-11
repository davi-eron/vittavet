import { icon } from './icons.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const clinicZone = 'America/Fortaleza';
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: clinicZone });
const dates = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: clinicZone });
const screens = {
  dashboard: ['Visão geral', 'grid', 'Acompanhe a agenda e a operação da clínica.'],
  appointments: ['Agendamentos', 'calendar', 'Solicitações, confirmações e histórico de consultas.'],
  pets: ['Animais', 'paw', 'Cadastro e identificação dos pacientes.'],
  stock: ['Estoque', 'box', 'Medicamentos, alimentos e acessórios da clínica.'],
  users: ['Usuários', 'users', 'Gerencie as contas de tutores e administradores.'],
  posts: ['Comunidade', 'chat', 'Compartilhe novidades e converse com os tutores da clínica.']
};
const categories = ['Medicamento', 'Ração', 'Brinquedo', 'Coleira e acessórios', 'Higiene', 'Outros'];
const fields = {
  pets: [['name','Nome'],['species','Espécie'],['breed','Raça','optional'],['birth_date','Nascimento','date'],['owner_id','Tutor','owner']],
  stock: [['name','Nome'],['category','Categoria','category'],['brand','Marca','optional'],['quantity','Quantidade','number'],['minimum','Estoque mínimo','number']],
  users: [['name','Nome'],['email','E-mail','email'],['role','Perfil','role'],['password','Senha','password']]
};
const singular = { pets: 'animal', stock: 'item', users: 'usuário' };
let demo, user, active, records = [], revision = 0, noticeTimer;

function escape(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
}

async function api(path, method = 'GET', body) {
  const response = await fetch('/api/' + path, {
    method,
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  });
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && path !== 'login' && user) showLogin();
    throw new Error(result.error);
  }
  return result;
}

const admin = () => user?.role === 'admin';
const brand = () => `<div class="brand"><span class="mark">${icon(demo ? 'house' : 'paw')}</span>
  <span>${demo ? 'Casa dos Animais<small>Parelhas · RN</small>' : 'VittaVet<small>Clínica veterinária</small>'}</span></div>`;
const initials = name => name.trim().split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase();
const avatar = name => '<span class="avatar" aria-hidden="true">' + escape(initials(name)) + '</span>';
const decor = '<div class="decor" aria-hidden="true">' + icon('paw') + '</div>';
const button = (label, action, style = '', glyph = '', attrs = '') => `<button type="button" class="btn ${style}" data-action="${action}" ${attrs}>${glyph ? icon(glyph) : ''}${label}</button>`;
const link = (label, route, style = '') => `<a class="btn ${style}" href="#${route}">${label} ${icon('arrow')}</a>`;
const empty = (glyph, title, info = '') => `<div class="empty"><span class="tile-icon">${icon(glyph)}</span><strong>${title}</strong>${info ? '<p>' + info + '</p>' : ''}</div>`;
const statusPill = status => `<span class="pill" data-status="${escape(status)}">${escape(status)}</span>`;
const localTime = value => dateTime.format(new Date(value + ':00-03:00'));

function notify(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { toast.hidden = true; }, 4500);
}

function showLogin() {
  user = null;
  revision++;
  dialog.close();
  app.setAttribute('aria-busy', 'false');
  app.innerHTML = `<main class="login"><section class="login-art">${brand()}
    <div class="login-intro"><h1>${demo ? 'Cuidado que começa em casa.' : 'Cuidado que aproxima.'}</h1>
    <p>${demo ? 'Gestão veterinária, pet shop e comunidade de tutores em Parelhas.' : 'Acesse a agenda e a comunidade da clínica em um só lugar.'}</p></div>${demo ? '' : decor}
    </section><section class="login-pane"><form id="login"><div>
    ${demo ? '<span class="demo-tag">Projeto do curso Técnico em Informática</span>' : ''}
    <h2>Entre na sua conta</h2><p class="muted">${demo ? 'Escolha um perfil de teste para explorar o sistema.' : 'Use as credenciais fornecidas pela clínica.'}</p></div>
    ${demo ? `<div class="demo-access">
      ${button('Acessar como gestor', 'demo-login', '', 'grid', 'data-role="admin"')}
      ${button('Acessar como tutor', 'demo-login', 'soft', 'paw', 'data-role="tutor"')}
    </div>` : ''}
    <label>E-mail<input name="email" type="email" autocomplete="username" placeholder="voce@exemplo.com" required maxlength="120"></label>
    <label>Senha<input name="password" type="password" autocomplete="current-password" placeholder="Sua senha" required maxlength="128"></label>
    <button type="submit" class="btn ${demo ? 'soft' : ''}">Entrar ${icon('arrow')}</button>
    <p class="error" role="alert" hidden></p>${demo ? '<small class="demo-note">Demonstração com dados fictícios.</small>' : ''}</form></section></main>`;
}

function renderShell(options) {
  const role = admin() ? 'Administração' : 'Portal do tutor';
  app.innerHTML = `<div class="app-shell">
    <aside class="sidebar">${brand()}<div class="nav-title">${role}</div>
      <nav class="nav" aria-label="Navegação principal">${options.map(key => `<a href="#${key}" ${key === active ? 'aria-current="page"' : ''}>${icon(screens[key][1])}${key === 'pets' && !admin() ? 'Meus animais' : screens[key][0]}</a>`).join('')}</nav>
      <div class="profile">${avatar(user.name)}<div><strong>${escape(user.name)}</strong><small>${role}</small></div>
        <button type="button" class="icon-button" data-action="logout" aria-label="Sair" title="Sair">${icon('exit')}</button></div>
    </aside>
    <div><header class="topbar"><div class="crumb"><button type="button" class="icon-button menu-toggle" data-action="menu" aria-label="Abrir menu" aria-expanded="false">${icon('menu')}</button><span class="muted">${role}</span><span class="separator" aria-hidden="true">/</span><strong>${screens[active][0]}</strong></div>
      <div class="top-actions">${demo ? '<span class="demo-tag">Demonstração</span>' : ''}${admin() ? `<button type="button" class="icon-button" data-action="notifications" aria-label="Notificações" title="Notificações">${icon('bell')}<span class="count" hidden></span></button>` : ''}${avatar(user.name)}</div>
    </header><main class="workspace" id="content"><p class="muted">Carregando…</p></main></div></div>`;
}

async function route() {
  if (!user) return;
  const request = ++revision;
  const options = admin() ? Object.keys(screens) : ['posts', 'appointments', 'pets'];
  const hash = location.hash.slice(1);
  active = options.includes(hash) ? hash : options[0];
  if (active !== hash) history.replaceState(null, '', '#' + active);
  const page = active;
  records = [];
  renderShell(options);
  app.setAttribute('aria-busy', 'false');
  updateBadge();
  try {
    const data = await api(page);
    if (request !== revision) return;
    records = data;
    const content = document.querySelector('#content');
    if (page === 'dashboard') content.innerHTML = dashboard(data);
    else if (page === 'posts') content.innerHTML = community(data);
    else content.innerHTML = listing(page, data);
  } catch (error) {
    if (request === revision) document.querySelector('#content').innerHTML = '<p class="error" role="alert">' + escape(error.message) + '</p>';
  }
}

function heading(page, action = '', subtitle = screens[page][2]) {
  const title = page === 'pets' && !admin() ? 'Meus animais' : screens[page][0];
  return `<div class="heading"><div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`;
}

function dashboard(data) {
  const stats = [
    ['calendar', data.pending, 'Consultas solicitadas'], ['paw', data.pets, 'Animais cadastrados'],
    ['users', data.tutors, 'Tutores cadastrados'], ['box', data.low.length, 'Itens com estoque baixo']
  ];
  return heading('dashboard', button('Nova consulta', 'schedule', '', 'plus'), dates.format(new Date())) +
    `<section class="hero"><div><h2>${demo ? 'A rotina da casa, em dia.' : 'Olá, ' + escape(user.name.split(' ')[0]) + '!'}</h2><p>Confira os próximos atendimentos e as reposições que precisam de atenção.</p>${link('Abrir agenda', 'appointments', 'light')}</div>${demo ? '' : decor}</section>
    <section class="stats" aria-label="Indicadores">${stats.map(([glyph, count, label]) => `<div class="card stat"><span class="tile-icon">${icon(glyph)}</span><strong>${count}</strong><small>${label}</small></div>`).join('')}</section>
    <div class="panels"><section class="card"><div class="panel-head"><div><h2>Próximos atendimentos</h2><p>Consultas solicitadas e confirmadas</p></div>${link('Ver agenda', 'appointments', 'soft')}</div>
    ${data.upcoming.length ? '<div class="rows">' + data.upcoming.map(row => `<div class="row"><span class="tile-icon">${icon('calendar')}</span><div class="row-info"><strong>${escape(row.pet_name)}</strong><small>${escape(row.owner_name)} · ${localTime(row.scheduled_at)}</small></div>${statusPill(row.status)}</div>`).join('') + '</div>' : empty('calendar', 'Nenhum atendimento futuro', 'As próximas consultas aparecem aqui.')}
    </section><section class="card"><div class="panel-head"><div><h2>Reposição de estoque</h2><p>Itens no mínimo ou abaixo dele</p></div>${link('Ver estoque','stock','soft')}</div>
    ${data.low.length ? '<div class="rows">' + data.low.slice(0,5).map(row => `<div class="row"><span class="tile-icon">${icon('box')}</span><div class="row-info"><strong>${escape(row.name)}</strong><small>${escape(row.category)}</small></div><span class="pill low">${row.quantity} un.</span></div>`).join('') + '</div>' : empty('box', 'Nenhum item em alerta')}
    </section></div>`;
}

function listing(page, data) {
  const add = page === 'appointments' ? button(admin() ? 'Nova consulta' : 'Solicitar consulta', 'schedule', '', 'plus')
    : admin() ? button('Adicionar ' + singular[page], 'create', '', 'plus') : '';
  const groups = {
    stock: ['category', 'Todas as categorias', categories],
    appointments: ['status', 'Todos os status', ['Solicitada', 'Confirmada', 'Concluída', 'Cancelada']]
  }[page];
  const select = groups ? `<select id="group-filter" data-field="${groups[0]}" aria-label="${groups[1]}">
    ${option('', groups[1], '')}${groups[2].map(value => option(value, value)).join('')}</select>` : '';
  return heading(page, add, page === 'pets' && !admin() ? 'Consulte os animais cadastrados na sua conta.' : screens[page][2]) + `<section class="card"><div class="panel-head list-toolbar">
    <label class="filter">${icon('search')}<input type="search" id="filter" aria-label="Buscar registros" placeholder="Buscar registros"></label>
    ${select}</div><div id="results">${table(page, data)}</div></section>`;
}

function table(page, data) {
  if (!data.length) return empty(screens[page][1], 'Nenhum registro encontrado');
  const columns = {
    appointments: ['Animal','Data e hora','Serviços','Status','Ações'],
    pets: ['Nome','Espécie','Raça','Nascimento', ...(admin() ? ['Tutor','Ações'] : [])],
    stock: ['Item','Categoria','Marca','Quantidade','Mínimo','Ações'],
    users: ['Nome','E-mail','Perfil','Ações']
  };
  const td = value => '<td>' + escape(value || '—') + '</td>';
  const actions = markup => '<td><div class="actions">' + markup + '</div></td>';
  const rows = data.map(row => {
    const attrs = `data-id="${row.id}"`;
    const manage = actions(button('Editar','edit','soft','',attrs) + button('Excluir','remove','danger','',attrs));
    if (page === 'pets') return td(row.name) + td(row.species) + td(row.breed) + td(row.birth_date.split('-').reverse().join('/')) + (admin() ? td(row.owner_name) + manage : '');
    if (page === 'users') return td(row.name) + td(row.email) + td(row.role === 'admin' ? 'Administrador' : 'Tutor') + manage;
    if (page === 'stock') return td(row.name) + td(row.category) + td(row.brand) +
      `<td><span class="pill ${row.quantity <= row.minimum ? 'low' : ''}">${row.quantity}</span></td><td>${row.minimum}</td>` + manage;
    return `<td><strong>${escape(row.pet_name)}</strong><br><small>${escape(row.owner_name)}</small></td>` +
      td(localTime(row.scheduled_at)) + td(row.services) + '<td>' + statusPill(row.status) + '</td>' +
      actions(button('Detalhes','appointment','soft','',attrs));
  });
  return `<div class="table-scroll"><table><thead><tr>${columns[page].map(col => '<th scope="col">' + col + '</th>').join('')}</tr></thead><tbody>${rows.map(row => '<tr>' + row + '</tr>').join('')}</tbody></table></div>`;
}

function community(data) {
  return heading('posts', admin() ? '' : button('Solicitar consulta', 'schedule', '', 'calendar')) + `<div class="feed"><form id="post" class="card post">
    <label>Nova publicação<textarea name="body" placeholder="Compartilhe uma novidade com a comunidade" required maxlength="1000"></textarea></label>
    <div><button class="btn">Publicar</button></div><p class="error" role="alert" hidden></p></form>
    ${data.length ? data.map(post => `<article class="card post">
      <header>${avatar(post.author)}<div class="row-info"><strong>${escape(post.author)}</strong><small>${dateTime.format(new Date(post.created_at.replace(' ', 'T') + 'Z'))}</small></div>
      ${admin() || post.author_id === user.id ? button('Excluir','remove-post','danger','',`data-id="${post.id}"`) : ''}</header>
      <p>${escape(post.body)}</p><div>${button(post.likes + (post.likes === 1 ? ' curtida' : ' curtidas'), 'like', 'soft' + (post.liked ? ' liked' : ''), 'heart', `data-id="${post.id}" aria-pressed="${Boolean(post.liked)}"`)}</div>
      ${post.comments.map(comment => `<div class="comment"><strong>${escape(comment.author)}</strong><p>${escape(comment.body)}</p></div>`).join('')}
      <form data-comment="${post.id}"><input name="body" required maxlength="400" placeholder="Escreva um comentário" aria-label="Comentário"><button class="btn soft">Comentar</button><p class="error" role="alert" hidden></p></form>
      </article>`).join('') : '<section class="card">' + empty('chat', 'A comunidade ainda não tem publicações') + '</section>'}
    </div>`;
}

function openDialog(title, body) {
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2>
    <button type="button" class="icon-button" aria-label="Fechar" data-action="close">${icon('close')}</button></div><div class="dialog-body">${body}</div>`;
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  if (!dialog.open) dialog.showModal();
}

function dialogForm(title, html, path, method, label = 'Salvar', extra = {}) {
  openDialog(title, `<form id="dialog-form"><div class="fields">${html}</div><p class="error" role="alert" hidden></p>
    <div class="form-actions">${button('Cancelar','close','soft')}<button class="btn ${method === 'DELETE' ? 'danger' : ''}">${label}</button></div></form>`);
  dialog.querySelector('form').submitData = { path, method, extra };
}

const option = (value, label, selected) => `<option value="${escape(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${escape(label)}</option>`;

async function editRecord(id) {
  const page = active;
  const row = id ? records.find(record => record.id === id) : {};
  if (!row) return;
  const owners = page === 'pets' ? (await api('users')).filter(person => person.role === 'tutor') : [];
  if (active !== page) return;
  if (page === 'pets' && !owners.length) {
    openDialog('Cadastre um tutor', '<p class="muted">Cada animal precisa estar vinculado a um tutor.</p><div class="form-actions">' + link('Ir para usuários','users','soft') + '</div>');
    return;
  }
  const markup = fields[page].map(([name, label, kind = 'text']) => {
    const choices = {
      owner: owners.map(person => [person.id, person.name]),
      category: categories.map(category => [category,category]),
      role: [['tutor','Tutor'],['admin','Administrador']]
    };
    if (choices[kind]) return `<label>${label}<select name="${name}">${choices[kind].map(([value, title]) => option(value,title,row[name])).join('')}</select></label>`;
    const type = kind === 'optional' ? 'text' : kind;
    const attr = kind === 'number' ? 'min="0" step="1"' : 'maxlength="120"';
    const value = kind === 'password' ? '' : row[name] ?? (kind === 'number' ? 0 : '');
    const required = !['optional','date'].includes(kind) && !(kind === 'password' && id);
    return `<label>${label}${kind === 'password' && id ? ' (preencha para trocar)' : ''}<input name="${name}" type="${type}" value="${escape(value)}" ${attr} ${required ? 'required' : ''} ${kind === 'password' ? 'minlength="8" autocomplete="new-password"' : ''}></label>`;
  }).join('');
  dialogForm((id ? 'Editar ' : 'Adicionar ') + singular[page], markup, page + (id ? '/' + id : ''), id ? 'PUT' : 'POST');
}

async function schedule() {
  const [pets, services] = await Promise.all([api('pets'), api('services')]);
  if (!pets.length) {
    openDialog('Nenhum animal cadastrado', admin() ? '<p class="muted">Cadastre um animal vinculado a um tutor para solicitar a consulta.</p><div class="form-actions">' + link('Ir para animais','pets','soft') + '</div>' : '<p class="muted">Peça à clínica que cadastre seu animal antes de solicitar uma consulta.</p>');
    return;
  }
  const markup = `<label>Animal<select name="pet_id" required>${pets.map(pet => option(pet.id,pet.name,'')).join('')}</select></label>
    <label>Data e hora (Fortaleza)<input type="datetime-local" name="scheduled_at" required></label>
    <fieldset><legend>Serviços</legend>${services.map(service => `<label class="check"><input type="checkbox" name="services" value="${service.id}"> ${escape(service.name)}</label>`).join('')}</fieldset>
    <label>Observações<textarea name="notes" maxlength="1000" placeholder="Descreva o motivo da consulta, se necessário"></textarea></label>`;
  dialogForm('Solicitar consulta', markup, 'appointments', 'POST', 'Enviar solicitação');
}

function appointment(row) {
  const buttons = [];
  const attrs = `data-id="${row.id}"`;
  if (admin() && row.status === 'Solicitada') buttons.push(button('Confirmar','status','','',attrs + ' data-status="Confirmada"'));
  if (admin() && row.status === 'Confirmada') buttons.push(button('Concluir','status','','',attrs + ' data-status="Concluída"'));
  if (['Solicitada','Confirmada'].includes(row.status)) buttons.push(button('Cancelar consulta','status','danger','',attrs + ' data-status="Cancelada"'));
  openDialog('Detalhes da consulta', `<div class="fields"><p><strong>${escape(row.pet_name)}</strong> · ${escape(row.owner_name)}</p>
    <p>${localTime(row.scheduled_at)} · ${escape(row.services)}</p><p>${statusPill(row.status)}</p>
    ${row.notes ? '<p>' + escape(row.notes) + '</p>' : ''}</div><div class="form-actions">${buttons.join('')}</div>`);
}

async function updateBadge() {
  if (!admin()) return;
  try {
    const data = await api('notifications');
    const badge = app.querySelector('.count');
    if (badge) {
      badge.textContent = data.length;
      badge.hidden = data.length === 0;
      badge.parentElement.setAttribute('aria-label', 'Notificações (' + data.length + ' novas)');
    }
  } catch { /* The next poll retries. */ }
}

async function notifications() {
  const data = await api('notifications');
  openDialog('Notificações', data.length ? data.map(row => `<div class="row"><span class="tile-icon">${icon('calendar')}</span>
    <div class="row-info"><strong>${escape(row.pet_name)}</strong><small>${escape(row.owner_name)} · ${localTime(row.scheduled_at)}</small></div>
    ${button('Abrir','read','soft','',`data-id="${row.id}"`)}</div>`).join('') : empty('bell', 'Nenhuma nova solicitação'));
}

document.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  const data = new FormData(form);
  const body = Object.fromEntries(data);
  const send = form.querySelector('button:not([type="button"])');
  const errorLabel = form.querySelector('.error');
  if (!send || !errorLabel) return;
  errorLabel.hidden = true;
  send.disabled = true;
  try {
    if (form.id === 'login') {
      user = await api('login', 'POST', body);
      await route();
    } else if (form.id === 'dialog-form') {
      const { path, method, extra } = form.submitData;
      if (path === 'appointments' && method === 'POST') body.services = data.getAll('services');
      await api(path, method, method === 'DELETE' ? undefined : { ...body, ...extra });
      dialog.close();
      notify(path === 'appointments' ? 'Solicitação enviada.' : method === 'DELETE' ? 'Registro excluído.' : 'Alteração salva.');
      await route();
    } else if (form.id === 'post' || form.dataset.comment) {
      await api(form.id === 'post' ? 'posts' : 'posts/' + form.dataset.comment + '/comment', 'POST', body);
      notify(form.id === 'post' ? 'Publicação enviada.' : 'Comentário enviado.');
      await route();
    }
  } catch (error) {
    errorLabel.textContent = error.message;
    errorLabel.hidden = false;
  } finally { send.disabled = false; }
});

document.addEventListener('click', async event => {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) {
    if (event.target.closest('a[href^="#"]')) {
      dialog.close();
      app.querySelector('.sidebar')?.classList.remove('open');
      app.querySelector('.menu-toggle')?.setAttribute('aria-expanded', 'false');
    } else if (app.querySelector('.sidebar.open') && !event.target.closest('.sidebar')) {
      app.querySelector('.sidebar').classList.remove('open');
      app.querySelector('.menu-toggle').setAttribute('aria-expanded', 'false');
    }
    return;
  }
  const { action, status } = trigger.dataset;
  const id = Number(trigger.dataset.id);
  trigger.disabled = true;
  try {
    if (action === 'menu') {
      const open = app.querySelector('.sidebar').classList.toggle('open');
      trigger.setAttribute('aria-expanded', String(open));
    } else if (action === 'demo-login' && demo) {
      const form = document.querySelector('#login');
      if (!form.querySelector('button[type="submit"]').disabled) {
        form.elements.email.value = demo[trigger.dataset.role];
        form.elements.password.value = demo.password;
        form.requestSubmit();
      }
    } else if (action === 'close') dialog.close();
    else if (action === 'logout') {
      await api('logout','POST',{});
      showLogin();
    } else if (action === 'create' || action === 'edit') await editRecord(id);
    else if (action === 'schedule') await schedule();
    else if (action === 'notifications') await notifications();
    else if (action === 'appointment') appointment(records.find(row => row.id === id));
    else if (action === 'read') {
      const rows = await api('notifications');
      const row = rows.find(item => item.id === id);
      if (!row) return notifications();
      await api('appointments/' + id + '/read','PATCH',{});
      appointment(row);
      await updateBadge();
    } else if (action === 'status') {
      if (status === 'Cancelada') {
        dialogForm('Cancelar consulta', '<p>Deseja cancelar esta consulta?</p>', 'appointments/' + id, 'PATCH', 'Cancelar consulta', { status });
      } else {
        await api('appointments/' + id,'PATCH',{ status });
        dialog.close();
        notify('Status atualizado.');
        await route();
      }
    } else if (action === 'like') {
      await api('posts/' + id + '/like','POST',{});
      const posts = await api('posts');
      const post = posts.find(item => item.id === id);
      if (post && trigger.isConnected) {
        trigger.setAttribute('aria-pressed', String(Boolean(post.liked)));
        trigger.classList.toggle('liked', Boolean(post.liked));
        trigger.innerHTML = icon('heart') + post.likes + (post.likes === 1 ? ' curtida' : ' curtidas');
      }
    } else if (action === 'remove' || action === 'remove-post') {
      const name = action === 'remove-post' ? 'publicação' : singular[active];
      dialogForm('Excluir ' + name, '<p>Confirma a exclusão deste registro?</p>', active + '/' + id, 'DELETE', 'Excluir');
    }
  } catch (error) { notify(error.message); }
  finally { trigger.disabled = false; }
});

document.addEventListener('input', event => {
  if (!['filter', 'group-filter'].includes(event.target.id)) return;
  const normalize = value => String(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const query = normalize(document.querySelector('#filter').value.trim());
  const group = document.querySelector('#group-filter');
  const matches = records.filter(row => (!group?.value || row[group.dataset.field] === group.value) &&
    Object.values(row).some(value => normalize(value).includes(query)));
  document.querySelector('#results').innerHTML = table(active, matches);
});

window.addEventListener('hashchange', () => { dialog.close(); route(); });
setInterval(updateBadge, 10000);
try {
  ({ demo } = await api('config'));
  if (demo) {
    document.body.classList.add('case-study');
    document.title = 'Casa dos Animais Parelhas | Demonstração';
    document.querySelector('meta[name="theme-color"]').content = '#112f35';
  }
  user = await api('me');
  await route();
} catch { showLogin(); }
