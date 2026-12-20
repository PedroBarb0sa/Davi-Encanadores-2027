# Entrega — Davi Encanadores

## Landing page preservada e aprimorada
- [x] Preservar apresentação da empresa, serviços, identidade visual, fotos autorizadas, contatos, redes sociais, navegação simples e CTAs de WhatsApp com mensagens contextualizadas.
- [x] Manter responsividade desktop/mobile, galeria com modal, lista de áreas atendidas e estados de contato independentes do backend.
- [x] Adicionar estados de carregamento, vazio e erro para avaliações sem impedir serviços e WhatsApp.

## Avaliações persistentes e moderação
- [x] Manter avaliações em banco MySQL compatível via Drizzle, com identificador, nome público, comentário, nota, origem, data de envio, estado de aprovação, criação e atualização.
- [x] Exibir apenas avaliações aprovadas publicamente e diferenciar Google de avaliações enviadas pelo site.
- [x] Validar entradas no servidor, limitar comentário, exigir nota válida, usar honeypot e aplicar limitação de frequência por IP.
- [x] Criar área `/admin/avaliacoes` com autenticação Manus OAuth e autorização `adminProcedure` no servidor para listar, aprovar, rejeitar, editar e remover.
- [ ] Migrar/validar registros legítimos do projeto antigo somente com acesso ao banco antigo; nenhum conteúdo fictício foi importado.

## Segurança, operação e SEO
- [x] Remover configuração legada com segredos do pacote final e documentar variáveis sem valores.
- [x] Adicionar manifest de rotas, robots.txt, sitemap.xml, canonical configurável, Open Graph/Twitter e JSON-LD LocalBusiness factual.
- [x] Documentar publicação, rollback, domínio Registro.br, DNS, HTTPS, manutenção, custos e recuperação.
- [ ] Configurar e testar backup independente periódico; a plataforma fornece persistência, mas não backup externo automático por padrão.
- [ ] Configurar domínio próprio e DNS do responsável; nenhuma alteração ou compra foi feita.

## Validação
- [ ] Instalar dependências e executar `pnpm check`, `pnpm test` e `pnpm build`.
- [ ] Validar health/rotas, manifest, assets, API pública, moderação e proteção administrativa no Preview/publicação.
- [ ] Registrar checkpoint e publicar somente após build limpo.


## Redesign brutalista premium
- [ ] Substituir integralmente a linguagem visual por uma experiência preta, branca e vermelha, com hero cinematográfico, navegação premium, cards técnicos, mosaico de galeria, CTA final e animações acessíveis.
- [ ] Preservar WhatsApp contextual, painel, métricas, galeria administrável, avaliações por estrelas, modais, SEO e responsividade.
- [ ] Validar check, testes, build, publicação pública e ZIP final.
