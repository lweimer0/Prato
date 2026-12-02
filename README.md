# Prato

## Aplicação, sessão e execução

O layout raiz fornece um único `QueryClient`, navegação responsiva e links para
os módulos disponíveis. As rotas do app exigem uma sessão Firebase: depois do
login, o servidor valida o ID token e define o cookie HttpOnly `prato_session`;
o middleware revalida o token antes de entregar cada página protegida. A chave
`NEXT_PUBLIC_FIREBASE_API_KEY` também é necessária no servidor para consultar o
Firebase Identity Toolkit; apesar do prefixo público, ela não é uma credencial
secreta.

Instale as dependências com `npm install`. Use `npm run dev` para desenvolver,
`npm run typecheck` para a checagem TypeScript e `npm run build` para validar a
compilação de produção. Configure Firebase Auth/Firestore e as variáveis de
`.env.example` antes de iniciar os fluxos correspondentes. Implante `firestore.rules`
com `firebase deploy --only firestore:rules`.

## Planos e provisionamento de entitlement

O acesso Free é o padrão. O servidor consulta os custom claims assinados e
administrados pelo Firebase para resolver `pratoPlan: "free" | "premium" |
"max"`; os clientes não podem conceder plano alterando Firestore ou Zustand.
Provisionamento e remoção devem ocorrer somente por um backend confiável com
Firebase Admin SDK ou por operação administrativa segura. Este repositório não
inclui endpoint público de concessão, billing nem configuração de credenciais
Admin SDK. Claims legados `aiCoachAccess: "max"` e
`gamificationAccess: "premium"` são reconhecidos apenas para AI Coach e
gamificação, respectivamente, e somente quando `pratoPlan` não está definido.
Um claim explícito `pratoPlan: "free"` prevalece e fecha os recursos pagos.
O hook compara a autorização do servidor com os claims do token Firebase e
atualiza o ID token quando detecta divergência. As Firestore Rules usam os
claims assinados do token atual; uma alteração administrativa de plano pode não
refletir em uma sessão aberta até o token ser atualizado.

O plano Premium habilita protocolos de jejum além de 16:8, receitas Premium e
planner, artigos completos, acompanhamento de treino, gamificação e fibras/
micronutrientes. O plano Max inclui esses recursos e o AI Coach e treinos
personalizados. As telas mostram um modal informativo de upgrade simulado; ele
não cobra nem altera claims. As Firestore Rules e APIs do Fitbit verificam o
plano antes de permitir gravações ou operações Premium. Leitura e exclusão dos
dados próprios continuam disponíveis para exportação e direitos de privacidade.

## PWA e modo offline

O manifest e o service worker habilitam a instalação em navegadores compatíveis.
O service worker não armazena páginas HTML, rotas de API nem dados pessoais;
em caso de falta de conexão, apresenta somente uma página genérica offline.
Cacheia apenas arquivos estáticos versionados do Next.js e os recursos
estáticos do app. A instalação e o fallback offline dependem de HTTPS, exceto
em `localhost`; dados da conta continuam exigindo conexão.

## Módulo de autenticação

O módulo de autenticação usa Firebase Authentication (e-mail/senha, Google e
Apple) e Firebase Firestore. Configure as variáveis de ambiente públicas do
Firebase com base em `.env.example`. No console do Firebase, habilite os
provedores de e-mail/senha, Google e Apple e configure os domínios autorizados.

Instale as dependências com `npm install` e inicie o Next.js com `npm run dev`.
As telas ficam disponíveis em `/login` e `/register`; após validar o ID token,
o app inicia a sessão protegida e direciona para o destino solicitado ou `/diary`.

## Módulo de registro de alimentos

O fluxo de registro está em `/food-log/add`, com telas de busca manual, leitura
de código de barras e análise de foto. Configure `GEMINI_API_KEY` e `USDA_API_KEY`
no ambiente do servidor para habilitar esses provedores; nenhuma dessas chaves
é enviada ao navegador. Open Food Facts não requer chave. O limite de 15 chamadas
por minuto e os caches locais do proxy são por processo, portanto uma implantação
com várias instâncias deve usar um rate limiter/cache compartilhado para impor
limites globais.

O Food Log usa a autenticação Firebase existente e grava os registros em
`users/{uid}/foodLog`; as regras do Firestore do projeto devem permitir ao usuário
autenticado ler/gravar apenas os próprios registros. A câmera requer HTTPS ou
localhost e permissão do navegador.

## Módulo de diário

A tela `/diary` consulta os registros do usuário pela data local salva e mostra
os totais nutricionais por dia e as refeições. O diário permite navegar entre
datas e adicionar alimentos pelo fluxo existente; busca manual, análise de foto
e código de barras usam o mesmo registro `foodLog`, com a refeição selecionada
e data local atual. Após salvar, o diário é posicionado nessa data e o Food Log
oferece um atalho para conferência. Edição/remoção não estão implementadas no
serviço.
Não há promessa de persistência offline além do cache em memória do TanStack
Query e do comportamento padrão do Firestore.

## Módulo de acompanhamento

As telas `/tracking`, `/tracking/weight` e `/tracking/water` mostram os nutrientes
disponíveis nos alimentos registrados, o histórico de peso dos últimos 30 dias e
os volumes de água anotados por dia. Fibras e micronutrientes são coletados
somente quando Open Food Facts ou USDA os fornecem; valores ausentes não são
estimados. O peso aceita uma medida diária, substituída ao salvar novamente para
a mesma data. O acompanhamento de água soma os registros informados pelo usuário.

As coleções ficam em `users/{uid}/weightLog` e `users/{uid}/waterLog`. As regras
em `firestore.rules` restringem leitura e gravação a usuários autenticados no
próprio caminho `users/{uid}`; publique-as com
`firebase deploy --only firestore:rules` ou configure as mesmas regras no
console Firebase. Macros permanecem no plano Free; fibras e micronutrientes são
Premium, validados pelo serviço de entitlement. Recharts também não está
instalado; o gráfico de peso usa SVG nativo.

## Módulo de metas

A tela `/goals` permite informar idade, altura, peso, coeficiente da equação,
nível de atividade, objetivo e metas de energia/macronutrientes. O formulário
não preenche dados pessoais nem metas presumidas. TMB e TDEE são estimados pela
equação Mifflin–St Jeor e por um fator de atividade escolhido; esses valores
são informativos, não uma prescrição de saúde. A meta calórica é definida pela
pessoa usuária, os percentuais de macros devem somar 100%, e fibras são
opcionais. A tela de tracking e o resumo do diário exibem as metas salvas quando
existem.

Perfil e metas são gravados em `users/{uid}/goals/current`, sob as regras
existentes do Firestore que restringem o acesso ao próprio usuário.

## Módulo de jejum

A tela `/fasting` oferece acompanhamento do protocolo 16:8 no plano Free,
contagem do tempo decorrido/restante, encerramento manual e histórico recente
por usuário. Também apresenta opções diárias 12:12, 14:10, 18:6, 20:4 e OMAD
(23:1), bloqueadas como Premium conforme o escopo do plano.

O serviço `useEntitlement` e o modal informativo controlam os protocolos pagos;
as Firestore Rules também impedem que o cliente inicie protocolos Premium sem
claim válido. Sessões ficam em `users/{uid}/fastingLog` e o jejum ativo em
`users/{uid}/fasting/current`; os horários são Firestore Timestamps gerados no
servidor e os dados permanecem privados. O timer apenas registra horários
escolhidos e não recomenda jejum.

## Módulo de receitas

As telas `/recipes` e `/recipes/planner` oferecem uma biblioteca inicial de 6
receitas Free pesquisáveis por nome/ingredientes e filtráveis por refeição.
Cada receita inclui rendimento, ingredientes e modo de preparo. Os macros por
porção permanecem indisponíveis porque o repositório não contém uma fonte
nutricional validada; valores não são estimados. Não há fonte para um catálogo
de 300+ receitas, então o app não afirma ter esse volume.

Receitas adicionais e planner semanal são Premium. O catálogo adicional ainda
não tem uma fonte de conteúdo no repositório; o planner semanal permite montar
e salvar refeições em `users/{uid}/mealPlanner/{weekStart}` para contas cujo
claim Premium foi confirmado. A regra do Firestore impede gravações sem o
claim, independentemente do estado da interface.

## Módulo de educação

As rotas `/education` e `/education/[slug]` oferecem uma biblioteca local de
artigos informativos em português sobre leitura de rótulos, macronutrientes,
diário alimentar, organização de refeições e interpretação de dados disponíveis.
O catálogo e os resumos são locais e não dependem de uma API de conteúdo; os
textos completos são Premium. A rota valida o entitlement no servidor antes de
renderizar o texto integral. O material é geral e informativo: não fornece
diagnóstico, prescrição ou orientação personalizada.

## Módulo de treino

A rota `/workout` permite registrar passos, calorias e sono manualmente, ou
sincronizar os valores disponíveis no Fitbit por data. Os registros ficam em
`users/{uid}/workoutLog/{YYYY-MM-DD}` e as regras do Firestore restringem o
acesso ao próprio usuário. A entrada manual funciona sem credenciais Fitbit.

Para habilitar Fitbit, registre um aplicativo OAuth do tipo **Server** em
[Fitbit Developer](https://dev.fitbit.com/apps/), cadastre o callback exato
`FITBIT_REDIRECT_URI` e permita os escopos `activity` e `sleep`. Configure
`FITBIT_CLIENT_ID`, `FITBIT_CLIENT_SECRET`, `FITBIT_REDIRECT_URI` e
`FITBIT_TOKEN_ENCRYPTION_KEY` apenas no ambiente do servidor; a última variável
deve conter 32 bytes aleatórios codificados em Base64. Não use prefixo
`NEXT_PUBLIC_` nem inclua esses valores no repositório. O fluxo usa Authorization
Code + PKCE, verifica o usuário Firebase no servidor e mantém tokens em cookie
HttpOnly/Secure criptografado com AES-256-GCM, vinculado ao UID Firebase. Os
tokens Fitbit não são enviados ao JavaScript nem gravados no Firestore. A
remoção local da conexão não revoga o consentimento Fitbit; a revogação também
deve ser feita nas configurações de aplicativos conectados da conta Fitbit.

O app solicita somente `activity` e `sleep` e aceita consentimento parcial.
Passos e calorias vêm do resumo diário Fitbit; “calorias totais” usa
`summary.caloriesOut`, que inclui gasto em repouso e não representa somente
exercício. Sono usa `summary.totalMinutesAsleep`. Campos indisponíveis permanecem
sem valor. Referências: [OAuth Fitbit com PKCE](https://dev.fitbit.com/build/reference/web-api/developer-guide/authorization/),
[resumo diário de atividade](https://dev.fitbit.com/build/reference/web-api/activity/get-daily-activity-summary/)
e [registro de sono](https://dev.fitbit.com/build/reference/web-api/sleep/get-sleep-log-by-date/).

Treinos são Premium e planos personalizados são Max. A tela, os endpoints Fitbit
e as regras que gravam métricas exigem os claims correspondentes. Nenhuma fonte
licenciada de vídeo está configurada, então a tela não incorpora vídeos
externos nem apresenta players falsos; exibe apenas prévias de roteiros próprios.
Não há geração de treino personalizado nesta etapa.

## Módulo AI Coach

A rota `/ai-coach` oferece uma conversa em português com respostas limitadas a
três parágrafos. O proxy `/api/gemini` valida o token Firebase no servidor,
mantém `GEMINI_API_KEY` fora do navegador, valida tamanho/formato do histórico e
envia ao Gemini apenas as mensagens, o perfil/metas disponíveis e os totais e
alimentos do diário da data selecionada. O app não salva mensagens ou imagens;
o histórico permanece apenas na memória da página aberta.

O AI Coach é exclusivo Max. A API e o hook de entitlement consultam o plano
confiável no servidor; o claim legado `aiCoachAccess: "max"` também é aceito
quando `pratoPlan` não está definido. Claims devem ser atribuídos/removidos
somente por um backend confiável ou por administração Firebase; nunca pelo
cliente.

O serviço aplica uma cota de 500 respostas por usuário/dia UTC, uma fila curta,
limite de rajada e retry com backoff. O limite de rajada, a cota e a fila atuais
ficam em memória por processo, portanto reinícios e múltiplas instâncias não
compartilham os contadores; antes de escalar a implantação, conecte um
armazenamento/rate limiter distribuído para impor a cota global. Requisições
limitadas retornam mensagem em português e `Retry-After`.

Defina `GEMINI_API_KEY` apenas no servidor e opcionalmente `GEMINI_MODEL`
(padrão `gemini-2.5-flash`). Use uma chave restrita à Generative Language API
ou uma authorization key conforme a
[documentação oficial de chaves Gemini](https://ai.google.dev/gemini-api/docs/api-key).
Não use prefixo `NEXT_PUBLIC_` nem registre a chave. As respostas são
informativas: o coach não diagnostica, prescreve tratamento ou substitui um
profissional de saúde. Perguntas clínicas recebem orientação cautelosa para
procurar suporte profissional.

## Módulo Gamification

A rota `/gamification` reconhece dias em que há pelo menos um alimento no
diário: cada data pode render 10 pontos uma única vez. Marcos contam dias
registrados; não há sequência obrigatória, placar competitivo ou recompensas
por restrição alimentar, jejum ou perda de peso. Os registros são privados e
persistidos em `users/{uid}/gamificationDays/{data}`. O progresso exibido é
derivado desses registros imutáveis, portanto reconsultar a página não duplica
pontos.

O acesso Premium fica fechado por padrão e é confirmado pelo serviço de
entitlement; o claim legado `gamificationAccess: "premium"` é aceito apenas
quando `pratoPlan` não está definido. As regras do Firestore também verificam o
claim e permitem criar apenas um registro diário com 10 pontos, sem atualização.
A pessoa proprietária pode ler e excluir seus registros para atender aos
direitos de acesso e exclusão, mesmo sem o claim Premium.

## Módulo Settings e privacidade

A rota `/settings` permite exportar um JSON com metadados básicos da conta,
`users/{uid}` e as coleções `foodLog`, `weightLog`, `waterLog`, `fasting`,
`fastingLog`, `goals`, `mealPlanner`, `workoutLog` e `gamificationDays`, paginadas
em lotes de 200 documentos. Os documentos conhecidos `fasting/current` e
`goals/current` estão incluídos nessas coleções. Erros de leitura e campos com
tipos não serializáveis são identificados no manifesto e tornam a exportação
explicitamente parcial. Campos cujos nomes indicam senha, token, cookie,
credencial, chave ou segredo são omitidos e listados no arquivo. Tokens Fitbit
ficam em cookies HttpOnly criptografados e não são lidos nem exportados.

A exclusão exige confirmação digitada e reautenticação Firebase recente.
Remove somente os caminhos conhecidos sob `users/{uid}` e, depois, a conta
Firebase; operações em coleções usam lotes de até 400 documentos. Falhas
parciais informam os caminhos e a quantidade removida, sem reportar sucesso.
A tela limpa os cookies Fitbit apenas no navegador atual; isso não revoga o
consentimento concedido ao Fitbit, que deve ser revogado nas configurações da
conta Fitbit. Regras adicionais ou subcoleções criadas futuramente precisam ser
incluídas no inventário e no fluxo antes de serem consideradas exportadas ou
excluídas.
