import type { EducationArticle } from "@/types/education";

export const educationArticles: readonly EducationArticle[] = [
  {
    slug: "como-ler-um-rotulo",
    title: "Como ler um rótulo de alimentos",
    summary:
      "Um roteiro para observar porção, ingredientes e informações nutricionais sem tirar conclusões apressadas.",
    topic: "food-labels",
    readingMinutes: 4,
    access: "premium",
    tags: ["rótulos", "porção", "ingredientes"],
    sections: [
      {
        heading: "Confira a porção indicada",
        paragraphs: [
          "Os valores da tabela nutricional se referem à porção descrita no próprio rótulo. Antes de comparar dois produtos, confira se as porções e unidades usadas são equivalentes.",
          "A quantidade consumida pode ser diferente da porção de referência. Anote as unidades com cuidado quando registrar um alimento no diário.",
        ],
      },
      {
        heading: "Leia a lista de ingredientes",
        paragraphs: [
          "A lista complementa a tabela: ela mostra quais ingredientes compõem o produto. Leia todos os itens e observe os nomes usados na embalagem, em vez de se basear apenas na frente do pacote.",
        ],
        bullets: [
          "Compare produtos da mesma categoria e com porções equivalentes.",
          "Consulte a embalagem atual: a formulação pode mudar.",
          "Se precisar evitar algum ingrediente por motivo de saúde, confirme as informações diretamente no rótulo e com um profissional habilitado.",
        ],
      },
      {
        heading: "Use os números como informação",
        paragraphs: [
          "Uma tabela descreve uma quantidade de alimento; ela não determina, sozinha, se um produto é adequado para todas as pessoas ou situações. Contexto, preferências e necessidades individuais variam.",
        ],
      },
    ],
  },
  {
    slug: "macronutrientes-sem-misterio",
    title: "Macronutrientes sem mistério",
    summary:
      "Conheça os termos carboidratos, proteínas e gorduras e veja como interpretar os valores por porção.",
    topic: "nutrition-basics",
    readingMinutes: 5,
    access: "premium",
    tags: ["carboidratos", "proteínas", "gorduras"],
    sections: [
      {
        heading: "Três grupos presentes nos alimentos",
        paragraphs: [
          "Carboidratos, proteínas e gorduras são categorias de macronutrientes. Os alimentos podem conter um ou mais desses nutrientes em proporções diferentes.",
          "O nome de um grupo não resume todas as características de um alimento. Para entender um item, considere a porção e as demais informações disponíveis.",
        ],
      },
      {
        heading: "Porção e total consumido",
        paragraphs: [
          "Os valores nutricionais estão associados a uma quantidade de referência. Se a quantidade registrada for diferente, os totais também podem mudar. Verifique a unidade e a porção antes de comparar registros.",
          "No Prato, alguns dados podem vir de fontes diferentes e nem sempre estão disponíveis para cada alimento. Um campo ausente significa que o dado não foi fornecido, não que o valor seja zero.",
        ],
      },
      {
        heading: "Metas não são universais",
        paragraphs: [
          "Este material explica vocabulário e leitura de dados. Ele não define metas de macronutrientes nem recomenda uma distribuição para uma pessoa específica.",
        ],
      },
    ],
  },
  {
    slug: "usar-o-diario-alimentar",
    title: "Como usar o diário alimentar",
    summary:
      "Registre refeições com descrições e porções consistentes para tornar o histórico mais fácil de consultar.",
    topic: "food-journal",
    readingMinutes: 4,
    access: "premium",
    tags: ["registro", "porções", "histórico"],
    sections: [
      {
        heading: "Registre o que você consegue observar",
        paragraphs: [
          "Um registro útil descreve o alimento e, quando possível, a quantidade e a unidade. Detalhes como modo de preparo ou marca podem ajudar a diferenciar itens parecidos no histórico.",
          "Se não souber a quantidade exata, evite apresentar uma estimativa como medida confirmada. Você pode registrar a informação disponível e manter essa incerteza em mente ao consultar os totais.",
        ],
      },
      {
        heading: "Revise os dados da refeição",
        paragraphs: [
          "Confira se o alimento foi associado à data e refeição corretas. As informações nutricionais dependem dos dados vinculados ao item escolhido.",
          "Entradas de dias diferentes podem ajudar a lembrar o que foi registrado. O diário é uma ferramenta de organização e não avalia escolhas nem fornece diagnóstico.",
        ],
      },
      {
        heading: "Interprete totais com cautela",
        paragraphs: [
          "Totais e gráficos refletem os registros disponíveis. Dados ausentes, porções aproximadas e diferenças entre fontes podem limitar comparações; não use um único dia como conclusão sobre sua saúde.",
        ],
      },
    ],
  },
  {
    slug: "organizar-refeicoes-na-semana",
    title: "Organizando refeições na semana",
    summary:
      "Uma abordagem prática para organizar ideias, compras e preparos sem transformar o planejamento em uma prescrição.",
    topic: "meal-planning",
    readingMinutes: 5,
    access: "premium",
    tags: ["planejamento", "rotina", "compras"],
    sections: [
      {
        heading: "Comece pela sua rotina",
        paragraphs: [
          "Liste os horários e situações em que costuma precisar de uma refeição ou lanche. O objetivo é visualizar a semana real, incluindo dias mais corridos e refeições feitas fora de casa.",
        ],
        bullets: [
          "Anote alimentos que já tem em casa.",
          "Considere tempo disponível, orçamento e preferências.",
          "Deixe espaço para mudanças; um plano pode ser ajustado.",
        ],
      },
      {
        heading: "Faça uma lista flexível",
        paragraphs: [
          "Agrupe ingredientes por uso e confira o que já está disponível antes de comprar. Uma lista é uma ajuda de organização, não uma regra sobre o que você deve comer.",
          "Receitas e porções variam. Confira os ingredientes e ajuste a preparação às suas necessidades e orientações profissionais, quando houver.",
        ],
      },
      {
        heading: "Planejamento não é avaliação clínica",
        paragraphs: [
          "Este roteiro não cria um cardápio personalizado nem define quantidades. Para uma orientação ajustada à sua situação, procure um profissional qualificado.",
        ],
      },
    ],
  },
  {
    slug: "fibras-e-micronutrientes-nos-registros",
    title: "Fibras e micronutrientes nos registros",
    summary:
      "Entenda os nomes usados nos dados nutricionais e por que algumas informações podem não aparecer no aplicativo.",
    topic: "nutrition-basics",
    readingMinutes: 4,
    access: "premium",
    tags: ["fibras", "vitaminas", "minerais"],
    sections: [
      {
        heading: "O que os termos descrevem",
        paragraphs: [
          "Fibras são registradas separadamente dos macronutrientes em algumas fontes de dados. Vitaminas e minerais são exemplos de micronutrientes e podem aparecer em campos próprios.",
          "As fontes e os rótulos disponíveis não apresentam necessariamente todos os campos para cada alimento.",
        ],
      },
      {
        heading: "Campo ausente não é zero",
        paragraphs: [
          "Quando um dado não aparece no Prato, isso indica que ele não estava disponível na fonte consultada ou não foi registrado. Não é uma confirmação de que o alimento não contenha aquele nutriente.",
        ],
      },
      {
        heading: "Evite comparações incompletas",
        paragraphs: [
          "Compare apenas informações equivalentes e confira a porção usada. Este conteúdo não interpreta exames, sintomas ou necessidades individuais.",
        ],
      },
    ],
  },
  {
    slug: "preparar-conversas-sobre-alimentacao",
    title: "Preparando uma conversa sobre alimentação",
    summary:
      "Organize perguntas e informações que podem ajudar em uma conversa com um profissional de saúde.",
    topic: "food-journal",
    readingMinutes: 3,
    access: "premium",
    tags: ["perguntas", "consulta", "histórico"],
    sections: [
      {
        heading: "Leve contexto, não só números",
        paragraphs: [
          "Se decidir conversar com um profissional, você pode anotar dúvidas, preferências, rotina e limitações práticas que queira discutir. Um histórico do aplicativo é apenas uma parte do contexto.",
        ],
        bullets: [
          "Quais informações do registro são confiáveis e quais são estimativas?",
          "Como devo interpretar campos nutricionais que não aparecem?",
          "Quais orientações se aplicam à minha situação individual?",
        ],
      },
      {
        heading: "Proteja sua privacidade",
        paragraphs: [
          "Compartilhe somente as informações que considerar necessárias. Você pode consultar o aplicativo sem transformar os registros em uma avaliação de saúde.",
        ],
      },
      {
        heading: "Limites deste material",
        paragraphs: [
          "Este artigo oferece apenas ideias gerais para organizar perguntas. Não diagnostica, prescreve tratamento ou substitui uma avaliação individual.",
        ],
      },
    ],
  },
];
