import { DocsViewLocale } from "./types";

export const DOCS_PT: DocsViewLocale = {
  badge: "Documentação e Guia",
  heroGuideDirect: "Guia completo GoalRecall · Link direto: /docs",
  heroTitlePrefix: "Domine o ",
  heroTitleHighlight: "GoalRecall",
  heroTitleSuffix: " do início ao fim.",
  heroDescription:
    "Guia passo a passo para registrar conquistas em 40 segundos, analisar vagas sem inventar habilidades, reutilizar respostas no Banco Q&A e exportar currículos focados.",
  navTitle: "Capítulos por fluxo",
  searchPlaceholder: "Buscar módulo, dúvida ou palavra-chave (ex: PDF, Free, Q&A, lacuna)...",
  searchEmptyTitle: "Nenhum resultado encontrado no guia",
  searchEmptyDesc: "Tente outro termo como conquistas, vagas, currículo, lixeira, backup ou privacidade.",
  clearSearchBtn: "Limpar busca",
  searchResultsLabel: (count: number) => `${count} resultado${count === 1 ? "" : "s"} encontrado${count === 1 ? "" : "s"}`,
  searchChapterTag: "Capítulo",
  searchFaqTag: "FAQ",
  demoDeckBtn: "Ver Vitrine Pública",
  shortcutBtn: "Registrar Conquista (⌘K)",
  accessAccount: "Entrar",
  signInForToolLabel: "Entre para abrir este módulo",
  download: {
    buttonLabel: "Baixar guia",
    menuHeading: "Gerado automaticamente a partir do guia atual",
    markdownLabel: "Markdown (.md)",
    markdownDesc: "Texto estruturado com todos os capítulos e FAQ",
    pdfLabel: "PDF (.pdf)",
    pdfDesc: "Documento formatado pronto para ler ou imprimir",
    downloadedNotice: (format) => `Guia completo baixado em ${format}.`,
    tocHeading: "Índice por fluxo de trabalho",
    generatedLabel: "Gerado automaticamente de /docs",
  },
  stageLabels: {
    start: "1. Começar",
    grow: "2. Crescer e Comprovar",
    apply: "3. Candidatar e Entrevistar",
    share: "4. Compartilhar e Controlar",
  },
  chapters: [
    {
      id: "overview",
      stage: "start",
      number: "01",
      title: "Visão Geral e Mapa Rápido",
      subtitle: "Sua carreira em uma única fonte da verdade, sem arquivos soltos.",
      summary:
        "O GoalRecall reúne empresas, projetos, certificações e conquistas verificadas em um só lugar para reutilizar em avaliações de desempenho, vitrine pública e candidaturas.",
      whatItSolvesTitle: "Qual problema resolve",
      whatItSolves:
        "Evita esquecer métricas meses após concluir um projeto e substitui vários arquivos Word desatualizados. Itens confidenciais ficam no Cofre Privado; apenas o que você aprova vai para a Vitrine Pública.",
      howToTitle: "Fluxo completo em 4 etapas",
      steps: [
        {
          title: "1. Monte sua base",
          desc: "Importe seu currículo atual (PDF, DOCX ou texto) ou cadastre empresas e projetos manualmente.",
        },
        {
          title: "2. Registre conquistas na hora",
          desc: "Use Nova Conquista ou Ctrl+K / ⌘K para registrar impacto e métricas em menos de um minuto.",
        },
        {
          title: "3. Candidate-se com honestidade",
          desc: "Compare vagas em Vagas & Match, exporte currículo em PDF/Word e salve respostas no Banco Q&A Global.",
        },
        {
          title: "4. Compartilhe e faça backup",
          desc: "Publique somente conquistas não confidenciais em /u/usuario e baixe backups em JSON aberto a qualquer momento.",
        },
      ],
      keyRulesTitle: "Princípios do GoalRecall",
      keyRules: [
        "Todo registro nasce privado por padrão; nada vai à vitrine sem sua autorização explícita.",
        "Nunca inventamos habilidades, porcentagens ou respostas falsas.",
        "Você pode exportar todo o seu histórico em JSON aberto quando quiser.",
      ],
      keywords: ["inicio", "visao geral", "cofre", "ssot", "fluxo", "mapa"],
      ctaLabel: "Ir para Meu Diário",
      ctaAction: "timeline",
    },
    {
      id: "base-profile",
      stage: "start",
      number: "02",
      title: "Currículo Base, Experiências e Conquistas",
      subtitle: "Importe seu histórico e registre impacto real em 40 segundos.",
      summary:
        "Seu diário organiza conquistas abaixo de cada empresa ou projeto pessoal. Comece importando um currículo ou registrando entregas diretamente.",
      whatItSolvesTitle: "Como empresas, tópicos e conquistas se conectam",
      whatItSolves:
        "Cada experiência guarda cargo, datas, stack e tópicos originais. Conquistas com 'Incluir no CV' ativo alimentam automaticamente a exportação do currículo.",
      howToTitle: "Como construir sua base",
      steps: [
        {
          title: "Importar Currículo (PDF, DOCX ou texto)",
          desc: "Envie seu arquivo atual para extrair empresas, datas, cargos e tópicos, revisando campos pendentes antes de salvar.",
        },
        {
          title: "Registro Rápido em 40 segundos (⌘K / Ctrl+K)",
          desc: "Apenas título e impacto principal são obrigatórios. Abra os acordeões (+) opcionais somente se quiser detalhar contexto.",
        },
        {
          title: "Colar tópicos em lote ou promover do histórico",
          desc: "Cole vários pontos de uma vez ou transforme tópicos antigos de uma experiência em conquistas estruturadas em 1 clique.",
        },
        {
          title: "Ordenar e filtrar",
          desc: "Reordene conquistas dentro de cada empresa e filtre por categoria, tags, empresa ou período.",
        },
      ],
      keyRulesTitle: "Boas práticas",
      keyRules: [
        "Deixe 'Incluir no CV' ativo em entregas de impacto e desativado em anotações internas.",
        "Use a seção Projetos Pessoais para iniciativas paralelas ou open source.",
        "Defina a visibilidade pública de forma independente em cada conquista.",
      ],
      keywords: ["importar", "curriculo", "cv", "pdf", "docx", "experiencia", "conquista", "40 segundos"],
      ctaLabel: "Importar Currículo",
      ctaAction: "cv_upload",
    },
    {
      id: "ai-assistant",
      stage: "grow",
      number: "03",
      title: "Assistente de IA: Google XYZ e STAR",
      subtitle: "Transforme notas técnicas em impacto mensurável e histórias de entrevista.",
      summary:
        "Com base nos seus dados reais, o assistente ajuda a estruturar entregas no formato Google XYZ para currículo e STAR para entrevistas.",
      whatItSolvesTitle: "Quando usar cada formato",
      whatItSolves:
        "Descrever apenas tarefas esconde resultados. O formato XYZ destaca métricas no currículo; o método STAR organiza Situação, Tarefa, Ação e Resultado para entrevistas.",
      howToTitle: "Como usar com precisão",
      steps: [
        {
          title: "Parta de fatos reais",
          desc: "Informe o que mudou, qual métrica comprovou e qual solução técnica foi aplicada.",
        },
        {
          title: "Formate com Google XYZ",
          desc: "Una Resultado [X], Métrica [Y] e Ação Técnica [Z] em uma frase objetiva.",
        },
        {
          title: "Revise o STAR antes da entrevista",
          desc: "Repasse Situação, Tarefa, Ação e Resultado para contar histórias claras e verificáveis.",
        },
      ],
      keyRulesTitle: "Regras de veracidade",
      keyRules: [
        "Sem métrica exata, use impacto qualitativo real em vez de chutar números.",
        "Chamadas com IA seguem a cota mensal configurada no plano Free.",
      ],
      keywords: ["ia", "google xyz", "star", "entrevista", "metricas", "cota"],
      ctaLabel: "Registrar Conquista",
      ctaAction: "quick_log",
    },
    {
      id: "career-portfolio",
      stage: "grow",
      number: "04",
      title: "Certificações, Produtos e Plano de Carreira",
      subtitle: "Centralize credenciais, projetos próprios e metas com checklist.",
      summary:
        "As abas do Diário permitem gerenciar produtos publicados, certificações técnicas e objetivos profissionais com lista de ações.",
      whatItSolvesTitle: "Além do histórico formal",
      whatItSolves:
        "Dá destaque estruturado a projetos próprios, certificações cloud e metas concluídas que viram registros reais em 1 clique.",
      howToTitle: "Recursos de cada aba",
      steps: [
        {
          title: "Produtos e Projetos",
          desc: "Cadastre título, descrição curta, link ao vivo, repositório, stack e conquistas associadas.",
        },
        {
          title: "Certificações Técnicas",
          desc: "Guarde instituição, datas de emissão e validade, ID/URL da credencial e competências.",
        },
        {
          title: "Plano de Carreira",
          desc: "Acompanhe metas em andamento ou concluídas com checklist; ao concluir, converta em certificação ou conquista em 1 clique.",
        },
      ],
      keyRulesTitle: "Privacidade por item",
      keyRules: [
        "Produtos e Certificações possuem controle público/privado individual para a Vitrine.",
        "Metas do Plano de Carreira ficam sempre privadas no seu espaço.",
      ],
      keywords: ["certificacoes", "produtos", "portfolio", "plano de carreira", "metas", "checklist"],
      ctaLabel: "Abrir Meu Diário",
      ctaAction: "timeline",
    },
    {
      id: "revisions-trash",
      stage: "grow",
      number: "05",
      title: "Histórico de Revisões, Diff Visual e Lixeira",
      subtitle: "Versionamento automático, comparação de textos e recuperação segura.",
      summary:
        "Cada edição relevante em conquistas ou experiências gera uma versão histórica. Itens apagados vão primeiro para a Lixeira antes da exclusão definitiva.",
      whatItSolvesTitle: "Edite sem medo de perder versões anteriores",
      whatItSolves:
        "Compare alterações palavra por palavra entre duas versões e restaure qualquer texto ou registro removido por engano.",
      howToTitle: "Como consultar e recuperar",
      steps: [
        {
          title: "Abra o botão Histórico no item",
          desc: "Veja a linha do tempo de edições e quais campos mudaram em cada versão.",
        },
        {
          title: "Compare no Diff Visual",
          desc: "Analise inclusões e remoções antes de restaurar uma versão anterior.",
        },
        {
          title: "Recupere na Lixeira",
          desc: "Na aba Lixeira do Diário, restaure conquistas ou experiências apagadas ou remova em definitivo.",
        },
      ],
      keyRulesTitle: "Detalhes de versionamento",
      keyRules: [
        "Ajustes apenas de espaços ou quebras de linha não criam revisões duplicadas.",
        "Restaurar uma revisão cria um novo snapshot rastreável sem apagar o histórico.",
      ],
      keywords: ["historico", "revisoes", "diff", "comparar", "restaurar", "lixeira"],
      ctaLabel: "Ver Diário e Histórico",
      ctaAction: "timeline",
    },
    {
      id: "offers-match",
      stage: "apply",
      number: "06",
      title: "Vagas, Match Honesto e Limite Free/Pro",
      subtitle: "Compare requisitos com seu histórico real e acompanhe cada candidatura.",
      summary:
        "Cole o link, descrição ou nota da vaga, veja quais requisitos têm respaldo real, escolha o que entra no currículo e acompanhe o status do processo.",
      whatItSolvesTitle: "Transparência sem invenção de habilidades",
      whatItSolves:
        "Em vez de inflar compatibilidade ou inserir palavras-chave falsas, o GoalRecall separa o que está no seu histórico, experiência próxima e o que falta.",
      howToTitle: "Fluxo em Vagas & Match",
      steps: [
        {
          title: "1. Salve a vaga (mesmo só com o link)",
          desc: "O cadastro tolerante aceita apenas URL ou anotação breve, iniciando no status Salva.",
        },
        {
          title: "2. Analise os requisitos",
          desc: "Veja o resumo dinâmico ('X de Y requisitos detectados têm respaldo no seu histórico') e ajuste itens manualmente se precisar.",
        },
        {
          title: "3. Monte a Seleção de CV",
          desc: "Marque experiências, conquistas e habilidades reais para aquela vaga. Itens em 'Falta' nunca são adicionados automaticamente.",
        },
        {
          title: "4. Atualize o pipeline",
          desc: "Acompanhe entre Salva, Enviada, Em entrevistas, Avançada, Rejeitada e Arquivada.",
        },
      ],
      keyRulesTitle: "Limite do plano Free (Graceful Downgrade)",
      keyRules: [
        "O plano Free permite até 3 vagas ativas (não arquivadas) com curadoria personalizada de currículo.",
        "Se você já tinha mais de 3 curadorias antes, todas continuam intactas e legíveis sem perda de dados.",
        "Arquive vagas antigas com curadoria para liberar espaço no Free ou migre para o Pro.",
      ],
      keywords: ["vagas", "ofertas", "match", "requisitos", "lacunas", "free", "pro", "arquivar", "status"],
      ctaLabel: "Abrir Vagas & Match",
      ctaAction: "offers",
    },
    {
      id: "cv-export",
      stage: "apply",
      number: "07",
      title: "Exportação de Currículo Focado (PDF e Word)",
      subtitle: "Gere PDF vetorial, DOCX e Markdown em segundos.",
      summary:
        "Exporte seu currículo base na barra superior ou inicie uma versão já filtrada diretamente a partir de qualquer vaga.",
      whatItSolvesTitle: "Uma base única, formatos limpos para recrutadores",
      whatItSolves:
        "Evita erros de formatação em editores externos e mantém cada versão adaptada alinhada ao seu histórico real.",
      howToTitle: "Como exportar",
      steps: [
        {
          title: "Escolha CV Base ou Vaga específica",
          desc: "Ao abrir a partir de uma vaga, o rascunho já vem com as experiências e conquistas selecionadas para ela.",
        },
        {
          title: "Ajuste resumo, título e ordem",
          desc: "Revise contato, cargo alvo, experiências visíveis e habilidades reais.",
        },
        {
          title: "Escolha modelo e formato",
          desc: "Alterne entre ATS e Executive e baixe em PDF vetorial, Word (.docx) ou Markdown.",
        },
      ],
      keyRulesTitle: "Regras de segurança",
      keyRules: [
        "Registros excluídos ou com 'Incluir no CV' desativado ficam fora da exportação.",
        "O PDF exportado contém texto selecionável compatível com leitores ATS.",
      ],
      keywords: ["exportar", "curriculo", "cv", "pdf", "docx", "word", "markdown", "ats"],
      ctaLabel: "Exportar Currículo",
      ctaAction: "cv_export",
    },
    {
      id: "qa-bank",
      stage: "apply",
      number: "08",
      title: "Banco Global de Perguntas e Respuestas (Q&A)",
      subtitle: "Responda uma vez e reutilize suas respostas reais em qualquer vaga.",
      summary:
        "O Banco Q&A guarda permanentemente perguntas de processos seletivos com suas respostas reais, de forma independente das vagas.",
      whatItSolvesTitle: "Chega de reescrever as mesmas respostas",
      whatItSolves:
        "Empresas repetem perguntas sobre disponibilidade, pretensão, stack e experiências. A busca determinística em português/espanhol/inglês encontra perguntas iguais ou parecidas sem IA inventada.",
      howToTitle: "Como usar em /qa-bank ou dentro das vagas",
      steps: [
        {
          title: "Acesse pela vaga ou pela visão global",
          desc: "Abra a aba Perguntas (Q&A) dentro de qualquer vaga ou acesse a rota direta /qa-bank.",
        },
        {
          title: "Cole ou digite a pergunta",
          desc: "A busca normaliza maiúsculas, acentos e pontuação automaticamente para encontrar equivalências.",
        },
        {
          title: "Copie, atualize globalmente ou salve variante",
          desc: "Copie em 1 clique com contagem de uso. Em correspondência exata, escolha atualizar a resposta global ou criar uma nova variante.",
        },
      ],
      keyRulesTitle: "Garantias do Banco Q&A",
      keyRules: [
        "Armazenamento permanente: suas entradas nunca são apagadas se o plano mudar.",
        "Apenas pergunta e resposta são obrigatórias; tags e vaga de origem são opcionais.",
        "Zero texto inventado por IA: todas as respostas são escritas por você.",
      ],
      keywords: ["qa", "q&a", "banco", "perguntas", "respostas", "entrevista", "variante"],
      ctaLabel: "Abrir Banco Q&A",
      ctaAction: "qa_bank",
    },
    {
      id: "privacy-backup-faq",
      stage: "share",
      number: "09",
      title: "Vitrine Pública, Inbox, Backup e FAQ",
      subtitle: "Compartilhe com controle, receba contatos e seja dono dos seus dados.",
      summary:
        "Gerencie sua vitrine em /u/usuario, leia recados na Caixa de Entrada privada, exporte backups completos em JSON e envie sugestões pelo widget.",
      whatItSolvesTitle: "Visibilidade profissional sem vazar dados confidenciais",
      whatItSolves:
        "Seu Cofre Privado permanece isolado. Somente conquistas, produtos e certificações marcados como públicos aparecem na Vitrine e no assistente First Mate.",
      howToTitle: "Como gerenciar compartilhamento e backup",
      steps: [
        {
          title: "Configure seu link /u/usuario",
          desc: "Defina seu identificador público em Compartilhar/Configurações e marque apenas itens públicos.",
        },
        {
          title: "Receba contatos na Caixa de Entrada",
          desc: "Recrutadores deixam mensagens pela vitrine sem expor seu e-mail pessoal até você responder.",
        },
        {
          title: "Exporte ou restaure seu backup JSON",
          desc: "Em Configurações, baixe tudo (empresas, conquistas, certificações, metas, vagas e Q&A) em JSON aberto ou restaure quando precisar.",
        },
        {
          title: "Envie feedback pelo widget Myfeedin",
          desc: "Use o botão flutuante no canto inferior direito para reportar erros ou sugerir melhorias, logado ou como visitante.",
        },
      ],
      keyRulesTitle: "Compromissos de privacidade",
      keyRules: [
        "Zero Lock-In: portabilidade completa em JSON a qualquer momento.",
        "O widget de feedback nunca acessa conquistas, vagas ou dados do cofre.",
      ],
      keywords: ["vitrine", "privacidade", "cofre", "inbox", "json", "backup", "myfeedin", "faq"],
      ctaLabel: "Abrir Vitrine Pública",
      ctaAction: "public_deck",
    },
  ],
  overviewMap: {
    title: "Três pilares do GoalRecall",
    pillars: [
      {
        title: "Cofre Privado (SSOT)",
        desc: "Empresas, conquistas com métricas, certificações, metas e Banco Q&A em uma conta.",
      },
      {
        title: "Candidatura Honesta",
        desc: "Análise real de requisitos por vaga e exportação ATS em PDF/Word sem invenções.",
      },
      {
        title: "Vitrine e Soberania",
        desc: "Link público seletivo /u/usuario, Inbox privado e portabilidade total em JSON.",
      },
    ],
  },
  aiExample: {
    title: "Exemplo prático: nota rápida para Google XYZ e STAR",
    copyBtn: "Copiar resultado XYZ",
    copiedBtn: "Copiado",
    beforeLabel: "Nota bruta inicial",
    beforeText: "Arrumei o cache do Redis em pagamentos porque ficava lento nos horários de pico.",
    afterLabel: "Redação Google XYZ",
    afterText:
      "Reduziu em 34% a latência p99 do gateway de pagamentos em horários de pico, medida via Datadog e Prometheus, ao reprojetar a camada de cache distribuído com Redis Cluster.",
    xyzTitle: "Estrutura Google XYZ",
    xyzFormula: "Alcançou [X: impacto], medido por [Y: métrica real], fazendo [Z: ação técnica]",
    starTitle: "Divisão STAR para entrevista",
    starItems: [
      { letter: "S", label: "Situação", desc: "Contexto de negócio ou gargalo técnico." },
      { letter: "T", label: "Tarefa", desc: "Objetivo claro e restrições." },
      { letter: "A", label: "Ação", desc: "Arquitetura e execução liderada por você." },
      { letter: "R", label: "Resultado", desc: "Impacto mensurável comprovado." },
    ],
  },
  offersMatrix: {
    title: "Significado de rótulos e status em Vagas & Match",
    subtitle: "Linguagem direta para entender o que seu histórico sustenta e o estágio de cada vaga.",
    metrics: [
      {
        label: "No seu histórico",
        meaning: "Requisitos com evidência real prontos para incluir no currículo.",
      },
      {
        label: "Experiência próxima",
        meaning: "Stack ou função equivalente que você domina, mesmo sem termo idêntico.",
      },
      {
        label: "Falta",
        meaning: "Não consta no histórico e nunca será inventado ou adicionado ao currículo.",
      },
    ],
    statusesTitle: "Os 6 status do pipeline",
    statuses: [
      { name: "Salva", desc: "Vaga capturada para analisar requisitos." },
      { name: "Enviada", desc: "Candidatura enviada com seu currículo." },
      { name: "Em entrevistas", desc: "Processo seletivo ativo com entrevistas." },
      { name: "Avançada", desc: "Etapas finais, proposta ou negociação." },
      { name: "Rejeitada", desc: "Vaga encerrada ou candidatura recusada." },
      { name: "Arquivada", desc: "Pausada por você; libera espaço de curadoria no Free sem apagar nada." },
    ],
    freePlanNote:
      "Limite ativo no Free: até 3 vagas não arquivadas com seleção personalizada de CV. Curadorias antigas acima de 3 permanecem intactas (graceful downgrade); arquive vagas antigas ou assine o Pro para liberar novas versões focadas.",
  },
  faq: {
    title: "Perguntas Frequentes (FAQ)",
    subtitle: "Respostas diretas sobre privacidade, limites Free/Pro, vagas e backup.",
    items: [
      {
        q: "O que significa manter X curadorias prévias intactas com limite ativo Free de 3?",
        a: "Sua conta está no plano Free (que permite até 3 vagas ativas com seleção personalizada de currículo) e você já tinha mais de 3 salvas. Nenhum dado é apagado; basta mudar vagas antigas para Arquivada ou atualizar para Pro.",
      },
      {
        q: "O GoalRecall adiciona habilidades faltantes no meu currículo exportado?",
        a: "Não. O que aparece em 'Falta' serve apenas para mostrar lacunas reais antes da candidatura e nunca é inserido no currículo.",
      },
      {
        q: "Minhas perguntas do Banco Q&A somem se eu arquivar ou excluir uma vaga?",
        a: "Não. O Banco Q&A fica em uma coleção global independente das vagas.",
      },
      {
        q: "O Banco Q&A usa IA para gerar respostas automáticas?",
        a: "Não. Todas as respostas são escritas por você. A detecção de perguntas parecidas é determinística e local.",
      },
      {
        q: "Conquistas privadas podem vazar na Vitrine Pública?",
        a: "Não. Somente itens marcados explicitamente como públicos são exibidos em /u/usuario.",
      },
      {
        q: "Como faço backup de tudo fora da plataforma?",
        a: "Abra Configurações e clique em Exportar JSON para baixar todo o histórico em formato padrão.",
      },
    ],
  },
  footerReady: {
    title: "Pronto para registrar sua próxima conquista?",
    subtitle: "Guarde seu impacto em 40 segundos e reutilize em currículos, vagas e entrevistas.",
    btn: "Nova Conquista (⌘K)",
  },
};
