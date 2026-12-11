# Casa dos Animais

Sistema web para organizar a rotina de uma clínica veterinária e conectar a equipe aos tutores. A interface foi criada do zero em HTML, CSS e JavaScript. O servidor usa Node.js e o banco embarcado SQLite.

## Demonstração para a Casa dos Animais Parelhas

Na pasta do projeto, execute `npm.cmd run demo` no Windows ou `npm run demo` no macOS e no Linux. Abra [http://127.0.0.1:3001](http://127.0.0.1:3001) e escolha **Acessar como gestor** ou **Acessar como tutor**. Deixe o terminal aberto durante a apresentação.

O cenário inclui uma conta de gestão, oito tutores, nove animais, 18 itens de estoque, nove agendamentos e quatro publicações com comentários e curtidas. Todos os registros são fictícios. O SQLite da demonstração é carregado em memória e recriado a cada início, com datas calculadas para o dia. O modo normal segue usando `data/clinic.sqlite`.

### Roteiro para apresentar ao professor

1. **Abra como gestor.** Mostre os atendimentos dos próximos dias e os quatro alertas de estoque. Na tela de estoque, filtre por **Higiene** e mostre o tapete higiênico com saldo zero.
2. **Passe ao tutor.** Abra a mesma URL em uma janela anônima, escolha **Acessar como tutor** e solicite um retorno para a gata Nina em um horário futuro livre.
3. **Confirme como gestor.** Na primeira janela, abra o sino quando chegar a nova solicitação, selecione a consulta da Nina e confirme. No portal de Mariana, abra **Agendamentos** para mostrar o status atualizado.
4. **Mostre o vínculo com o cliente.** Abra **Comunidade** e demonstre uma curtida ou comentário. Finalize com a proposta comercial: centralizar agenda, estoque, cadastro e contato com os tutores.

O professor propôs o desenvolvimento de um sistema web no curso Técnico em Informática. O grupo escolheu a Casa dos Animais de Parelhas/RN, um estabelecimento real, para apresentar uma aplicação comercial do sistema. A identidade visual e a imagem ilustrativa foram desenvolvidas para a demonstração. [Referência local no inventário municipal](https://www.visiteparelhas.parelhas.rn.gov.br/INVENTARIOTURISTICOPARELHAS.pdf#page=136)

### Imagem da demonstração

O arquivo [public/casa-hero.webp](public/casa-hero.webp) foi criado com a ferramenta integrada ImageGen, com o seguinte prompt.

> Use case: photorealistic-natural. Create a warm, premium editorial photograph for the Portuguese-language login and dashboard of an academic veterinary pet shop demo in Parelhas, Brazilian Seridó. A friendly caramel-colored mixed-breed Brazilian dog with softly floppy ears sitting close to a calm cream tabby cat, both facing camera at eye level. Head and shoulders framed fully with margin at the top, animals clustered on the right-hand side and visible together in a crop centered around the right half. Sunlit warm sand-colored plaster background with an understated deep petrol teal wall or trim, indoor soft window light, beautiful realistic fur, boutique veterinary wellness atmosphere. Wide landscape composition, natural photographic detail. Left third is soft dark petrol negative space suitable for HTML overlay. No lettering, no signage, no logos, no people, no watermarks. Invent an illustrative scene, leave all interface elements out.

## Iniciar na clínica

Requer **Node.js 22.13 ou superior**. O projeto usa módulos nativos e dispensa instalação de dependências.

```sh
npm start
```

1. Abra o endereço local exibido no terminal, normalmente http://localhost:3000.
2. Entre com o e-mail e a senha exibidos no terminal na primeira execução.
3. Em **Usuários**, cadastre uma conta com perfil **Tutor**. Em **Animais**, vincule o paciente a essa conta.
4. Em outro navegador ou janela privativa, use a conta do tutor para solicitar uma consulta. Volte ao painel administrativo e abra a notificação no sino para confirmar a solicitação.

Para definir as credenciais iniciais, copie `.env.example` para `.env` e preencha `ADMIN_PASSWORD` antes de iniciar pela primeira vez. O banco é criado em `data/clinic.sqlite`. O arquivo `.env` e a pasta `data/` ficam fora do Git.

## Acesso pela rede local

Deixe o servidor em execução na máquina da clínica. Com os dispositivos conectados à mesma rede, abra no celular ou computador o endereço **Rede** exibido no terminal. Por exemplo, `http://192.168.1.20:3000`. Se o Windows solicitar acesso de rede, permita ao Node.js na rede privada. O servidor usa a hora de Fortaleza para a agenda.

## Telas e permissões

| Tela | Administração | Tutor |
| --- | --- | --- |
| Login | Acesso por conta | Acesso por conta |
| Visão geral | Indicadores, próximos atendimentos e alertas de estoque | |
| Agendamentos | Solicitações, notificações, confirmações, cancelamentos e conclusão | Solicita e acompanha consultas dos próprios animais |
| Animais | Cadastro, consulta, edição e exclusão | Consulta seus próprios animais |
| Estoque | Cadastro, consulta, edição e exclusão de medicamentos e produtos | |
| Usuários | CRUD de tutores e administradores | |
| Comunidade | Publica, comenta, curte e pode excluir publicações | Publica, comenta, curte e pode excluir suas publicações |

## Banco de dados e consultas SQL

O [schema.sql](schema.sql) tem dez tabelas. A relação **1:N** liga um tutor a seus animais e liga cada animal a seus agendamentos. A relação **N:N** liga agendamentos a serviços por `appointment_services`. A tabela `likes` também liga usuários a publicações em uma relação N:N.

O [server.js](server.js) usa `SELECT` com `JOIN`, entre outras operações, para montar a lista de animais com o nome do tutor, a lista de agendamentos com serviços e responsáveis, o feed com os autores e os comentários com os autores. As senhas são armazenadas com scrypt, e o servidor valida sessão, perfil e vínculo com o animal a cada acesso relevante.

## Testes

```sh
npm test
```

O teste de integração usa um banco em memória independente e verifica as rotas HTTP, os perfis e o fluxo de agendamento.
