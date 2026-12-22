import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import {
  Search, LogIn, LogOut, Plus, Pencil, Trash2, X, ImagePlus,
  ShieldCheck, Bike, KeyRound, Flame, MessageCircle,
  Download, Upload, Eye, EyeOff, RotateCcw, Users, ShoppingCart, Minus,
  Home, ChevronLeft, ChevronRight, Image
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from './lib/supabase';

const STORE_SLUG = 'piedade';
const STORE_NAME = 'Piedade';
const BUCKET = 'product-photos';
const BANNER_BUCKET = 'promo-banners';

const money = value =>
  Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });

function SetupNotice() {
  return (
    <main className="setup">
      <div className="brand-mark">B</div>
      <h1>Conecte o Supabase</h1>
      <p>
        Confira se o arquivo <b>.env</b> está na raiz do projeto e contém
        VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY. Depois reinicie o servidor.
      </p>
    </main>
  );
}

function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;

    supabase.auth.getSession().then(({ data }) => {
      if (alive) setSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, next) => setSession(next)
    );

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let alive = true;

    async function load() {
      if (!session?.user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);

      const { data, error } = await supabase
        .from('profiles')
        .select('id,full_name,role')
        .eq('id', session.user.id)
        .maybeSingle();

      if (alive) {
        setProfile(error ? null : data);
        setLoading(false);
      }
    }

    load();

    return () => {
      alive = false;
    };
  }, [session]);

  return children({ session, profile, loading });
}

export default function App() {
  if (!isSupabaseConfigured) return <SetupNotice />;

  return (
    <AuthProvider>
      {auth => (
        <Routes>
          <Route path="/" element={<Catalog {...auth} />} />
          <Route path="/cliente" element={<Catalog {...auth} />} />
          <Route path="/login" element={<Login {...auth} />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="/admin"
            element={
              <Protected {...auth}>
                <Admin {...auth} />
              </Protected>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </AuthProvider>
  );
}

/* =========================================================
   CABEÇALHO
   ========================================================= */

function Header({
  session,
  onLogout,
  admin = false,
  promoCount = 0,
  onPromos,
  cartCount = 0,
  onCart
}) {
  return (
    <header className="site-header">
      <div className="header-inner">

        <Link to="/" className="brand">
          <img
            className="brand-logo"
            src="/newvia-logo.webp"
            alt="Bajaj Newvia"
          />

          <span>
            <b>Catálogo de Peças Bajaj</b>
            <small>NEWVIA · UNIDADE PIEDADE</small>
          </span>
        </Link>

        <div className="header-actions">

          {/* O botão Início aparece somente no painel administrativo */}
          {admin && (
            <Link className="header-link home-link" to="/">
              <Home size={16} />
              Início
            </Link>
          )}

          {/* Carrinho e promoções aparecem no catálogo */}
          {!admin && (
            <>
              <button
                className="cart-header"
                onClick={onCart}
              >
                <ShoppingCart size={17} />
                Carrinho
                <b>{cartCount}</b>
              </button>

              <button
                className="promo-header"
                onClick={onPromos}
              >
                <Flame size={16} />
                Promoções
                <b>{promoCount}</b>
              </button>
            </>
          )}

          {session ? (
            <>
              <Link className="header-link" to="/admin">
                Gerenciar catálogo
              </Link>

              <button
                className="header-icon"
                title="Sair"
                onClick={onLogout}
              >
                <LogOut size={18} />
              </button>
            </>
          ) : (
            <Link className="header-link" to="/login">
              <LogIn size={16} />
              Entrar
            </Link>
          )}

        </div>
      </div>
    </header>
  );
}

async function logout() {
  await supabase.auth.signOut();
}

/* =========================================================
   CATÁLOGO
   ========================================================= */

function Catalog({ session }) {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');
  const [brand, setBrand] = useState('Todas');
  const [onlyPromos, setOnlyPromos] = useState(false);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [whatsapp, setWhatsapp] = useState('');
  const [promoMode, setPromoMode] = useState(false);
  const [error, setError] = useState('');
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [banners, setBanners] = useState([]);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [showFilters, setShowFilters] = useState(true);

  function addToCart(product) {
    setCart(items => {
      const found = items.find(item => item.product.id === product.id);

      return found
        ? items.map(item =>
            item.product.id === product.id
              ? { ...item, quantity: item.quantity + 1 }
              : item
          )
        : [...items, { product, quantity: 1 }];
    });

    setSelected(null);
  }

  function changeCartQuantity(productId, delta) {
    setCart(items =>
      items
        .map(item =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter(item => item.quantity > 0)
    );
  }

  function removeFromCart(productId) {
    setCart(items =>
      items.filter(item => item.product.id !== productId)
    );
  }

  function sendCartToWhatsApp() {
    const phone = (whatsapp || '').replace(/\D/g, '');

    const lines = cart.map(({ product, quantity }) =>
      `• ${product.name}${product.code ? ` (cód. ${product.code})` : ''} — quantidade: ${quantity} — ${money(
        product.is_promo && Number(product.promo_price) > 0
          ? product.promo_price
          : product.price
      )}`
    );

    const total = cart.reduce(
      (sum, item) =>
        sum +
        (Number(
          item.product.is_promo && item.product.promo_price
            ? item.product.promo_price
            : item.product.price
        ) || 0) *
          item.quantity,
      0
    );

    const message =
      `Olá! Gostaria de consultar estes produtos do Catálogo de Peças Bajaj - Newvia Piedade:\n\n` +
      `${lines.join('\n')}\n\n` +
      `Total estimado: ${money(total)}\n\n` +
      `Podem confirmar disponibilidade, por favor?`;

    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;

    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async function load() {
    setLoading(true);
    setError('');

    const { data, error } = await supabase
      .from('products')
      .select('*,product_images(id,image_url,storage_path,sort_order)')
      .eq('store_slug', STORE_SLUG)
      .eq('active', true)
      .order('created_at', { ascending: false });

    if (error) {
      setError(error.message);
    } else {
      setProducts(data || []);
    }

    const settings = await supabase
      .from('store_settings')
      .select('whatsapp_phone')
      .eq('store_slug', STORE_SLUG)
      .maybeSingle();

    if (settings.data?.whatsapp_phone) {
      setWhatsapp(settings.data.whatsapp_phone);
    }

    const [bannerResult, preferenceResult] = await Promise.all([
      supabase.from('promo_banners').select('*').eq('store_slug', STORE_SLUG).eq('active', true).order('sort_order', { ascending: true }),
      supabase.from('catalog_preferences').select('show_filters').eq('store_slug', STORE_SLUG).maybeSingle()
    ]);
    if (!bannerResult.error) setBanners(bannerResult.data || []);
    if (!preferenceResult.error && preferenceResult.data) setShowFilters(preferenceResult.data.show_filters);

    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (banners.length < 2) return;
    const timer = window.setInterval(() => setBannerIndex(i => (i + 1) % banners.length), 5500);
    return () => window.clearInterval(timer);
  }, [banners.length]);

  useEffect(() => {
    if (bannerIndex >= banners.length) setBannerIndex(0);
  }, [banners.length, bannerIndex]);

  const categories = useMemo(
    () => [
      'Todos',
      ...new Set(products.map(p => p.category).filter(Boolean))
    ],
    [products]
  );

  const brands = ['Todas', 'Fly', 'Helt', 'Peels', 'Bajaj/Geral'];

  const promoCount = products.filter(
    p => p.is_promo && p.promo_price != null
  ).length;

  const shown = useMemo(
    () =>
      products.filter(p => {
        const text =
          `${p.name} ${p.code || ''} ${p.brand || ''} ${p.size_color || ''} ${p.notes || ''}`.toLowerCase();

        return (
          (category === 'Todos' || p.category === category) &&
          (brand === 'Todas' || p.brand === brand) &&
          (!onlyPromos || (p.is_promo && p.promo_price != null)) &&
          text.includes(search.toLowerCase())
        );
      }),
    [products, category, brand, onlyPromos, search]
  );

  function reset() {
    setSearch('');
    setCategory('Todos');
    setBrand('Todas');
    setOnlyPromos(false);
    setPromoMode(false);
  }

  return (
    <>
      <Header
        session={session}
        onLogout={logout}
        promoCount={promoCount}
        cartCount={cart.reduce((n, item) => n + item.quantity, 0)}
        onCart={() => setCartOpen(true)}
        onPromos={() => {
          setPromoMode(v => !v);
          setOnlyPromos(v => !v);
        }}
      />

      {showFilters && <section className="filter-section">
        <div className="filter-inner">
          <div className="filter-top">

            <nav className="category-tabs">
              {categories.map(c => (
                <button
                  key={c}
                  className={category === c ? 'cat-tab active' : 'cat-tab'}
                  onClick={() => setCategory(c)}
                >
                  {c}
                </button>
              ))}
            </nav>

            <div className="filter-controls">
              <label className="search-box">
                <Search size={17} />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Buscar modelo, cor, tamanho..."
                />
              </label>

              <select
                value={brand}
                onChange={e => setBrand(e.target.value)}
                aria-label="Filtrar marca"
              >
                {brands.map(b => (
                  <option key={b} value={b}>
                    {b === 'Todas' ? 'Todas as marcas' : b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="filter-bottom">
            <span>
              {loading
                ? 'Carregando catálogo...'
                : `${shown.length} ${
                    shown.length === 1
                      ? 'produto encontrado'
                      : 'produtos encontrados'
                  }`}
            </span>

            <div>
              <label className="promo-check">
                <input
                  type="checkbox"
                  checked={onlyPromos}
                  onChange={e => setOnlyPromos(e.target.checked)}
                />
                Apenas em promoção
              </label>

              <button className="text-button" onClick={reset}>
                Limpar filtros
              </button>
            </div>
          </div>
        </div>
      </section>}

      <main className="catalog-main">

        {banners.length > 0 && (
          <section className="promo-carousel" aria-label="Banners promocionais">
            <a className="promo-slide" href={banners[bannerIndex]?.link_url || '#'}
              onClick={e => { if (!banners[bannerIndex]?.link_url) e.preventDefault(); }}
              target={banners[bannerIndex]?.link_url ? '_blank' : undefined}
              rel="noreferrer">
              <img src={banners[bannerIndex]?.image_url} alt={banners[bannerIndex]?.title || 'Promoção NEWVIA Piedade'} />
              {(banners[bannerIndex]?.title || banners[bannerIndex]?.subtitle) && (
                <span className="promo-slide-caption">
                  {banners[bannerIndex]?.title && <strong>{banners[bannerIndex].title}</strong>}
                  {banners[bannerIndex]?.subtitle && <small>{banners[bannerIndex].subtitle}</small>}
                </span>
              )}
            </a>
            {banners.length > 1 && <>
              <button className="promo-arrow prev" aria-label="Banner anterior" onClick={() => setBannerIndex(i => (i - 1 + banners.length) % banners.length)}><ChevronLeft /></button>
              <button className="promo-arrow next" aria-label="Próximo banner" onClick={() => setBannerIndex(i => (i + 1) % banners.length)}><ChevronRight /></button>
              <div className="promo-dots">{banners.map((b, i) => <button key={b.id} className={i === bannerIndex ? 'active' : ''} aria-label={`Ir para banner ${i+1}`} onClick={() => setBannerIndex(i)} />)}</div>
            </>}
          </section>
        )}

        {error && <p className="error-banner">{error}</p>}

        {loading ? (
          <div className="empty-state">Carregando produtos...</div>
        ) : shown.length ? (
          <div className="product-grid">
            {shown.map(p => (
              <ProductCard
                key={p.id}
                product={p}
                onClick={() => setSelected(p)}
                onAdd={() => addToCart(p)}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div>🏍️</div>
            <h2>Nenhum produto encontrado</h2>
            <p>Tente ajustar os filtros ou buscar outro termo.</p>
            <button className="primary-btn" onClick={reset}>
              Mostrar todo o catálogo
            </button>
          </div>
        )}
      </main>

      <footer className="site-footer">
        <span>CATÁLOGO DE ACESSÓRIOS BAJAJ · NEWVIA PIEDADE</span>
        {whatsapp && <span>WhatsApp: {whatsapp}</span>}
      </footer>

      {selected && (
        <ProductModal
          product={selected}
          whatsapp={whatsapp}
          onClose={() => setSelected(null)}
          onAdd={() => addToCart(selected)}
        />
      )}

      {cartOpen && (
        <CartModal
          cart={cart}
          onClose={() => setCartOpen(false)}
          onChange={changeCartQuantity}
          onRemove={removeFromCart}
          onSend={sendCartToWhatsApp}
        />
      )}
    </>
  );
}

/* =========================================================
   CARD DE PRODUTO
   ========================================================= */

function ProductCard({ product, onClick, onAdd }) {
  const images = [...(product.product_images || [])].sort(
    (a, b) => a.sort_order - b.sort_order
  );

  const promo = product.is_promo && Number(product.promo_price) > 0;

  const discount =
    product.discount_percent ||
    (promo && product.price
      ? Math.round((1 - product.promo_price / product.price) * 100)
      : 0);

  return (
    <article className="product-card">
      <button className="product-card-open" onClick={onClick}>
        <div className="product-photo">
          {images[0]?.image_url ? (
            <img src={images[0].image_url} alt={product.name} />
          ) : (
            <div className="photo-placeholder">
              <Bike size={54} />
              <span>BAJAJ</span>
            </div>
          )}

          {promo && (
            <span className="discount-badge">
              -{discount || Math.round((1 - product.promo_price / product.price) * 100)}%
            </span>
          )}
        </div>

        <div className="product-info">
          <div className="product-tags">
            <span>{product.brand || 'Bajaj/Geral'}</span>
            <span>{product.category || 'Acessório'}</span>
          </div>

          <h3>{product.name}</h3>

          {product.size_color && (
            <p className="product-size">{product.size_color}</p>
          )}

          <div className="product-price">
            {promo ? (
              <>
                <del>{money(product.price)}</del>
                <strong>{money(product.promo_price)}</strong>
              </>
            ) : (
              <strong>
                {product.price != null ? money(product.price) : 'Consulte'}
              </strong>
            )}
          </div>

          <span className="details-link">
            Ver detalhes <span>→</span>
          </span>
        </div>
      </button>

      <button className="add-cart-btn" onClick={onAdd}>
        <ShoppingCart size={15} />
        Adicionar ao carrinho
      </button>
    </article>
  );
}

/* =========================================================
   DETALHES DO PRODUTO
   ========================================================= */

function ProductModal({ product, whatsapp, onClose, onAdd }) {
  const images = [...(product.product_images || [])].sort(
    (a, b) => a.sort_order - b.sort_order
  );

  const [active, setActive] = useState(images[0]?.image_url || '');

  useEffect(() => {
    setActive(images[0]?.image_url || '');
  }, [product.id]);

  const promo = product.is_promo && Number(product.promo_price) > 0;
  const phone = (whatsapp || '').replace(/\D/g, '');

  const message = `Olá! Tenho interesse no acessório ${product.name} da loja Bajaj Piedade.`;

  const wa = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className="detail-modal"
        onClick={e => e.stopPropagation()}
      >
        <button className="modal-close" onClick={onClose}>
          <X />
        </button>

        <div className="detail-gallery">
          <div className="main-image">
            {active ? (
              <img src={active} alt={product.name} />
            ) : (
              <div className="photo-placeholder">
                <Bike size={70} />
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="thumbs">
              {images.map(img => (
                <button
                  key={img.id}
                  className={active === img.image_url ? 'selected' : ''}
                  onClick={() => setActive(img.image_url)}
                >
                  <img src={img.image_url} alt="Miniatura" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="detail-copy">
          <div className="product-tags">
            <span>{product.brand || 'Bajaj/Geral'}</span>
            <span>{product.category}</span>
          </div>

          <h2>{product.name}</h2>

          {product.code && (
            <p className="muted">Código: {product.code}</p>
          )}

          {product.size_color && (
            <p className="detail-meta">
              Tamanho / Cor: {product.size_color}
            </p>
          )}

          {product.notes && (
            <div className="description">
              <h4>Detalhes do produto</h4>
              <p>{product.notes}</p>
            </div>
          )}

          {product.description && (
            <div className="description">
              <h4>Descrição</h4>
              <p>{product.description}</p>
            </div>
          )}

          {product.specifications && (
            <div className="description">
              <h4>Características</h4>
              <p>{product.specifications}</p>
            </div>
          )}

          <div className="detail-price">
            {promo ? (
              <>
                <del>{money(product.price)}</del>
                <strong>{money(product.promo_price)}</strong>
              </>
            ) : (
              <strong>
                {product.price != null ? money(product.price) : 'Consulte'}
              </strong>
            )}
          </div>

          <button className="add-cart-btn modal-add" onClick={onAdd}>
            <ShoppingCart size={17} />
            Adicionar ao carrinho
          </button>

          <a
            className="whatsapp-btn"
            href={wa}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={18} />
            Solicitar no WhatsApp
          </a>
        </div>
      </section>
    </div>
  );
}

/* =========================================================
   CARRINHO
   ========================================================= */

function CartModal({ cart, onClose, onChange, onRemove, onSend }) {
  const totalItems = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const total = cart.reduce(
    (sum, item) =>
      sum +
      (Number(
        item.product.is_promo && item.product.promo_price
          ? item.product.promo_price
          : item.product.price
      ) || 0) *
        item.quantity,
    0
  );

  return (
    <div className="modal-backdrop cart-backdrop" onClick={onClose}>
      <section
        className="cart-modal"
        onClick={e => e.stopPropagation()}
      >
        <div className="cart-head">
          <div>
            <h2>
              <ShoppingCart size={21} />
              Meu carrinho
            </h2>
            <p>
              {totalItems}{' '}
              {totalItems === 1
                ? 'produto selecionado'
                : 'produtos selecionados'}
            </p>
          </div>

          <button className="modal-close" onClick={onClose}>
            <X />
          </button>
        </div>

        {!cart.length ? (
          <div className="empty-state cart-empty">
            <ShoppingCart size={35} />
            <h2>Seu carrinho está vazio</h2>
            <p>
              Adicione produtos ao carrinho para enviar sua lista pelo WhatsApp.
            </p>
            <button className="primary-btn" onClick={onClose}>
              Continuar escolhendo
            </button>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {cart.map(({ product, quantity }) => (
                <div className="cart-item" key={product.id}>
                  <div className="cart-item-photo">
                    {product.product_images?.[0]?.image_url ? (
                      <img
                        src={product.product_images[0].image_url}
                        alt=""
                      />
                    ) : (
                      <Bike />
                    )}
                  </div>

                  <div className="cart-item-info">
                    <b>{product.name}</b>

                    <small>
                      {product.code
                        ? `Código: ${product.code}`
                        : product.category || 'Peça Bajaj'}
                    </small>

                    <strong>
                      {money(
                        product.is_promo && product.promo_price
                          ? product.promo_price
                          : product.price
                      )}
                    </strong>

                    <div className="quantity-control">
                      <button
                        onClick={() => onChange(product.id, -1)}
                        aria-label="Diminuir"
                      >
                        <Minus size={14} />
                      </button>

                      <span>{quantity}</span>

                      <button
                        onClick={() => onChange(product.id, 1)}
                        aria-label="Aumentar"
                      >
                        <Plus size={14} />
                      </button>

                      <button
                        className="remove-cart"
                        onClick={() => onRemove(product.id)}
                      >
                        <Trash2 size={14} />
                        Remover
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="cart-summary">
              <div>
                <span>Total estimado</span>
                <strong>{money(total)}</strong>
              </div>

              <small>
                Valores e disponibilidade serão confirmados pela loja no WhatsApp.
              </small>

              <button className="whatsapp-btn" onClick={onSend}>
                <MessageCircle size={18} />
                Enviar pedido pelo WhatsApp
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

/* =========================================================
   LOGIN
   ========================================================= */

function Login({ session }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  if (session) return <Navigate to="/admin" replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      setError('Não foi possível entrar. Confira seu e-mail e senha.');
    } else {
      nav('/admin');
    }

    setBusy(false);
  }

  return (
    <>
      <Header />

      <main className="login-wrap">
        <form className="login-card" onSubmit={submit}>
          <div className="login-icon">
            <ShieldCheck />
          </div>

          <h1>Acesso administrativo</h1>
          <p>Entre com seu usuário da loja Piedade.</p>

          <label>
            E-mail
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </label>

          <label>
            Senha
            <input
              type="password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </label>

          {error && <p className="error">{error}</p>}

          <button className="primary-btn" disabled={busy}>
            {busy ? 'Entrando...' : 'Entrar'}
          </button>

          <Link className="back-link" to="/forgot-password">
            Esqueci minha senha
          </Link>

          <Link className="back-link" to="/">
            Voltar ao catálogo
          </Link>
        </form>
      </main>
    </>
  );
}

/* =========================================================
   RECUPERAÇÃO DE SENHA
   ========================================================= */

function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');

    const redirectTo = `${window.location.origin}/reset-password`;

    const { error } = await supabase.auth.resetPasswordForEmail(
      email,
      { redirectTo }
    );

    if (error) {
      setError(error.message);
    } else {
      setMessage(
        'Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.'
      );
    }

    setBusy(false);
  }

  return (
    <main className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="login-icon">
          <KeyRound />
        </div>

        <h1>Recuperar senha</h1>
        <p>
          Informe o e-mail cadastrado para receber o link de recuperação.
        </p>

        <label>
          E-mail
          <input
            type="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
          />
        </label>

        {error && <p className="error">{error}</p>}
        {message && <p className="notice">{message}</p>}

        <button className="primary-btn" disabled={busy}>
          {busy ? 'Enviando...' : 'Enviar link'}
        </button>

        <Link className="back-link" to="/login">
          Voltar ao login
        </Link>
      </form>
    </main>
  );
}

function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (password.length < 8) {
      return setError('A senha precisa ter pelo menos 8 caracteres.');
    }

    if (password !== confirm) {
      return setError('As senhas não coincidem.');
    }

    setBusy(true);

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setError(error.message);
    } else {
      setMessage(
        'Senha alterada. Agora você pode entrar com a nova senha.'
      );
    }

    setBusy(false);
  }

  return (
    <main className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="login-icon">
          <KeyRound />
        </div>

        <h1>Redefinir senha</h1>
        <p>Cadastre uma nova senha para sua conta.</p>

        <label>
          Nova senha
          <input
            type="password"
            minLength="8"
            required
            value={password}
            onChange={e => setPassword(e.target.value)}
          />
        </label>

        <label>
          Confirmar senha
          <input
            type="password"
            minLength="8"
            required
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
          />
        </label>

        {error && <p className="error">{error}</p>}
        {message && <p className="notice">{message}</p>}

        <button className="primary-btn" disabled={busy}>
          {busy ? 'Salvando...' : 'Salvar nova senha'}
        </button>

        <Link className="back-link" to="/login">
          Ir para o login
        </Link>
      </form>
    </main>
  );
}

/* =========================================================
   PROTEÇÃO DO PAINEL
   ========================================================= */

function Protected({ session, profile, loading, children }) {
  if (loading) {
    return <div className="empty-state">Verificando acesso...</div>;
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (!profile) {
    return (
      <main className="login-wrap">
        <div className="login-card">
          <h2>Perfil não configurado</h2>
          <p>
            Peça ao administrador para verificar seu cadastro no Supabase.
          </p>
          <button className="primary-btn" onClick={logout}>
            Sair
          </button>
        </div>
      </main>
    );
  }

  return children;
}

/* =========================================================
   PAINEL ADMINISTRATIVO
   ========================================================= */

function Admin({ session, profile }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);

    const { data, error } = await supabase
      .from('products')
      .select('*,product_images(id,image_url,storage_path,sort_order)')
      .eq('store_slug', STORE_SLUG)
      .order('created_at', { ascending: false });

    if (error) {
      setError(error.message);
    } else {
      setProducts(data || []);
      setError('');
    }

    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function remove(p) {
    if (!window.confirm(`Excluir "${p.name}"?`)) return;

    const paths = (p.product_images || [])
      .map(x => x.storage_path)
      .filter(Boolean);

    if (paths.length) {
      await supabase.storage.from(BUCKET).remove(paths);
    }

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', p.id);

    if (error) {
      setError(error.message);
    } else {
      setNotice('Produto excluído.');
    }

    load();
  }

  async function saveSettings(phone) {
    const { error } = await supabase
      .from('store_settings')
      .upsert(
        {
          store_slug: STORE_SLUG,
          whatsapp_phone: phone
        },
        { onConflict: 'store_slug' }
      );

    if (error) {
      setError(error.message);
    } else {
      setNotice('WhatsApp da loja atualizado.');
    }
  }

  function exportJson() {
    const blob = new Blob(
      [JSON.stringify(products, null, 2)],
      { type: 'application/json' }
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');

    a.href = url;
    a.download = 'backup-catalogo-piedade.json';
    a.click();

    URL.revokeObjectURL(url);
  }

  async function importJson(file) {
    try {
      const parsed = JSON.parse(await file.text());

      if (!Array.isArray(parsed)) {
        throw new Error('O arquivo não contém uma lista de produtos.');
      }

      setNotice(
        'Importação de backup: use o cadastro para incluir produtos e fotos. Os registros exportados não são inseridos automaticamente para evitar duplicações.'
      );
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <Header
        session={session}
        admin
        onLogout={logout}
      />

      <main className="admin-container">
        <div className="admin-heading">
          <div>
            <span className="eyebrow">PAINEL DA LOJA · PIEDADE</span>
            <h1>Gerenciar catálogo</h1>
            <p>
              Olá, {profile.full_name || session.user.email}. Acesso:{' '}
              {profile.role === 'admin' ? 'Administrador' : 'Funcionário'}.
            </p>
          </div>

          <button
            className="primary-btn"
            onClick={() => setEditing({})}
          >
            <Plus size={18} />
            Novo produto
          </button>
        </div>

        <AccountPassword />

        {profile.role === 'admin' && (
          <UserManagement currentUserId={session.user.id} />
        )}

        <StoreSettings onSave={saveSettings} />
        <CatalogDisplaySettings />
        <BannerManager />

        <div className="manager-toolbar">
          <h2>Produtos cadastrados ({products.length})</h2>

          <div>
            <button className="secondary-btn" onClick={exportJson}>
              <Download size={16} />
              Exportar JSON
            </button>

            <label className="secondary-btn file-import">
              <Upload size={16} />
              Importar JSON
              <input
                type="file"
                accept="application/json"
                onChange={e =>
                  e.target.files?.[0] &&
                  importJson(e.target.files[0])
                }
              />
            </label>
          </div>
        </div>

        {notice && <p className="notice">{notice}</p>}
        {error && <p className="error">{error}</p>}

        {loading ? (
          <p className="empty-state">Carregando produtos...</p>
        ) : products.length ? (
          <div className="admin-list">
            {products.map(p => (
              <div className="admin-row" key={p.id}>
                <div className="admin-product-image">
                  {p.product_images?.[0]?.image_url ? (
                    <img src={p.product_images[0].image_url} alt="" />
                  ) : (
                    <Bike />
                  )}
                </div>

                <div className="admin-product-name">
                  <b>{p.name}</b>
                  <small>
                    {p.brand || 'Bajaj/Geral'} · {p.category} ·{' '}
                    {p.active ? 'Visível' : 'Oculto'}
                  </small>
                </div>

                <div className="admin-price">
                  {p.price == null
                    ? 'Consulte'
                    : money(
                        p.is_promo && p.promo_price
                          ? p.promo_price
                          : p.price
                      )}
                </div>

                <button
                  className="icon-btn"
                  title="Editar"
                  onClick={() => setEditing(p)}
                >
                  <Pencil size={17} />
                </button>

                <button
                  className="icon-btn danger"
                  title="Excluir"
                  onClick={() => remove(p)}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            Nenhum produto cadastrado. Clique em “Novo produto” para começar.
          </div>
        )}
      </main>

      {editing !== null && (
        <ProductEditor
          product={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
            setNotice('Produto salvo com sucesso.');
          }}
        />
      )}
    </>
  );
}

/* =========================================================
   PREFERÊNCIAS DE EXIBIÇÃO DO CATÁLOGO
   ========================================================= */
function CatalogDisplaySettings() {
  const [showFilters, setShowFilters] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    supabase.from('catalog_preferences').select('show_filters').eq('store_slug', STORE_SLUG).maybeSingle()
      .then(({ data }) => { if (data) setShowFilters(data.show_filters); });
  }, []);
  async function save(value) {
    setShowFilters(value); setBusy(true); setNotice('');
    const { error } = await supabase.from('catalog_preferences').upsert(
      { store_slug: STORE_SLUG, show_filters: value, updated_at: new Date().toISOString() },
      { onConflict: 'store_slug' }
    );
    setBusy(false); setNotice(error ? `Erro ao salvar: ${error.message}` : 'Exibição do catálogo atualizada.');
  }
  return <section className="settings-panel catalog-display-panel">
    <div><h2>Exibição do catálogo</h2><p>Controle se as categorias, busca e filtros aparecem para os visitantes.</p></div>
    <label className="display-toggle"><input type="checkbox" checked={showFilters} disabled={busy} onChange={e => save(e.target.checked)} /> Mostrar categorias e filtros no catálogo</label>
    {notice && <small className={notice.startsWith('Erro') ? 'error-text' : 'success-text'}>{notice}</small>}
  </section>;
}

/* =========================================================
   GERENCIAMENTO DE BANNERS PROMOCIONAIS
   ========================================================= */
function BannerManager() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from('promo_banners').select('*').eq('store_slug', STORE_SLUG).order('sort_order', { ascending: true });
    if (error) setError(error.message); else { setItems(data || []); setError(''); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);
  async function remove(item) {
    if (!window.confirm(`Excluir o banner "${item.title || 'sem título'}"?`)) return;
    setBusy(true);
    if (item.storage_path) await supabase.storage.from(BANNER_BUCKET).remove([item.storage_path]);
    const { error } = await supabase.from('promo_banners').delete().eq('id', item.id);
    setBusy(false);
    if (error) setError(error.message); else { setNotice('Banner excluído.'); load(); }
  }
  async function move(item, direction) {
    const index = items.findIndex(x => x.id === item.id), other = items[index + direction];
    if (!other) return;
    setBusy(true);
    const a = await supabase.from('promo_banners').update({ sort_order: other.sort_order }).eq('id', item.id);
    const b = await supabase.from('promo_banners').update({ sort_order: item.sort_order }).eq('id', other.id);
    setBusy(false);
    if (a.error || b.error) setError(a.error?.message || b.error?.message); else load();
  }
  return <section className="banner-manager">
    <div className="banner-manager-heading"><div><h2>Banners promocionais</h2><p>Envie artes para o carrossel que aparece no início do catálogo.</p></div>
      <button className="primary-btn" onClick={() => setEditing({ sort_order: items.length * 10 })}><Image size={17}/> Adicionar banner</button>
    </div>
    {notice && <p className="notice">{notice}</p>}{error && <p className="error">{error}</p>}
    {loading ? <p className="muted">Carregando banners...</p> : items.length ? <div className="banner-admin-list">
      {items.map((item, index) => <article className="banner-admin-row" key={item.id}>
        <img src={item.image_url} alt={item.title || 'Banner promocional'} />
        <div className="banner-admin-info"><b>{item.title || 'Banner sem título'}</b><small>{item.active ? 'Publicado' : 'Oculto'}{item.link_url ? ' · Com link' : ''}</small></div>
        <button className="icon-btn" title="Mover para cima" disabled={busy || index === 0} onClick={() => move(item, -1)}>↑</button>
        <button className="icon-btn" title="Mover para baixo" disabled={busy || index === items.length - 1} onClick={() => move(item, 1)}>↓</button>
        <button className="icon-btn" title={item.active ? 'Ocultar' : 'Publicar'} disabled={busy} onClick={async () => { const { error } = await supabase.from('promo_banners').update({ active: !item.active }).eq('id', item.id); if (error) setError(error.message); else load(); }}><Eye size={16}/></button>
        <button className="icon-btn" title="Editar" disabled={busy} onClick={() => setEditing(item)}><Pencil size={16}/></button>
        <button className="icon-btn danger" title="Excluir" disabled={busy} onClick={() => remove(item)}><Trash2 size={16}/></button>
      </article>)}
    </div> : <div className="empty-state">Nenhum banner cadastrado. Adicione a primeira arte promocional.</div>}
    {editing !== null && <BannerEditor banner={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setNotice('Banner salvo com sucesso.'); load(); }} />}
  </section>;
}

function BannerEditor({ banner, onClose, onSaved }) {
  const [title, setTitle] = useState(banner.title || '');
  const [subtitle, setSubtitle] = useState(banner.subtitle || '');
  const [linkUrl, setLinkUrl] = useState(banner.link_url || '');
  const [active, setActive] = useState(banner.active ?? true);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(banner.image_url || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    let imageUrl = banner.image_url || '', storagePath = banner.storage_path || null;
    if (file) {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const path = `${STORE_SLUG}/${crypto.randomUUID()}.${ext}`;
      const upload = await supabase.storage.from(BANNER_BUCKET).upload(path, file, { upsert: false, contentType: file.type || 'image/jpeg' });
      if (upload.error) { setError(upload.error.message); setBusy(false); return; }
      imageUrl = supabase.storage.from(BANNER_BUCKET).getPublicUrl(path).data.publicUrl;
      if (storagePath) await supabase.storage.from(BANNER_BUCKET).remove([storagePath]);
      storagePath = path;
    }
    if (!imageUrl) { setError('Selecione uma arte para o banner.'); setBusy(false); return; }
    const payload = { store_slug: STORE_SLUG, title, subtitle, link_url: linkUrl.trim() || null, image_url: imageUrl, storage_path: storagePath, active, sort_order: banner.sort_order ?? 999 };
    const result = banner.id ? await supabase.from('promo_banners').update(payload).eq('id', banner.id) : await supabase.from('promo_banners').insert(payload);
    setBusy(false);
    if (result.error) { setError(result.error.message); return; }
    onSaved();
  }
  return <div className="modal-backdrop" onClick={onClose}><form className="editor-modal banner-editor" onSubmit={submit} onClick={e => e.stopPropagation()}>
    <div className="editor-head"><div><h2>{banner.id ? 'Editar banner' : 'Novo banner promocional'}</h2><p>Prefira uma arte horizontal, com boa leitura no celular.</p></div><button type="button" className="icon-btn" onClick={onClose}><X/></button></div>
    <div className="editor-body">
      <label className="wide">Arte promocional *<div className="upload-area"><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { const f=e.target.files?.[0]; if(f){setFile(f);setPreview(URL.createObjectURL(f));} }} />{preview && <img className="banner-preview" src={preview} alt="Prévia do banner"/>}<small>JPG, PNG ou WEBP. Recomendado: imagem horizontal 16:5.</small></div></label>
      <label>Título<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex.: Semana de ofertas"/></label>
      <label>Texto complementar<input value={subtitle} onChange={e => setSubtitle(e.target.value)} placeholder="Ex.: Confira os acessórios em promoção"/></label>
      <label className="wide">Link ao clicar (opcional)<input value={linkUrl} onChange={e => setLinkUrl(e.target.value)} placeholder="https://..."/></label>
      <label className="check-label wide"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)}/> Publicar banner</label>
    </div>
    {error && <p className="error">{error}</p>}
    <div className="editor-actions"><button type="button" className="secondary-btn" onClick={onClose}>Cancelar</button><button className="primary-btn" disabled={busy}>{busy ? 'Salvando...' : 'Salvar banner'}</button></div>
  </form></div>;
}

/* =========================================================
   GERENCIAMENTO DE FUNCIONÁRIOS
   ========================================================= */

function UserManagement({ currentUserId }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function loadUsers() {
    setLoading(true);
    setError('');

    const { data, error } = await supabase.functions.invoke(
      'admin-user-management',
      { body: { action: 'list' } }
    );

    if (error) {
      setError(
        error.message || 'Não foi possível carregar os funcionários.'
      );
    } else {
      setUsers(data?.users || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!selected) {
      return setError('Selecione um funcionário.');
    }

    if (password.length < 8) {
      return setError('A nova senha precisa ter pelo menos 8 caracteres.');
    }

    if (password !== confirm) {
      return setError('As senhas não coincidem.');
    }

    if (
      !window.confirm(
        'Tem certeza que deseja definir uma nova senha para este funcionário?'
      )
    ) {
      return;
    }

    setBusy(true);

    const { data, error } = await supabase.functions.invoke(
      'admin-user-management',
      {
        body: {
          action: 'reset_password',
          userId: selected,
          password
        }
      }
    );

    if (error || data?.error) {
      setError(
        data?.error ||
        error.message ||
        'Não foi possível alterar a senha.'
      );
    } else {
      setMessage(
        'Senha redefinida com sucesso. Informe a nova senha ao funcionário por um canal seguro.'
      );
      setPassword('');
      setConfirm('');
    }

    setBusy(false);
  }

  return (
    <section
      className="settings-panel"
      style={{ display: 'block', marginTop: 20 }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap'
        }}
      >
        <div>
          <h2>
            <Users
              size={18}
              style={{ verticalAlign: 'middle', marginRight: 8 }}
            />
            Gerenciar funcionários
          </h2>

          <p>
            Consulte os usuários cadastrados e redefina a senha sem enviar e-mail.
          </p>
        </div>

        <button
          type="button"
          className="secondary-btn"
          onClick={loadUsers}
          disabled={loading}
        >
          Atualizar lista
        </button>
      </div>

      {loading ? (
        <p>Carregando funcionários...</p>
      ) : (
        <form
          onSubmit={submit}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))',
            gap: 12,
            alignItems: 'end',
            marginTop: 16
          }}
        >
          <label>
            Funcionário
            <select
              required
              value={selected}
              onChange={e => setSelected(e.target.value)}
            >
              <option value="">Selecione um funcionário</option>

              {users.map(u => (
                <option key={u.id} value={u.id}>
                  {u.full_name || u.email || u.id}
                  {u.role === 'admin'
                    ? ' · Administrador'
                    : ' · Funcionário'}
                  {u.id === currentUserId ? ' (você)' : ''}
                </option>
              ))}
            </select>
          </label>

          <label>
            Nova senha
            <input
              type="password"
              minLength="8"
              required
              autoComplete="new-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Mínimo de 8 caracteres"
            />
          </label>

          <label>
            Confirmar senha
            <input
              type="password"
              minLength="8"
              required
              autoComplete="new-password"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              placeholder="Repita a nova senha"
            />
          </label>

          <button
            className="primary-btn"
            disabled={busy || !users.length}
          >
            {busy ? 'Salvando...' : 'Redefinir senha'}
          </button>
        </form>
      )}

      {error && (
        <p className="error" style={{ marginTop: 12 }}>
          {error}
        </p>
      )}

      {message && (
        <p className="notice" style={{ marginTop: 12 }}>
          {message}
        </p>
      )}

      <p
        style={{
          fontSize: 12,
          color: '#64748b',
          marginTop: 12
        }}
      >
        Apenas administradores podem usar esta função. A senha não é enviada
        por e-mail; combine a entrega diretamente com o funcionário.
      </p>
    </section>
  );
}

/* =========================================================
   CONFIGURAÇÕES DA LOJA
   ========================================================= */

function StoreSettings({ onSave }) {
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    supabase
      .from('store_settings')
      .select('whatsapp_phone')
      .eq('store_slug', STORE_SLUG)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.whatsapp_phone) {
          setPhone(data.whatsapp_phone);
        }
      });
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    await onSave(phone);
    setMsg('Configuração salva.');
    setBusy(false);
  }

  return (
    <form className="settings-panel" onSubmit={submit}>
      <div>
        <h2>Contato da loja</h2>
        <p>Número usado nos botões de WhatsApp do catálogo.</p>
      </div>

      <label>
        WhatsApp (com DDD e país)
        <input
          value={phone}
          onChange={e => setPhone(e.target.value)}
          placeholder="5581999999999"
        />
      </label>

      <button className="secondary-btn" disabled={busy}>
        {busy ? 'Salvando...' : 'Salvar contato'}
      </button>

      {msg && <small className="success-text">{msg}</small>}
    </form>
  );
}

/* =========================================================
   SENHA DA PRÓPRIA CONTA
   ========================================================= */

function AccountPassword() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setMsg('');
    setError('');

    if (password.length < 8) {
      return setError('Use pelo menos 8 caracteres.');
    }

    if (password !== confirm) {
      return setError('As senhas não coincidem.');
    }

    setBusy(true);

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setError(error.message);
    } else {
      setMsg('Senha alterada com sucesso.');
      setPassword('');
      setConfirm('');
    }

    setBusy(false);
  }

  return (
    <form className="password-panel" onSubmit={submit}>
      <div>
        <h2>
          <KeyRound size={18} />
          Segurança da conta
        </h2>
        <p>Altere a senha do seu próprio usuário.</p>
      </div>

      <div className="password-fields">
        <input
          type="password"
          minLength="8"
          required
          placeholder="Nova senha"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />

        <input
          type="password"
          minLength="8"
          required
          placeholder="Confirmar nova senha"
          value={confirm}
          onChange={e => setConfirm(e.target.value)}
        />

        <button className="secondary-btn" disabled={busy}>
          {busy ? 'Alterando...' : 'Alterar senha'}
        </button>
      </div>

      {error && <p className="error">{error}</p>}
      {msg && <p className="notice">{msg}</p>}
    </form>
  );
}

/* =========================================================
   CADASTRO E EDIÇÃO DE PRODUTOS
   ========================================================= */

function ProductEditor({ product, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: product.name || '',
    code: product.code || '',
    category: product.category || 'Capacetes',
    brand: product.brand || 'Fly',
    price: product.price ?? '',
    size_color: product.size_color || '',
    is_promo: product.is_promo || false,
    promo_price: product.promo_price ?? '',
    discount_percent: product.discount_percent ?? '',
    notes: product.notes || '',
    description: product.description || '',
    specifications: product.specifications || '',
    active: product.active ?? true
  });

  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);

  const [existing, setExisting] = useState(
    [...(product.product_images || [])].sort(
      (a, b) => a.sort_order - b.sort_order
    )
  );

  const [removed, setRemoved] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function field(k, v) {
    setForm(f => ({ ...f, [k]: v }));
  }

  function chooseFiles(list) {
    const arr = Array.from(list || []);
    setFiles(arr);
    setPreviews(arr.map(f => URL.createObjectURL(f)));
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');

    const payload = {
      ...form,
      store_slug: STORE_SLUG,
      price: form.price === '' ? null : Number(form.price),
      promo_price:
        form.promo_price === '' ? null : Number(form.promo_price),
      discount_percent:
        form.discount_percent === ''
          ? null
          : Number(form.discount_percent),
      updated_at: new Date().toISOString()
    };

    const result = product.id
      ? await supabase
          .from('products')
          .update(payload)
          .eq('id', product.id)
          .select()
          .single()
      : await supabase
          .from('products')
          .insert(payload)
          .select()
          .single();

    if (result.error) {
      setError(result.error.message);
      setBusy(false);
      return;
    }

    const id = result.data.id;

    for (const img of removed) {
      if (img.storage_path) {
        await supabase.storage.from(BUCKET).remove([img.storage_path]);
      }

      await supabase
        .from('product_images')
        .delete()
        .eq('id', img.id);
    }

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      const ext =
        (file.name.split('.').pop() || 'jpg')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '') || 'jpg';

      const path = `${id}/${crypto.randomUUID()}.${ext}`;

      const up = await supabase.storage
        .from(BUCKET)
        .upload(path, file, {
          upsert: false,
          contentType: file.type || 'image/jpeg'
        });

      if (up.error) {
        setError(
          'Produto salvo, mas houve erro ao enviar a foto: ' +
          up.error.message
        );
        setBusy(false);
        return;
      }

      const { data } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(path);

      const ins = await supabase
        .from('product_images')
        .insert({
          product_id: id,
          image_url: data.publicUrl,
          storage_path: path,
          sort_order: existing.length + i
        });

      if (ins.error) {
        setError(ins.error.message);
        setBusy(false);
        return;
      }
    }

    setBusy(false);
    onSaved();
  }

  return (
    <div
      className="modal-backdrop editor-backdrop"
      onClick={onClose}
    >
      <form
        className="editor-modal"
        onClick={e => e.stopPropagation()}
        onSubmit={submit}
      >
        <div className="editor-head">
          <div>
            <h2>
              {product.id ? 'Editar produto' : 'Novo produto'}
            </h2>
            <p>
              Preencha as informações que aparecerão no catálogo.
            </p>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
          >
            <X />
          </button>
        </div>

        <div className="editor-body">
          <label className="wide">
            Nome do produto *
            <input
              required
              value={form.name}
              onChange={e => field('name', e.target.value)}
              placeholder="Ex.: Capacete Fly F21 Gloss"
            />
          </label>

          <label>
            Categoria *
            <select
              value={form.category}
              onChange={e => field('category', e.target.value)}
            >
              {[
                'Peças',
                'Capacetes',
                'Jaquetas',
                'Luvas',
                'Acessórios',
                'Outros'
              ].map(x => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>

          <label>
            Marca *
            <select
              value={form.brand}
              onChange={e => field('brand', e.target.value)}
            >
              {['Fly', 'Helt', 'Peels', 'Bajaj/Geral'].map(x => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>

          <label>
            Preço original (R$)
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={e => field('price', e.target.value)}
              placeholder="499.90"
            />
          </label>

          <label>
            Tamanho / Cor
            <input
              value={form.size_color}
              onChange={e => field('size_color', e.target.value)}
              placeholder="Ex.: 58 · Preto fosco"
            />
          </label>

          <label className="wide">
            Código do produto
            <input
              value={form.code}
              onChange={e => field('code', e.target.value)}
            />
          </label>

          <div className="promo-editor wide">
            <label className="check-label">
              <input
                type="checkbox"
                checked={form.is_promo}
                onChange={e => field('is_promo', e.target.checked)}
              />
              <Flame size={16} />
              Marcar como promoção
            </label>

            {form.is_promo && (
              <div className="form-grid promo-fields">
                <label>
                  Preço promocional (R$)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.promo_price}
                    onChange={e => field('promo_price', e.target.value)}
                  />
                </label>

                <label>
                  Desconto (%)
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={form.discount_percent}
                    onChange={e => field('discount_percent', e.target.value)}
                    placeholder="Automático"
                  />
                </label>
              </div>
            )}
          </div>

          <label className="wide">
            Observação / detalhes
            <textarea
              rows="3"
              value={form.notes}
              onChange={e => field('notes', e.target.value)}
              placeholder="Informações rápidas sobre o produto."
            />
          </label>

          <label className="wide">
            Descrição
            <textarea
              rows="3"
              value={form.description}
              onChange={e => field('description', e.target.value)}
            />
          </label>

          <label className="wide">
            Características / especificações
            <textarea
              rows="3"
              value={form.specifications}
              onChange={e => field('specifications', e.target.value)}
            />
          </label>

          <div className="wide upload-area">
            <label>
              Fotos do acessório (selecione várias)
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={e => chooseFiles(e.target.files)}
              />
            </label>

            <div className="image-preview-list">
              {existing.map(img => (
                <div key={img.id}>
                  <img src={img.image_url} alt="Foto cadastrada" />

                  <button
                    type="button"
                    onClick={() => {
                      setRemoved(r => [...r, img]);
                      setExisting(r =>
                        r.filter(x => x.id !== img.id)
                      );
                    }}
                  >
                    Remover
                  </button>
                </div>
              ))}

              {previews.map((src, i) => (
                <div key={src}>
                  <img src={src} alt={`Prévia ${i + 1}`} />
                  <small>Nova foto</small>
                </div>
              ))}
            </div>
          </div>

          <label className="check-label wide">
            <input
              type="checkbox"
              checked={form.active}
              onChange={e => field('active', e.target.checked)}
            />
            Produto visível no catálogo
          </label>

          {error && <p className="error wide">{error}</p>}
        </div>

        <div className="editor-actions">
          <button
            type="button"
            className="secondary-btn"
            onClick={onClose}
          >
            Cancelar
          </button>

          <button className="primary-btn" disabled={busy}>
            {busy ? 'Salvando...' : 'Salvar no catálogo'}
          </button>
        </div>
      </form>
    </div>
  );
}
