-- Davi Encanadores — schema D1 (o worker também cria sozinho na 1ª visita;
-- esta migration é pra quem preferir rodar: npx wrangler d1 migrations apply davi-encanadores-db --remote)
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, rating INTEGER NOT NULL,
  comment TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'site',
  status TEXT NOT NULL DEFAULT 'pending', createdAt TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS gallery (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  src TEXT NOT NULL, title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sortOrder INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS metrics (
  day TEXT PRIMARY KEY,
  pageViews INTEGER NOT NULL DEFAULT 0,
  whatsappClicks INTEGER NOT NULL DEFAULT 0,
  quoteRequests INTEGER NOT NULL DEFAULT 0,
  galleryViews INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS review_rate (
  ip TEXT PRIMARY KEY, lastAt INTEGER NOT NULL);

INSERT OR IGNORE INTO gallery (id,src,title,description,sortOrder,active) VALUES
(1,'/assets/trabalho-1.jpg','Reparo Hidráulico Externo','Execução de reparo hidráulico externo em área residencial, com escavação e instalação cuidadosa.',1,1),
(2,'/assets/trabalho-2.jpg','Instalação de Aquecedor','Instalação e ajuste de aquecedor em ambiente interno, com atenção à segurança e ao acabamento.',2,1),
(3,'/assets/trabalho-3.jpg','Manutenção Hidráulica','Manutenção hidráulica em pia, com troca e vedação de sifão e acabamento cuidadoso.',3,1),
(4,'/assets/trabalho-4.jpg','Reparo de Ralo','Reparo de ralo residencial para recuperar o escoamento e reduzir o risco de infiltrações.',4,1);
