# Tutorial de entrega — Davi Encanadores

## 1. Site publicado

Site público: https://davienca-ngzqxdif.manus.space

Painel administrativo: https://davienca-ngzqxdif.manus.space/admin/avaliacoes

O painel permite moderar avaliações, editar ou remover fotos da galeria e consultar métricas. As métricas são atualizadas automaticamente a cada 30 segundos.

## 2. Acesso ao painel

Abra o endereço do painel e informe o e-mail administrativo configurado no cartão seguro do projeto. A senha não fica no código, no ZIP ou no navegador. Depois do login, use as seções **Avaliações**, **Métricas** e **Galeria de fotos**.

Na galeria, edite a URL, título e descrição e clique em **Salvar**. Para retirar uma foto do site, clique em **Remover**. A landing consulta somente imagens ativas.

## 3. Como conectar um domínio do Registro.br

1. Entre em https://registro.br e abra o domínio comprado.
2. Acesse **DNS** ou **Editar zona DNS**.
3. Use o endereço/registro fornecido pelo painel de hospedagem do projeto para criar os registros DNS. Não invente IP ou CNAME: o destino exato precisa ser o valor mostrado na tela de domínio/hosting.
4. Se a hospedagem fornecer um CNAME para `www`, crie `www` apontando para esse destino.
5. Para o domínio raiz (`seudominio.com.br`), siga o método oferecido pela hospedagem: alguns provedores usam ALIAS/ANAME ou redirecionamento do raiz para `www`.
6. Salve e aguarde a propagação. DNS pode levar de alguns minutos até 48 horas.
7. Adicione o domínio personalizado no projeto de hospedagem e aguarde a emissão automática do HTTPS.
8. Teste os dois endereços: `https://seudominio.com.br` e `https://www.seudominio.com.br`.

## 4. Antes de divulgar

Teste no celular: menu, botões de WhatsApp, formulário de estrelas, galeria ampliada e painel. Confirme que o domínio mostra HTTPS e que não há aviso de certificado. Não altere DNS enquanto o endereço de destino não estiver confirmado no painel de hospedagem.

## 5. Backup e publicação

O arquivo `davi-encanadores-final.zip` contém o projeto. Guarde-o fora do computador principal. Alterações feitas pelo painel são gravadas no banco/armazenamento do projeto e não exigem editar o ZIP. Não compartilhe senha administrativa em mensagens públicas.
