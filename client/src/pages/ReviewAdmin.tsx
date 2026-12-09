import { useEffect, useState } from "react";
import { startLogin } from "@/const";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, Check, Image, LogOut, Save, ShieldAlert, Trash2, X } from "lucide-react";

type GalleryDraft = { src: string; title: string; description: string; sortOrder: number; active: number };

export default function ReviewAdmin() {
  const { user, loading: authLoading, logout: oauthLogout } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [feedback, setFeedback] = useState("");
  const [drafts, setDrafts] = useState<Record<number, GalleryDraft>>({});
  const adminStatus = trpc.adminAuth.status.useQuery();
  const isAdmin = Boolean(adminStatus.data?.authenticated || user?.role === "admin");
  const login = trpc.adminAuth.login.useMutation({ onSuccess: () => { setPassword(""); setFeedback("Login administrativo realizado."); adminStatus.refetch(); } });
  const adminLogout = trpc.adminAuth.logout.useMutation({ onSuccess: () => { adminStatus.refetch(); } });
  const reviews = trpc.adminReviews.list.useQuery(undefined, { enabled: isAdmin, refetchInterval: 30000 });
  const metrics = trpc.metrics.summary.useQuery(undefined, { enabled: isAdmin, refetchInterval: 30000 });
  const gallery = trpc.gallery.adminList.useQuery(undefined, { enabled: isAdmin, refetchInterval: 30000 });
  const updateReview = trpc.adminReviews.update.useMutation({ onSuccess: () => { setFeedback("Avaliação atualizada."); reviews.refetch(); } });
  const removeReview = trpc.adminReviews.remove.useMutation({ onSuccess: () => { setFeedback("Avaliação removida."); reviews.refetch(); } });
  const updateGallery = trpc.gallery.update.useMutation({ onSuccess: () => { setFeedback("Foto atualizada."); gallery.refetch(); } });
  const removeGallery = trpc.gallery.remove.useMutation({ onSuccess: () => { setFeedback("Foto removida da galeria pública."); gallery.refetch(); } });

  useEffect(() => {
    if (!gallery.data) return;
    setDrafts(Object.fromEntries(gallery.data.map(item => [item.id, { src: item.src, title: item.title, description: item.description, sortOrder: item.sortOrder, active: item.active }])));
  }, [gallery.data]);

  const leave = () => { adminLogout.mutate(); void oauthLogout(); };
  if (authLoading || adminStatus.isLoading) return <main className="admin-shell"><p>Verificando acesso…</p></main>;
  if (!isAdmin) return <main className="admin-shell"><div className="admin-card"><ShieldAlert size={32} /><h1>Painel administrativo</h1><p>Entre com o e-mail e senha de administrador para gerenciar avaliações, fotos e métricas.</p><form className="review-form" onSubmit={event => { event.preventDefault(); login.mutate({ email, password }); }}><label>E-mail<input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="username" required /></label><label>Senha<input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required /></label><button className="button primary" type="submit" disabled={login.isPending}>{login.isPending ? "Entrando…" : "Entrar no painel"}</button>{login.isError && <small className="review-feedback error">{login.error.message}</small>}</form><button className="button ghost admin-oauth" onClick={() => void startLogin()}>Entrar com Manus</button><a href="/" className="admin-back">Voltar para o site</a></div></main>;

  const today = metrics.data?.[0];
  return <main className="admin-shell"><div className="admin-top"><div><a href="/" className="admin-back"><ArrowLeft size={16} /> Site público</a><h1>Administração</h1><p>Dados e alterações restritos ao administrador. Atualização automática a cada 30 segundos.</p></div><button className="button ghost" onClick={leave}><LogOut size={16} /> Sair</button></div><div className="admin-card wide">{feedback && <p className="admin-feedback">{feedback}</p>}<section className="metrics-grid"><article><strong>{today?.pageViews ?? 0}</strong><span>Visitas hoje</span></article><article><strong>{today?.whatsappClicks ?? 0}</strong><span>Cliques no WhatsApp</span></article><article><strong>{today?.quoteRequests ?? 0}</strong><span>Solicitações de orçamento</span></article><article><strong>{today?.galleryViews ?? 0}</strong><span>Visualizações da galeria</span></article></section><section className="admin-section"><h2>Avaliações</h2>{reviews.isLoading ? <p>Carregando…</p> : reviews.data?.length ? <div className="admin-review-list">{reviews.data.map(review => <article className="admin-review" key={review.id}><div className="admin-review-head"><strong>{review.name}</strong><span>{review.source === "google" ? "Google" : "Site"} · {review.status}</span></div><div className="admin-stars">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</div><p>{review.comment}</p><small>Enviado em {new Date(review.createdAt).toLocaleString("pt-BR")}</small><div className="admin-actions"><button className="button primary" onClick={() => updateReview.mutate({ id: review.id, data: { name: review.name, rating: review.rating, comment: review.comment, status: "approved" } })}><Check size={15} /> Aprovar</button><button className="button ghost" onClick={() => updateReview.mutate({ id: review.id, data: { name: review.name, rating: review.rating, comment: review.comment, status: "rejected" } })}><X size={15} /> Rejeitar</button><button className="button danger" onClick={() => removeReview.mutate({ id: review.id })}><Trash2 size={15} /> Remover</button></div></article>)}</div> : <p>Nenhuma avaliação recebida ainda.</p>}</section><section className="admin-section"><h2><Image size={20} /> Galeria de fotos</h2><p>Edite título, descrição e URL da imagem. Remover desativa a foto na landing pública.</p><div className="admin-gallery-list">{gallery.data?.map(item => { const draft = drafts[item.id] ?? item; return <article className="admin-gallery-item" key={item.id}><img src={draft.src} alt="" onError={event => { event.currentTarget.style.opacity = "0.25"; }} /><div className="admin-gallery-fields"><label>URL da foto<input value={draft.src} onChange={event => setDrafts(prev => ({ ...prev, [item.id]: { ...draft, src: event.target.value } }))} /></label><label>Título<input value={draft.title} onChange={event => setDrafts(prev => ({ ...prev, [item.id]: { ...draft, title: event.target.value } }))} /></label><label>Descrição<textarea value={draft.description} onChange={event => setDrafts(prev => ({ ...prev, [item.id]: { ...draft, description: event.target.value } }))} /></label><div className="admin-actions"><button className="button primary" onClick={() => updateGallery.mutate({ id: item.id, data: draft })}><Save size={15} /> Salvar</button><button className="button danger" onClick={() => removeGallery.mutate({ id: item.id })}><Trash2 size={15} /> Remover</button></div></div></article>; })}</div></section></div></main>;
}
