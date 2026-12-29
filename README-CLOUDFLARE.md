# Davi Encanadores no Cloudflare Workers — 100% GRÁTIS

Sem mensalidade e sem cartão: site + painel admin + avaliações + galeria
rodando no Worker que já existe (`davi-encanadores-2028`), com o domínio
`daviencanadores.com.br` que já está no Cloudflare.

- **Banco:** D1 (grátis) — avaliações, galeria, métricas
- **Fotos do painel:** KV (grátis, sem cartão — R2 pede cartão, por isso KV)
- **Senha do admin:** secret no Cloudflare, nunca no código/GitHub

## Passo a passo (uma vez só)

### 1. Criar o banco D1
Cloudflare → **Storage & Databases → D1 → Create database**
- Nome: `davi-encanadores-db`
- Copie o **Database ID** que aparece.

### 2. Criar o KV das fotos
Cloudflare → **Storage & Databases → KV → Create namespace**
- Nome: `davi-encanadores-fotos`
- Copie o **ID** do namespace.

### 3. Colar os IDs no `wrangler.toml` (no GitHub)
Troque `COLE-AQUI-O-ID-DO-D1` e `COLE-AQUI-O-ID-DO-KV` pelos IDs copiados
e faça commit. (Sem isso o deploy falha.)

### 4. Conectar o GitHub no Worker
Cloudflare → **Workers & Pages → davi-encanadores-2028 → Settings → Build**
- Connect GitHub → repositório `PedroBarb0sa/Davi-Encanadores-2027`, branch `main`
- **Build command:** `node scripts/build-cloudflare.mjs`
- **Deploy command:** `npx wrangler deploy`
- Root directory: `/` (raiz)

A partir daí, todo commit no GitHub publica sozinho.

### 5. Senha do admin (secret)
Worker → **Settings → Variables and Secrets → Add → Secret**
- Nome: `ADMIN_PASSWORD`
- Valor: a senha do painel (a mesma já combinada)
- O usuário já está no `wrangler.toml` (`DaviENC232`). Não coloque a senha
  em nenhum arquivo do repositório.

Depois de salvar o secret, faça um novo deploy (Deployments → Retry, ou
qualquer commit) pra ele valer.

### 6. Domínio www + raiz
Worker → **Settings → Domains & Routes → Add → Custom Domain**, duas vezes:
- `daviencanadores.com.br`
- `www.daviencanadores.com.br`

E **apague o domínio duplicado** que está lá hoje
(`www.daviencanadores.com.br.daviencanadores.com.br`) — ele foi digitado
com o domínio inteiro num campo que já acrescenta a zona.
O HTTPS (cadeado) é automático e grátis; pode levar alguns minutos.

### 7. Conferir
- `https://www.daviencanadores.com.br` abre o site novo (não o antigo)
- Avaliar com estrelas → entra como pendente
- 2 cliques na logo → login admin → aprovar avaliação, ver métricas,
  trocar foto da galeria

O banco e as 4 fotos iniciais são criados sozinhos na primeira visita.
A migration em `migrations/0001_init.sql` é opcional (mesmo schema).

## Limites do plano grátis (sobra pra esse site)

- **Workers:** 100 mil requisições/dia
- **D1:** 5 GB, 5 milhões de leituras/dia, 100 mil escritas/dia
- **KV:** 1 GB total, 100 mil leituras/dia, 1.000 escritas/dia
  (foto do painel: até 5 MB cada — cabem centenas)
- Sem custo mensal; se um dia estourar, o site só pausa até o dia seguinte,
  não gera cobrança surpresa no plano grátis.

## Teste local (opcional)

```bash
node scripts/build-cloudflare.mjs
node test/worker.test.mjs        # testes da API sem Cloudflare
npx wrangler dev                 # site local igual ao publicado
```
Pra login local, copie `.dev.vars.example` pra `.dev.vars` e ponha uma senha.
