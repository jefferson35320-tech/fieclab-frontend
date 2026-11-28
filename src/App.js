import { Navigate, Route, BrowserRouter as Router, Routes } from "react-router-dom";
import { HomePage } from "./pages/home/HomePage";
import { CreateProductPage } from "./pages/create-product/CreateProductPage";
import ProductDetailPage from "./pages/product-datail/ProductDetailPage";
import { OAuthRedirectPage } from "./OAuthRedirectPage";

function App() {
  return (
    <div>
      <Router basename={process.env.PUBLIC_URL}>
        <Routes>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<HomePage />} />
          <Route path="/create-product" element={<CreateProductPage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          {/* o login é um modal na Home: /login só abre esse modal */}
          <Route path="/login" element={<Navigate to="/home" replace state={{ openLogin: true }} />} />
          <Route path="/oauth2/redirect" element={<OAuthRedirectPage />} />
          {/* /admin foi removida: endereços desconhecidos voltam para a loja */}
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </Router>
    </div>
  );
}

export default App;
