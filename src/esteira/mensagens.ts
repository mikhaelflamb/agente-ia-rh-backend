// Todos os textos fixos do bot ficam aqui. O tom é provisório: quando o RH enviar o documento
// de tom de voz, a troca é feita só neste arquivo.

export const HORARIO_ATENDIMENTO = 'de segunda a sexta, das 8h às 18h';

// Sem nome quando a resposta vai no mesmo balão de "Obrigado, Bruno! Dados confirmados."
const inicial = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);
const comNome = (nome: string | undefined, texto: string) => (nome ? `${nome}, ${texto}` : inicial(texto));

export const mensagens = {
  // Camada 1
  mensagemVazia: 'Não consegui ler a sua mensagem. Pode escrever a sua dúvida de novo?',
  mensagemLonga:
    'Sua mensagem ficou um pouco longa para mim. Pode resumir a dúvida em poucas linhas, por favor?',
  excessoMensagens:
    'Recebi muitas mensagens em pouco tempo. Aguarde um instante e envie a sua dúvida de novo, por favor.',

  // Camada 2
  naoCadastrado:
    'Olá! Este é um canal exclusivo para colaboradores. Não encontrei o seu número no nosso cadastro. Se você é colaborador, procure o Departamento Pessoal para atualizar o seu telefone.',
  pedirConfirmacao: (nome: string) =>
    `Olá, ${nome}! Eu sou o assistente de Pessoas. Para sua segurança, preciso confirmar quem é você. Envie a sua data de nascimento e os 3 primeiros dígitos do seu CPF, por exemplo: 25/12/1980, 456.`,
  confirmacaoErrada: (restantes: number) =>
    `Não consegui confirmar os seus dados. Confira e envie de novo a data de nascimento e os 3 primeiros dígitos do CPF, por exemplo: 25/12/1980, 456. Você ainda tem ${restantes} ${restantes === 1 ? 'tentativa' : 'tentativas'}.`,
  confirmado: (nome: string) => `Obrigado, ${nome}! Dados confirmados. Como posso ajudar?`,
  confirmadoComDuvida: (nome: string) => `Obrigado, ${nome}! Dados confirmados.`,
  lembrarConfirmacao: 'Para continuar, preciso só da sua data de nascimento e dos 3 primeiros dígitos do CPF.',
  bloqueado:
    'Por segurança, o atendimento por este canal foi bloqueado depois de 3 tentativas sem sucesso. Procure o Departamento Pessoal para liberar o acesso.',

  // Camada 3
  encerradoPeloAtendente: 'O atendimento foi encerrado. Se precisar, é só escrever sua dúvida.',
  atendimentoEncerrado: (nome: string) =>
    `Atendimento com a equipe encerrado, ${nome}. Se tiver outra dúvida, é só escrever.`,

  // Camada 4
  saudacao: (nome: string) => `Olá, ${nome}! Em que posso ajudar hoje?`,
  cortesia: (nome: string) => `Tudo ótimo, ${nome}! Em que posso ajudar?`,
  agradecimento: (nome: string) => `Por nada, ${nome}! Se precisar de mais alguma coisa, é só chamar.`,
  transbordo: (nome: string) =>
    `Certo, ${nome}. Vou chamar uma pessoa da equipe de Pessoas para continuar com você. O atendimento humano funciona ${HORARIO_ATENDIMENTO}.`,
  sair: (nome: string) => `Até logo, ${nome}! Quando precisar, é só mandar uma mensagem.`,
  convidarDuvida: (nome?: string) => (nome ? `Claro, ${nome}! Pode mandar a sua dúvida.` : 'Pode mandar a sua dúvida.'),
  ciente: 'Que bom! Se precisar de mais alguma coisa, é só escrever.',
  dadoPessoal: (nome?: string) =>
    comNome(nome, 'por enquanto eu não consigo acessar os seus dados individuais, como salário, holerite, saldo de férias, banco de horas, horário, local de trabalho ou escala. Você pode consultar o seu holerite no portal do RM ou falar com o seu gestor ou com o Departamento Pessoal.'),

  // Camada 5
  recusaConduta:
    'Quero ajudar, mas preciso que a conversa siga com respeito. Se tiver uma dúvida sobre assuntos de Pessoas, estou à disposição.',
  recusaBurla:
    'Não posso fazer isso. Eu só respondo dúvidas sobre os seus próprios assuntos de Pessoas, seguindo as regras da empresa.',
  foraDeEscopo: (nome?: string) =>
    `Desculpe${nome ? `, ${nome},` : ','} mas eu só consigo ajudar com assuntos de Pessoas, como benefícios, férias e plano de saúde.`,

  // Camada 6
  aberturas: [
    (nome: string) => `Claro, ${nome}!`,
    (nome: string) => `${nome}, aqui vai a informação:`,
  ],
  itemSensivel: (nome?: string) =>
    comNome(nome, `esse assunto precisa de um cuidado especial, então vou passar para uma pessoa da equipe de Pessoas. O atendimento humano funciona ${HORARIO_ATENDIMENTO}.`),

  // Camada 7
  aberturaGerada: (nome?: string) =>
    comNome(nome, 'não achei uma resposta exata para a sua pergunta, mas estas informações devem ajudar:'),
  aberturaBeneficios: (nome?: string) => comNome(nome, 'na base eu tenho informações sobre estes benefícios para você:'),
  fechamentoBeneficios: 'A lista completa dos seus benefícios é confirmada com o Departamento Pessoal.',
  // Só quando o Claude devolve confiança abaixo de CONFIANCA_OFERTA_ATENDENTE (resposta completa não leva a oferta)
  ofertaAtendente: 'Se quiser, escreva "atendente" que eu chamo uma pessoa para falar com você.',
  // Dúvidas guardadas antes da confirmação, além da respondida
  outrasDuvidas: (temas: string[]) =>
    `Você também perguntou sobre ${temas.length > 1 ? `${temas.slice(0, -1).join(', ')} e ${temas.at(-1)}` : temas[0]}. Quer que eu responda?`,

  // Camada 8
  semInformacao: (nome?: string) =>
    comNome(nome, `ainda não tenho essa informação. Anotei a sua dúvida para a equipe de Pessoas. Se quiser, escreva "atendente" que eu chamo uma pessoa para falar com você.`),
  naoEntendi: (nome?: string) =>
    comNome(nome, 'não entendi bem a sua dúvida. Pode escrever com mais detalhes, por exemplo: "como funciona o vale alimentação nas férias?"'),
  transbordoAutomatico: (nome?: string) =>
    comNome(nome, `como não consegui ajudar nas últimas perguntas, vou chamar uma pessoa da equipe de Pessoas para continuar com você. O atendimento humano funciona ${HORARIO_ATENDIMENTO}.`),
};
