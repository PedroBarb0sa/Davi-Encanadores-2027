# Operação e publicação

## O que foi entregue

A landing page foi preservada com sua identidade visual, galeria, áreas atendidas, contatos, Instagram, telefone e mensagens de WhatsApp por serviço. Os assets que estavam apenas no armazenamento legado foram copiados para `client/public/assets`, portanto a nova versão não depende do projeto antigo para carregar as imagens.

O backend usa Express, tRPC e Drizzle ORM com banco MySQL compatível gerenciado pelo projeto. A tabela `site_reviews` mantém nome público, comentário, nota, origem, data de origem, status (`pending`, `approved`, `rejected`), `createdAt` e `updatedAt`. Envios públicos entram como pendentes; a página pública consulta somente aprovados. A rota `/admin/avaliacoes` aceita a sessão própria por e-mail/senha configurada como segredo protegido no projeto ou Manus OAuth, e as operações são protegidas por `adminProcedure` no servidor. A senha nunca é gravada no código.

O painel mostra visitas, cliques no WhatsApp, solicitações de orçamento e visualizações da galeria, com consulta automática a cada 30 segundos. A tabela `site_gallery` permite editar URL, título e descrição e desativar fotos; a landing consulta somente itens ativos. A galeria pública abre em modal ampliado com fechar e navegação anterior/próxima.

Também foram adicionados validação Zod, limite de 1.200 caracteres, honeypot, limite de um envio por minuto por origem de requisição, mensagens de erro genéricas, tratamento de indisponibilidade do banco sem quebrar os CTAs, `manus-routes.json`, `robots.txt`, `sitemap.xml`, canonical, Open Graph/Twitter e JSON-LD LocalBusiness factual.

## Variáveis de ambiente

O ambiente gerenciado fornece `DATABASE_URL` em runtime. A autenticação Manus usa `MANUS_PROJECT_ID`, `MANUS_OAUTH_API_URL` e `MANUS_JWT_SECRET`; a autenticação administrativa usa os segredos protegidos `ADMIN_EMAIL` e `ADMIN_PASSWORD`; o armazenamento usa `BUILT_IN_FORGE_API_URL` e `BUILT_IN_FORGE_API_KEY`. Os valores reais não devem ser commitados nem colocados no JavaScript do navegador. Para desenvolvimento local, use um `.env` fora do versionamento com esses nomes e nunca compartilhe o arquivo.

## Domínio Registro.br e HTTPS

Nenhuma compra ou alteração DNS foi feita. Após registrar o domínio, aponte o domínio raiz e `www` conforme os alvos e instruções exibidos pela hospedagem publicada. Escolha uma versão canônica (com ou sem `www`), configure redirecionamento 301 da outra versão e atualize `SITE_URL`/canonical, `robots.txt`, `sitemap.xml` e metadados sociais para o domínio final. O HTTPS/TLS deve ser emitido pela hospedagem e validado abrindo as duas variações; não publique chaves privadas no repositório.

## Publicação e rollback

A publicação é feita pelo checkpoint Git do projeto gerenciado. Antes de publicar, execute `pnpm check`, `pnpm test` e `pnpm build`. Para uma versão problemática, use Version history/Rollback no projeto e confirme a URL pública. O deploy não recria a base; migrations devem ser aditivas e executadas somente uma vez com `pnpm db:push` em ambiente autorizado.

## Backup e recuperação

A persistência do banco não é um backup independente. Não há backup externo periódico configurado ou testado nesta entrega, portanto não afirmamos que exista backup automático. Configure um job externo autorizado para exportar o banco em retenção definida, cifrar a cópia e armazená-la fora da hospedagem principal, com acesso mínimo. Uma restauração deve ocorrer primeiro em uma base de teste, aplicar o schema/migrations, validar contagem e status das avaliações e só então substituir a conexão de produção. Nunca use `DROP` ou delete em massa para testar recuperação.

## Custos e serviços externos

O projeto gerenciado, banco, autenticação Manus, armazenamento de assets e publicação dependem do plano e da política de cobrança da conta; não foi inventado preço. O domínio Registro.br tem cobrança própria. WhatsApp, Instagram, Google Search Console e um eventual WAF/serviço de backup podem exigir contas ou custos próprios. O formulário de avaliações usa o banco do projeto e não promete integração automática com avaliações do Google.

## Search Console

Depois do domínio estar em HTTPS, verifique a propriedade no Google Search Console por DNS ou meta-tag, envie `/sitemap.xml` e solicite indexação. O JSON-LD descreve a empresa e os serviços com dados já fornecidos; não usa marcação de estrelas de depoimentos próprios para tentar obter rich snippets e não promete primeira posição.

## Limitações honestas desta entrega

A sessão não teve acesso administrativo ao banco legado original, por isso não foi possível migrar registros antigos nem verificar a origem dos 284+ registros históricos. O resumo agregado informado pelo cliente permanece apenas como resumo visual; nenhum depoimento detalhado fictício foi criado. A configuração de DNS, domínio, backup externo, WAF e teste de restauração continua pendente de acesso e autorização do responsável.
