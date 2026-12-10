export const demoAccounts = {
  admin: 'gestao@casa.example',
  tutor: 'mariana@casa.example',
  password: 'CasaDemo2026!'
};

const tutors = [
  ['Mariana Dantas', 'mariana', [['Luna', 'Canina', 'Sem raça definida', '2022-06-14'], ['Nina', 'Felina', 'Sem raça definida', '2024-09-02']]],
  ['Bruno Medeiros', 'bruno', [['Tobias', 'Canina', 'Poodle', '2020-11-26']]],
  ['Letícia Araújo', 'leticia', [['Amora', 'Felina', 'Sem raça definida', '2023-04-19']]],
  ['Rafael Bezerra', 'rafael', [['Thor', 'Canina', 'Labrador', '2021-07-08']]],
  ['Camila Teixeira', 'camila', [['Mel', 'Canina', 'Shih-tzu', '2022-02-12']]],
  ['Diego Nóbrega', 'diego', [['Paçoca', 'Canina', 'Dachshund', '2024-03-21']]],
  ['Júlia Farias', 'julia', [['Chico', 'Felina', 'Sem raça definida', '2019-10-04']]],
  ['Pedro Cavalcante', 'pedro', [['Bento', 'Canina', 'Sem raça definida', '2023-12-17']]]
];

const inventory = [
  ['Antipulgas oral para cães', 'Medicamento', 'Linha Veterinária', 4, 6],
  ['Antiparasitário tópico para gatos', 'Medicamento', 'Linha Veterinária', 9, 5],
  ['Vermífugo para cães', 'Medicamento', 'Linha Veterinária', 12, 6],
  ['Solução otológica 100 ml', 'Medicamento', 'Linha Veterinária', 7, 4],
  ['Ração para cães adultos 10 kg', 'Ração', 'NutriPet', 18, 8],
  ['Ração para cães filhotes 3 kg', 'Ração', 'NutriPet', 8, 6],
  ['Ração para gatos castrados 3 kg', 'Ração', 'NutriPet', 5, 8],
  ['Sachê para gatos adultos 85 g', 'Ração', 'NutriPet', 42, 15],
  ['Bola de borracha com relevo', 'Brinquedo', 'Pata & Cia', 11, 5],
  ['Brinquedo de corda com nós', 'Brinquedo', 'Pata & Cia', 8, 4],
  ['Varinha com penas', 'Brinquedo', 'Pata & Cia', 13, 6],
  ['Peitoral ajustável P', 'Coleira e acessórios', 'Pata & Cia', 6, 3],
  ['Coleira de nylon M', 'Coleira e acessórios', 'Pata & Cia', 10, 4],
  ['Guia com mosquetão 1,2 m', 'Coleira e acessórios', 'Pata & Cia', 4, 3],
  ['Shampoo neutro 500 ml', 'Higiene', 'Banho Leve', 3, 5],
  ['Sabonete neutro para pets 90 g', 'Higiene', 'Banho Leve', 14, 6],
  ['Areia higiênica 4 kg', 'Higiene', 'Casa Limpa', 16, 8],
  ['Tapete higiênico, pacote com 30', 'Higiene', 'Casa Limpa', 0, 5]
];

export function seedDemo(db, hashPassword, now = new Date()) {
  // SQLite stores clinic appointments as local date/time, independently of host timezone.
  const clinicDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Fortaleza', dateStyle: 'short' }).format(now);
  const clinicDate = (offset, time) => {
    const day = new Date(clinicDay + 'T00:00:00Z');
    day.setUTCDate(day.getUTCDate() + offset);
    return day.toISOString().slice(0, 10) + 'T' + time;
  };
  const addUser = db.prepare('INSERT INTO users(name,email,password,role) VALUES (?,?,?,?)');
  const addPet = db.prepare('INSERT INTO pets(name,species,breed,birth_date,owner_id) VALUES (?,?,?,?,?)');
  const addStock = db.prepare('INSERT INTO stock(name,category,brand,quantity,minimum) VALUES (?,?,?,?,?)');
  const addAppointment = db.prepare('INSERT INTO appointments(pet_id,scheduled_at,notes,status,seen) VALUES (?,?,?,?,?)');
  const addService = db.prepare('INSERT INTO appointment_services VALUES (?,?)');
  const addPost = db.prepare("INSERT INTO posts(author_id,body,created_at) VALUES (?,?,datetime(?))");
  const addLike = db.prepare('INSERT INTO likes VALUES (?,?)');
  const addComment = db.prepare('INSERT INTO comments(post_id,author_id,body) VALUES (?,?,?)');
  const people = new Map();
  const pets = new Map();
  const services = new Map(db.prepare('SELECT name,id FROM services').all().map(service => [service.name, service.id]));
  const visits = [
    ['Luna', 1, '09:00', 'Confirmada', 'Revisar a carteira de vacinação na visita.', ['Consulta clínica', 'Vacinação']],
    ['Tobias', 1, '10:30', 'Solicitada', 'Bruno prefere atendimento pela manhã.', ['Retorno']],
    ['Amora', 1, '15:00', 'Solicitada', 'Primeira avaliação depois da adoção.', ['Consulta clínica']],
    ['Thor', 2, '08:30', 'Confirmada', 'Tutor levará os resultados anteriores.', ['Exames']],
    ['Mel', 2, '14:00', 'Solicitada', 'Agendamento solicitado pelo portal.', ['Vacinação']],
    ['Paçoca', 3, '09:30', 'Confirmada', 'Acompanhar o desenvolvimento do filhote.', ['Consulta clínica']],
    ['Nina', -3, '16:00', 'Concluída', 'Tutor recebeu as orientações na visita.', ['Consulta clínica']],
    ['Chico', -2, '08:00', 'Cancelada', 'Tutor solicitou cancelamento.', ['Retorno']],
    ['Bento', -7, '11:00', 'Concluída', '', ['Consulta clínica']]
  ];
  const posts = [
    ['admin', 3, 'Bem-vindos à comunidade da Casa dos Animais! Use este espaço para compartilhar momentos dos seus pets. Para solicitar uma consulta, acesse Agendamentos.', ['mariana', 'camila', 'bruno'], [['camila', 'Adorei ter a agenda e a comunidade no mesmo lugar!']]],
    ['leticia', 2, 'A Amora saiu debaixo do sofá e já escolheu o melhor lugar da casa: a janela da sala. Adotar essa gatinha foi a melhor decisão do mês!', ['mariana', 'julia', 'rafael'], [['julia', 'O Chico também elegeu a janela como lugar favorito. Bem-vinda, Amora!']]],
    ['bruno', 1, 'O Tobias voltou do passeio orgulhoso da coleira nova. Mais alguém aqui leva água até nos passeios curtinhos?', ['camila', 'pedro'], [['pedro', 'Agora levo sempre. O Bento já reconhece a garrafinha quando pego a guia!']]],
    ['mariana', 0, 'A Luna já está pronta para a próxima consulta. Separei a carteirinha e anotei as perguntas que quero levar.', ['leticia', 'camila'], [['leticia', 'Boa ideia anotar antes! Vou fazer isso para a visita da Amora.']]]
  ];

  db.exec('BEGIN');
  try {
    const admin = addUser.run('Equipe Casa dos Animais', demoAccounts.admin, hashPassword(demoAccounts.password), 'admin');
    people.set('admin', admin.lastInsertRowid);
    for (const [name, handle, animals] of tutors) {
      const { lastInsertRowid: owner } = addUser.run(name, handle + '@casa.example', hashPassword(demoAccounts.password), 'tutor');
      people.set(handle, owner);
      for (const animal of animals) {
        const { lastInsertRowid: id } = addPet.run(...animal, owner);
        pets.set(animal[0], id);
      }
    }
    for (const item of inventory) addStock.run(...item);
    for (const [pet, offset, time, status, notes, visitServices] of visits) {
      const { lastInsertRowid: id } = addAppointment.run(pets.get(pet), clinicDate(offset, time), notes, status, Number(status !== 'Solicitada'));
      for (const service of visitServices) addService.run(id, services.get(service));
    }
    for (const [author, daysAgo, body, reactions, comments] of posts) {
      const timestamp = new Date(now.getTime() - (24 * daysAgo + 2) * 3600000).toISOString();
      const { lastInsertRowid: id } = addPost.run(people.get(author), body, timestamp);
      for (const reaction of reactions) addLike.run(people.get(reaction), id);
      for (const [commenter, text] of comments) addComment.run(id, people.get(commenter), text);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
