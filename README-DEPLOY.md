# Davi Encanadores — colocar no ar (daviencanadores.com.br)

O site é um servidor **Node.js** (`server.js`, zero dependências): landing page +
painel admin + API de avaliações/galeria/métricas, com banco em arquivo JSON.
**Cloudflare Workers/Pages NÃO roda esse servidor** (só serve arquivo estático) —
por isso o admin/API não funcionava lá. O domínio comprado está certo e continua
seu: ele só precisa apontar pra hospedagem Node. Caminho recomendado: **Render**.

## 1. Subir o código pro GitHub (com o seu login)

1. Entre no GitHub e abra o repositório do projeto
   (`PedroBarb0sa/Davi-Encanadores-2027`) ou crie um novo, privado se preferir.
2. Suba os arquivos desta pasta na **raiz** do repositório (`server.js`,
   `index.html`, `render.yaml`, `assets/`, `vendor/` etc.).
   A pasta `sistema-original/` é só referência do sistema antigo — pode ficar
   fora do repositório de deploy.
3. Não suba `.env` nem senha nenhuma. O login admin já vem configurado no
   servidor só como hash; pra trocar, use as variáveis do passo 3.

## 2. Criar o serviço no Render

1. Crie a conta em https://render.com (dá pra entrar com o GitHub).
2. **New → Blueprint** → conecte o repositório. O `render.yaml` desta pasta já
   configura tudo: Node 20, `npm start`, healthcheck `/healthz` e disco
   persistente de 1 GB em `/var/data`.
3. **Plano:** disco persistente só existe em plano pago (Starter, ~US$ 7/mês +
   ~US$ 0,25/mês do disco de 1 GB). No plano Free dá pra testar, mas o serviço
   dorme sem visitas e **avaliações/fotos somem a cada deploy** — não entregue
   ao cliente no Free.
4. Deploy feito, o site abre em `https://davi-encanadores.onrender.com`
   (ou nome parecido). Teste: página inicial, 2 cliques na logo → login admin,
   avaliar com estrelas, fechar e reabrir (tem que continuar salvo).

## 3. Variáveis de ambiente (já vêm no render.yaml)

| Variável | Valor | Pra quê |
|---|---|---|
| `DB_FILE` | `/var/data/db.json` | banco no disco persistente |
| `UPLOADS_DIR` | `/var/data/uploads` | fotos do painel no disco |
| `PORT` | (o Render define) | não mexer |
| `ADMIN_EMAIL` + `ADMIN_PASSWORD` | só se quiser trocar o login | as duas juntas sobrescrevem o login configurado |

## 4. Apontar o domínio (Cloudflare DNS)

1. No Render: serviço → **Settings → Custom Domains → Add** →
   `daviencanadores.com.br` e `www.daviencanadores.com.br`.
   O Render mostra o endereço `...onrender.com` pra apontar.
2. No Cloudflare: domínio → **DNS → Records**:
   - **Apague** o registro errado `www.daviencanadores.com.br.daviencanadores.com.br`
     e qualquer rota/registro apontando pro Workers antigo
     (`davi-encanadores-2028...workers.dev` pode ser apagado depois).
   - **Apague** registros `AAAA` do domínio (o Render é IPv4).
   - Crie **CNAME** nome `@` → `davi-encanadores.onrender.com`
     (o endereço exato que o Render mostrar).
   - Crie **CNAME** nome `www` → mesmo endereço.
   - Deixe os dois como **DNS only** (nuvem cinza), pelo menos até o
     certificado HTTPS sair. Nuvem laranja (proxy) quebra a verificação.
3. Volte no Render e clique **Verify**. O HTTPS (cadeado) é automático e
   gratuito; pode levar de minutos a algumas horas pra propagar.

## 5. Aparecer no Google

1. https://search.google.com/search-console → adicionar propriedade
   `daviencanadores.com.br` (verificação por DNS: o Google dá um registro TXT,
   cole no Cloudflare DNS).
2. Em **Sitemaps**, envie `https://daviencanadores.com.br/sitemap.xml`
   (já está pronto, com robots.txt apontando pra ele).
3. Em **Inspeção de URL**, peça indexação da página inicial.
4. Indexar leva dias; aparecer em primeiro não é garantido — ajuda muito criar
   também o **Perfil da Empresa no Google** (Google Maps) do Davi, com o site
   linkado, telefone e área atendida em Florianópolis.

## Alternativas (configs já prontas nesta pasta)

- **Railway:** `railway.json` pronto. Crie o projeto pelo GitHub, adicione um
  **Volume** montado em `/data` e defina `DB_FILE=/data/db.json` e
  `UPLOADS_DIR=/data/uploads`.
- **Fly.io:** `fly.toml` + `Dockerfile` prontos.
  `fly volumes create davi_dados --size 1 --region gru` e depois `fly deploy`.
- Qualquer VPS/hospedagem Node 18+: `npm start` com `PORT`, `DB_FILE` e
  `UPLOADS_DIR` apontando pra pasta que não apaga em deploy.

## Checklist final antes de entregar

- [ ] `https://daviencanadores.com.br` abre com cadeado, sem erro
- [ ] `www` redireciona/abre também
- [ ] Login admin (2 cliques na logo) entra; senha errada é recusada
- [ ] Avaliação enviada continua lá depois de fechar/reabrir e de um redeploy
- [ ] Foto enviada pelo painel continua lá depois de um redeploy
- [ ] Botões de WhatsApp abrem com a mensagem pronta
- [ ] Search Console: sitemap enviado
