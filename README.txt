DAVI ENCANADORES — SITE + SISTEMA COMPLETO
==========================================

>>> COLOCAR NO AR: ver README-DEPLOY.md (Render + domínio
>>> daviencanadores.com.br + Google). SEO/robots/sitemap já estão
>>> com o domínio real. Cloudflare Workers NÃO roda este servidor Node.

O QUE TEM NESTE PACOTE
----------------------
1) Landing page nova (index.html + styles.css + app.js)
   - Título "Davi" branco / "Encanadores" vermelho
   - Chave de boca dupla 3D MODELADA de verdade (sem foto/textura),
     fiel à foto de referência: boca aberta em C nas duas pontas,
     prateada, cabo longo, reto e liso, sem texto gravado, volume
     real com chanfro e mesma aparência frente/verso (Three.js
     local em vendor/, funciona offline). Segurar e rodar livre tipo
     globo (gira infinito), inércia ao soltar e retorno lento/suave à
     posição original depois de ~1,5s. Parafusos sextavados da foto
     (cabeça hexagonal prateada, rosca escura bem marcada, ponta
     rombuda, sem arruela) e porcas hexagonais com miolo cinza
     escuro 3D ao redor e gotas translúcidas.
     Pra trocar o modelo 3D depois: ver comentário "objeto 3D do hero"
     no app.js (window.DaviHero3D.replaceModel).
   - Água no BACKGROUND (estilo CodePen WBKOpW): simulação WebGL própria
     no fundo escuro do site — passar o mouse/clicar no fundo do hero ou
     do contato faz a onda se espalhar refratando o fundo, 2D de frente.
     Não se aplica em botões, na chave 3D, cards, header ou modais
     (o canvas fica atrás do conteúdo). Sem som e sem botão de volume.
   - Site todo vermelho/preto + cinza cimento queimado texturizado
     (sem fundo branco), linhas finas/quadradinhos do hero no site
     inteiro, botões redondos, animações fluidas,
     responsivo celular e PC
   - Serviços, diferenciais, galeria com modal (anterior/próxima), 19 áreas
     atendidas, contato, WhatsApp (48) 8401-7604 com mensagem por serviço,
     Instagram @daviencanadores, SEO/JSON-LD, robots.txt e sitemap.xml
   - Avaliação SÓ POR ESTRELAS (sem comentário), com animação nas estrelas,
     enviada pro banco de dados como "pendente" até aprovar no painel

2) Sistema completo funcionando (server.js — só Node.js 18+, zero dependências)
   - Painel admin em /admin/avaliacoes (login por e-mail/senha)
   - Moderar avaliações: aprovar / rejeitar / remover
   - Métricas: visitas, cliques no WhatsApp, orçamentos, views da galeria
     (TEMPO REAL via SSE: acesso, clique e avaliação aparecem no painel
     na hora, sem recarregar; totais de avaliações/média/pendentes e
     acessos somados também)
   - Galeria editável só pelo admin logado: enviar foto do aparelho
     (JPG/PNG/WEBP até 5 MB, salva em assets/uploads/), trocar foto,
     editar título/descrição, remover e reativar — a landing mostra só
     as ativas, todas do mesmo tamanho. IMPORTANTE: assets/uploads/ e
     data/db.json precisam ficar em disco persistente na hospedagem.
   - Banco de dados em data/db.json (criado sozinho; faça backup desse
     arquivo — é ele que guarda avaliações, métricas e galeria)
   - Proteções: senha fora do código (variável de ambiente), cookie
     HttpOnly, honeypot e limite de 1 avaliação por minuto por visitante

3) sistema-original/ — código-fonte COMPLETO do projeto original
   (React + Express + tRPC + Drizzle/MySQL do Manus: client/, server/,
   drizzle/, docs/, tudo). Incluído pra nada se perder e pra migração
   futura se quiser voltar pra essa stack. O site novo NÃO depende dele.

COMO RODAR
----------
Pré-requisito: Node.js 18 ou mais novo. Não precisa npm install.

  ADMIN_EMAIL=admin@daviencanadores.com.br ADMIN_PASSWORD=sua-senha-forte node server.js

  Site:   http://localhost:3000
  Painel: http://localhost:3000/admin/avaliacoes

No Windows (PowerShell):
  $env:ADMIN_EMAIL="admin@daviencanadores.com.br"; $env:ADMIN_PASSWORD="sua-senha-forte"; node server.js

O login de administrador JA ESTA CONFIGURADO no servidor (usuario +
senha guardada somente como hash scrypt, nunca em texto puro).
Pra trocar o login na hospedagem, defina ADMIN_EMAIL (usuario ou
e-mail) e ADMIN_PASSWORD nas variaveis de ambiente: eles sobrescrevem
o login configurado.

Só a landing (sem painel/avaliações no banco): hospede os arquivos
estáticos (index.html, styles.css, app.js, assets/, vendor/) em qualquer
hospedagem estática. A avaliação cai pra salvar no navegador do visitante
e a galeria usa as 4 fotos padrão. Pra sistema completo, use o server.js.

DOMÍNIO — DÁ PRA LIGAR? SIM.
----------------------------
O sistema completo precisa de hospedagem que rode Node.js (não é só
arquivo estático). Opções comuns: VPS (Hostinger, Contabo, DigitalOcean),
Render, Railway, Fly.io. Passo a passo:

1. Suba o pacote na hospedagem e rode:  node server.js
   (defina ADMIN_EMAIL, ADMIN_PASSWORD e PORT nas variáveis de ambiente
   do painel da hospedagem; garanta que data/db.json fica em disco
   persistente, senão as avaliações somem a cada redeploy)
2. Na hospedagem, adicione o domínio personalizado (ex.: daviencanadores.com.br
   e www.daviencanadores.com.br). Ela vai te mostrar o destino DNS exato.
3. No Registro.br (ou onde comprou o domínio), em DNS / Editar zona:
   - www  -> CNAME apontando pro destino que a hospedagem mostrou
   - raiz (@) -> registro A pro IP da VPS, ou ALIAS/ANAME/redirecionamento
     pro www, conforme o que a hospedagem oferecer. Não invente IP/CNAME:
     use exatamente o valor da tela da hospedagem.
4. Aguarde a propagação (minutos até 48h) e ative o HTTPS na hospedagem
   (Let's Encrypt, geralmente 1 clique). Teste https://daviencanadores.com.br e
   https://www.daviencanadores.com.br.
5. robots.txt e sitemap.xml já estão com daviencanadores.com.br (nada a trocar aqui)
   final e, se quiser, cadastre no Google Search Console enviando o
   /sitemap.xml.

BACKUP
------
Copie data/db.json com frequência (é o banco inteiro). Restaurar =
colocar o arquivo de volta e reiniciar o servidor.

CRÉDITOS
--------
Three.js (vendor/three.min.js) — licença MIT, threejs.org.
Fotos, logo e textos: do próprio cliente (repo Davi-Encanadores-2027),
otimizadas e incluídas localmente em assets/ — o site não depende mais
do GitHub pra carregar imagem nenhuma.

ATUALIZAÇÃO 28/12 — AJUSTES DO PEDRO
- Botão do hero: "Ver serviços" (leva pra seção de serviços).
- WhatsApp: botões padrão "Entrar em contato" abrem com "Olá, Davi! Vim
  pelo site Davi Encanadores e gostaria de realizar um orçamento.";
  botões de serviço e da galeria (modal da foto) abrem com "Olá, Davi!
  Vim pelo site Davi Encanadores e tenho interesse em [serviço]."
- Galeria: grade uniforme, todas as fotos do mesmo tamanho, moldura
  com parafusinhos, brilho no hover, tilt 3D e modal maior com setas
  e swipe no celular + WhatsApp de interesse. Passou de 6 fotos,
  mostra 6 e botão "+ Ver todas as fotos" pra expandir. Regiões
  atendidas no mesmo padrão (8 recolhidas, expandir pra ver todas).
  Admin adiciona/remove/troca fotos com upload, pré-nomes de título
  editáveis e numeração automática.
- Hero: parafusos sextavados fiéis à foto (cabeça hexagonal
  prateada/grafite, haste com rosca escura bem marcada, ponta
  rombuda, sem arruela), um inclinado e um mais em pé nos locais
  roxos; porcas hexagonais com miolo cinza escuro nas bolinhas
  amarelas (sem mexer); nada cortado perto do 24H.
- Chave de boca dupla prateada fiel à foto (boca em C nas duas
  pontas, cabo longo e liso, sem texto gravado), 3D de verdade,
  girando tipo globo com retorno suave. Água/respingo só no
  background, em pé.

- Textura de ferro: chave com metal escovado, sulco no cabo e leve
  desgaste; parafusos e porcas com textura de ferro desgastado
  (grão, risquinhos, leve oxidação) — sem cara de plástico.
- Easter egg do admin: clicar 2x na logo redondinha da torneirinha
  no topo faz a logo girar tipo moeda (flip) e abre o painel de
  login na tela; credenciais certas levam pra /admin/avaliacoes.
  Um clique só continua normal (início).
- Painel em tempo real: visitas de hoje e total de acessos, cliques
  no WhatsApp, orçamentos, views da galeria, quantas avaliações
  foram feitas, média das aprovadas e pendentes — atualiza na hora
  (SSE), sem recarregar a página.

PERSISTÊNCIA — SALVO PRA SEMPRE (IMPORTANTE)
-------------------------------------------
Avaliações, métricas e galeria ficam no BANCO DO SERVIDOR
(data/db.json) e as fotos enviadas pelo painel em assets/uploads/.
Avaliou, fechou, abriu de novo, atualizou a página: continua salvo.
Reiniciou o servidor: continua salvo. O site público lê do banco ao
carregar (galeria e média das avaliações aprovadas).

EM PRODUÇÃO, a hospedagem PRECISA ter DISCO PERSISTENTE pra
data/db.json e assets/uploads/ — sem isso (ex.: container que apaga
o disco a cada redeploy), os dados somem ao republicar. Em VPS o
disco já é persistente; em Render/Railway/Fly, ative o volume/disco
persistente e aponte o app pra ele (variável DB_FILE pode apontar o
banco pra dentro do volume). Faça backup de data/db.json com
frequência: restaurar = colocar o arquivo de volta e reiniciar.

- Celular (ate 760px): hero sem elementos 3D, so tipografia e botoes,
  tudo encaixado sem overflow. PC mantem o 3D completo.
  Rosca/haste dos parafusos em cinza metal (nao preto).
- Onda/transicao embaixo do hero maior: vermelho subindo mais e
  cinza cimento queimado mesclando com o fundo da secao de baixo
  (mesma cor), com linha de brilho na borda.
- Ao rolar a pagina, letras/cards/secoes surgem na tela com animacao
  de entrada em cascata (stagger); respeita prefers-reduced-motion
  e sem JavaScript o conteudo aparece normal.
- Login admin configurado (usuario, nao e-mail; campo do easter egg
  e do /admin/avaliacoes aceita o usuario). Senha somente como hash
  scrypt no servidor; trocar via ADMIN_EMAIL/ADMIN_PASSWORD no
  ambiente da hospedagem.
