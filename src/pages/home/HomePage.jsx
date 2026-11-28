import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Search, X } from "lucide-react";

import Header from "../../components/Header";
import ProductCard from "../../components/ProductCard";
import ProductModal from "../../components/ProductModal";
import CartSidebar from "../../components/CartSidebar";
import OrderConfirmationPopup from "../../components/OrderConfirmationPopup";
import WhatsAppButton from "../../components/WhatsAppButton";
import ThemeToggle from "../../components/ThemeToggle";
import LoginModal from "../../components/LoginModal";
import AdminPanel from "../../components/AdminPanel";
import ClientPanel from "../../components/ClientPanel";

import SplashScreen from "../../components/SplashScreen";
import WelcomeScreen from "../../components/WelcomeScreen";

import { mapApiProduct, extractList, ratingFrom, CATEGORIAS } from "../../data/productMapper";
import { productService } from "../../services/productService";
import { authService } from "../../services/auth-service";
import { orderErrorMessage, orderService } from "../../services/order-service";

// categorias = o enum Categoria do backend
const BASE_CATEGORIES = CATEGORIAS.map((c) => c.label);

// guarda dados da sessão (etapa da tela inicial e carrinho) para não perder
// ao ir para /login e voltar
function readSession(key, fallback) {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeSession(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // sem sessionStorage: segue sem guardar
  }
}

export function HomePage() {
  const location = useLocation();
  const [stage, setStage] = useState(() => readSession("fieclab-stage", "splash"));
  const [cart, setCart] = useState(() => readSession("fieclab-cart", []));
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [order, setOrder] = useState(null);
  const [isConfirmationPopupOpen, setIsConfirmationPopupOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("Todos");
  const [isFinalizingOrder, setIsFinalizingOrder] = useState(false);
  // usuário logado (token do backend); isAdmin = ROLE_ADMIN ou ROLE_SUPER_ADMIN
  const [session, setSession] = useState(() => authService.getSession());
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  // barra lateral: painel do administrador (admin) ou Painel do Cliente (cliente)
  const [panel, setPanel] = useState({ open: false, view: "menu" });

  // /login (ou um "entre na sua conta") abre o modal de login aqui na Home
  useEffect(() => {
    if (location.state && location.state.openLogin) setIsLoginModalOpen(true);
  }, [location.state]);

  // abre a barra lateral direto na lista de pedidos do usuário
  function openMyOrders() {
    if (!session) return;
    setIsConfirmationPopupOpen(false);
    setIsCartOpen(false);
    setPanel({ open: true, view: session.isAdmin ? "myOrders" : "orders" });
  }

  // ao sair da conta (ou se não for admin), fecha o painel
  useEffect(() => {
    if (!session) setPanel({ open: false, view: "menu" });
  }, [session]);
  // produtos vindos do backend (banco de dados)
  const [productList, setProductList] = useState([]);
  // "loading" | "ready" | "error"
  const [productsStatus, setProductsStatus] = useState("loading");
  const [productsError, setProductsError] = useState("");

  // lembra a etapa e o carrinho ao navegar para outras páginas
  useEffect(() => {
    writeSession("fieclab-stage", stage);
  }, [stage]);

  useEffect(() => {
    writeSession("fieclab-cart", cart);
  }, [cart]);

  // busca os produtos no backend
  function loadProducts() {
    setProductsStatus("loading");
    setProductsError("");

    // size alto para trazer o catálogo todo (o backend devolve paginado)
    return productService
      .findAll({ page: 0, size: 100 })
      .then((data) => {
        const products = extractList(data)
          .map(mapApiProduct)
          .filter((product) => product.ativo); // produtos desativados não aparecem

        // mostra o catálogo logo e busca as URLs das imagens (S3) em seguida
        setProductList(products);
        productService.withImageUrls(products).then((withImages) => {
          const urlById = new Map(withImages.map((p) => [p.id, p.image]));
          setProductList((current) =>
            current.map((p) =>
              urlById.get(p.id) ? { ...p, image: urlById.get(p.id) } : p
            )
          );
        });
        setProductsStatus("ready");
      })
      .catch((err) => {
        console.error("Não foi possível carregar os produtos:", err);
        const status = err.response && err.response.status;

        if (status === 401 || status === 403) {
          // sem login, ou token vencido: limpa o token e pede para entrar
          try {
            localStorage.removeItem("token");
          } catch {
            // sem localStorage: segue sem limpar
          }
          setProductsStatus("login");
          return;
        }

        setProductsError("Não foi possível conectar ao servidor.");
        setProductsStatus("error");
      });
  }

  useEffect(() => {
    loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // abas: só as categorias da loja (Higiene, Limpeza, Cama, Mesa e Banho);
  // produtos com categoria antiga aparecem apenas em "Todos"
  const categories = BASE_CATEGORIES;

  const term = searchTerm.trim().toLowerCase();
  const filteredProducts = productList.filter(
    (product) =>
      (selectedCategory === "Todos" || product.category === selectedCategory) &&
      (!term || `${product.name} ${product.category}`.toLowerCase().includes(term))
  );

  // grava a avaliação no banco (POST /api/products/{id}/avaliacoes) e
  // atualiza a média na tela com os totais devolvidos pelo backend
  async function handleRate(productId, value) {
    const updated = await productService.rate(productId, value);
    const rating = ratingFrom(updated);

    setProductList((current) =>
      current.map((product) => (product.id === productId ? { ...product, ...rating } : product))
    );
    setSelectedProduct((current) =>
      current && current.id === productId ? { ...current, ...rating } : current
    );
  }

  // adiciona um item (produto + tamanho + aroma já escolhidos no card);
  // se o mesmo item (mesmo produto/tamanho/aroma) já existir, só soma a quantidade
  function addToCart(item) {
    setCart((prevCart) => {
      const existing = prevCart.find(
        (cartItem) => cartItem.cartItemId === item.cartItemId
      );

      if (existing) {
        return prevCart.map((cartItem) =>
          cartItem.cartItemId === item.cartItemId
            ? { ...cartItem, quantity: cartItem.quantity + item.quantity }
            : cartItem
        );
      }

      return [...prevCart, item];
    });

    setOrder(null);
    setIsConfirmationPopupOpen(false);
    setIsCartOpen(true);
  }

  function increaseQuantity(cartItemId) {
    setCart((prevCart) =>
      prevCart.map((cartItem) =>
        cartItem.cartItemId === cartItemId
          ? { ...cartItem, quantity: cartItem.quantity + 1 }
          : cartItem
      )
    );
  }

  function decreaseQuantity(cartItemId) {
    setCart((prevCart) =>
      prevCart
        .map((cartItem) =>
          cartItem.cartItemId === cartItemId
            ? { ...cartItem, quantity: cartItem.quantity - 1 }
            : cartItem
        )
        .filter((cartItem) => cartItem.quantity > 0)
    );
  }

  function removeFromCart(cartItemId) {
    setCart((prevCart) =>
      prevCart.filter((cartItem) => cartItem.cartItemId !== cartItemId)
    );
  }

  function toggleCart() {
    setIsCartOpen(!isCartOpen);
  }

  async function finalizeOrder() {
    if (cart.length === 0 || isFinalizingOrder) return;

    // o pedido é gravado no banco em nome do usuário: precisa estar logado
    if (!authService.getSession()) {
      window.alert("Entre na sua conta para finalizar o pedido. Seu carrinho fica guardado.");
      setIsLoginModalOpen(true);
      return;
    }

    // confere o estoque mostrado na tela antes de enviar (o backend confere de novo)
    const quantitiesByProduct = cart.reduce((result, item) => {
      result[item.productId] = (result[item.productId] || 0) + item.quantity;
      return result;
    }, {});
    for (const [productId, quantity] of Object.entries(quantitiesByProduct)) {
      const product = productList.find((item) => String(item.id) === String(productId));
      if (!product) {
        window.alert("Um dos produtos do carrinho não está mais disponível.");
        return;
      }
      if (product.stockKnown && Number(product.stock) < quantity) {
        window.alert(`Estoque insuficiente para o produto "${product.name}".`);
        return;
      }
    }

    setIsFinalizingOrder(true);

    try {
      // POST /api/pedidos: grava no MongoDB, dá baixa no estoque e gera a senha
      const newOrder = await orderService.create(cart);

      setOrder(newOrder);
      setCart([]);
      setIsConfirmationPopupOpen(true);
      loadProducts(); // estoque atualizado vem do banco
    } catch (error) {
      console.error("Não foi possível concluir o pedido:", error);
      if (error.response && error.response.status === 401) {
        authService.logout();
        window.alert(orderErrorMessage(error));
        setIsLoginModalOpen(true);
        return;
      }
      window.alert(orderErrorMessage(error));
    } finally {
      setIsFinalizingOrder(false);
    }
  }

  function startNewOrder() {
    setOrder(null);
    setIsCartOpen(false);
    setIsConfirmationPopupOpen(false);
  }

  if (stage === "splash") {
    return <SplashScreen onFinish={() => setStage("welcome")} />;
  }

  if (stage === "welcome") {
    return <WelcomeScreen onContinue={() => setStage("catalog")} />;
  }

  return (
    <div>
      <Header
        cartCount={cart.length}
        toggleCart={toggleCart}
        session={session}
        onAdminClick={() => setIsLoginModalOpen(true)}
        onPanelClick={() => setPanel({ open: true, view: "menu" })}
      />

      <div className="mx-auto max-w-[1240px] px-5 pb-20 pt-10 sm:px-14">
        <h1 className="m-0 mb-1.5 font-display text-2xl font-bold text-primary-dark sm:text-[32px]">
          Nossos produtos
        </h1>
        <p className="m-0 mb-8 text-[15px] text-muted">
          Escolha o tamanho e o aroma antes de adicionar ao carrinho.
        </p>

        <div className="relative mb-7 max-w-md">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            strokeWidth={2}
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar produto..."
            className="w-full rounded-full border border-line bg-white py-2.5 pl-10 pr-10 font-body text-[14px] text-primary-dark outline-none transition focus:border-primary"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              aria-label="Limpar busca"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted transition hover:text-primary-dark"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          )}
        </div>

        <div
          className="mb-7 flex flex-wrap gap-2.5"
          role="tablist"
          aria-label="Categorias de produtos"
        >
          <button
            type="button"
            className={`rounded-full border border-transparent px-[18px] py-2.5 font-body text-[13px] font-semibold transition ${
              selectedCategory === "Todos"
                ? "bg-primary text-white"
                : "bg-primary-light text-primary-dark hover:bg-line"
            }`}
            onClick={() => setSelectedCategory("Todos")}
          >
            Todos
          </button>
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className={`rounded-full border border-transparent px-[18px] py-2.5 font-body text-[13px] font-semibold transition ${
                selectedCategory === category
                  ? "bg-primary text-white"
                  : "bg-primary-light text-primary-dark hover:bg-line"
              }`}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>

        {productsStatus === "loading" ? (
          <p className="py-10 text-center text-sm text-muted">
            Carregando produtos...
          </p>
        ) : productsStatus === "login" ? (
          <div className="py-10 text-center text-sm text-muted">
            <p className="m-0 mb-3">Entre na sua conta para ver os produtos.</p>
            <button
              type="button"
              className="cursor-pointer rounded-full border-0 bg-primary px-5 py-2.5 font-body text-[13px] font-semibold text-white transition hover:bg-primary-dark"
              onClick={() => setIsLoginModalOpen(true)}
            >
              Entrar
            </button>
          </div>
        ) : productsStatus === "error" ? (
          <div className="py-10 text-center text-sm text-muted">
            <p className="m-0 mb-3">{productsError}</p>
            <button
              type="button"
              className="cursor-pointer rounded-full border-0 bg-primary px-5 py-2.5 font-body text-[13px] font-semibold text-white transition hover:bg-primary-dark"
              onClick={loadProducts}
            >
              Tentar novamente
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">
            {term
              ? "Nenhum produto encontrado para essa busca."
              : selectedCategory === "Todos"
              ? "Nenhum produto cadastrado ainda."
              : "Nenhum produto nesta categoria no momento."}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 cols-2:grid-cols-2 cols-3:grid-cols-3 cols-4:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpen={setSelectedProduct}
              />
            ))}
          </div>
        )}
      </div>

      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          addToCart={addToCart}
          isLoggedIn={!!session}
          onRate={handleRate}
        />
      )}

      {order && isConfirmationPopupOpen && (
        <OrderConfirmationPopup
          order={order}
          onClose={() => setIsConfirmationPopupOpen(false)}
          onViewOrders={openMyOrders}
        />
      )}

      <CartSidebar
        cart={cart}
        isOpen={isCartOpen}
        toggleCart={toggleCart}
        increaseQuantity={increaseQuantity}
        decreaseQuantity={decreaseQuantity}
        removeFromCart={removeFromCart}
        finalizeOrder={finalizeOrder}
        order={order}
        startNewOrder={startNewOrder}
      />

      {isLoginModalOpen && (
        <LoginModal
          session={session}
          onClose={() => setIsLoginModalOpen(false)}
          onLogout={() => setSession(null)}
          onViewOrders={openMyOrders}
        />
      )}

      {session && session.isAdmin && (
        <AdminPanel
          isOpen={panel.open}
          initialView={panel.view}
          onClose={() => setPanel((current) => ({ ...current, open: false }))}
          onCatalogChange={loadProducts}
        />
      )}

      {session && !session.isAdmin && (
        <ClientPanel
          isOpen={panel.open}
          initialView={panel.view}
          onClose={() => setPanel((current) => ({ ...current, open: false }))}
          onStockChanged={loadProducts}
          onSessionExpired={() => {
            authService.logout();
            setSession(null);
            setIsLoginModalOpen(true);
          }}
        />
      )}

      <WhatsAppButton />
      <ThemeToggle />
    </div>
  );
}