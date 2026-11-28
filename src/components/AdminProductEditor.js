import { useState } from "react";

import { CATEGORIAS, isCategoriaAtual, mapApiProduct, typeLabel } from "../data/productMapper";
import { productService } from "../services/productService";

const inputClass =
  "w-full rounded-brand-sm border border-line bg-page px-3 py-2 font-body text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25";

const labelClass = "flex flex-col gap-1.5 text-xs font-semibold text-muted";

function parsePrice(value) {
  return Number(String(value).replace(",", "."));
}

function buildDraft(product) {
  return {
    name: product.name || "",
    categoria: product.categoria || CATEGORIAS[0].value,
    price: String(product.sizes?.[0]?.price ?? "").replace(".", ","),
    stock: String(product.stock ?? 0),
    stockMin: String(product.stockMin ?? 0),
    description: product.description || "",
    dataFabricacao: product.dataFabricacao || "",
    validade: product.validade || "",
    fispq: product.fispq || "",
    ativo: product.ativo !== false,
  };
}

// corpo no formato do ProductDTO (mantém imagem e avaliações do produto)
function toPayload(draft, product) {
  return {
    name: draft.name.trim(),
    price: parsePrice(draft.price),
    description: draft.description.trim() || null,
    ativo: draft.ativo,
    dataFabricacao: draft.dataFabricacao || null,
    validade: draft.validade || null,
    fispq: draft.fispq.trim() || null,
    imagem: product.imagem || null,
    categoria: draft.categoria,
    estoque: {
      quantidade: Number(draft.stock) || 0,
      quantidadeMinima: Number(draft.stockMin) || 0,
    },
    valorAvaliacaoTotal: Number(product.valorAvaliacaoTotal) || 0,
    avaliacaoTotais: Number(product.avaliacaoTotais) || 0,
  };
}

function describeError(error) {
  const res = error && error.response;
  if (!res) return "Sem conexão com o servidor. Tente novamente.";
  if (res.status === 401 || res.status === 403) {
    return "Sua sessão não tem permissão para alterar produtos.";
  }
  const data = res.data;
  return (data && (data.detail || data.message)) || "Não foi possível salvar. Tente novamente.";
}

// Editor de um produto do banco: salva com PUT /api/products/{id}
// e envia a foto nova (se houver) com POST /api/products/{id}/image (S3)
function AdminProductEditor({ product, onSaved }) {
  const [draft, setDraft] = useState(() => buildDraft(product));
  const [imageFile, setImageFile] = useState(null);
  const [errors, setErrors] = useState([]);
  const [status, setStatus] = useState({ type: "idle", message: "" });

  const saving = status.type === "saving";

  function setField(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setStatus({ type: "idle", message: "" });
  }

  function validate() {
    const found = [];
    if (!draft.name.trim()) found.push("Informe o nome do produto.");
    const price = parsePrice(draft.price);
    if (draft.price === "" || Number.isNaN(price) || price <= 0) {
      found.push("Informe um preço válido maior que zero.");
    }
    const stock = Number(draft.stock);
    if (draft.stock === "" || !Number.isInteger(stock) || stock < 0) {
      found.push("O estoque deve ser um número inteiro (0 ou mais).");
    }
    const stockMin = Number(draft.stockMin);
    if (draft.stockMin === "" || !Number.isInteger(stockMin) || stockMin < 0) {
      found.push("O estoque mínimo deve ser um número inteiro (0 ou mais).");
    }
    if (draft.dataFabricacao && draft.validade && draft.validade < draft.dataFabricacao) {
      found.push("A validade não pode ser antes da fabricação.");
    }
    return found;
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const found = validate();
    setErrors(found);
    if (found.length > 0) return;

    setStatus({ type: "saving", message: "Salvando..." });
    try {
      let saved = await productService.update(product.id, toPayload(draft, product));
      let image = product.image;

      if (imageFile) {
        try {
          const result = await productService.uploadImageAndGetUrl(product.id, imageFile);
          saved = result.product;
          image = result.url;
        } catch {
          onSaved({ ...mapApiProduct(saved), image });
          setStatus({
            type: "error",
            message: "Os dados foram salvos, mas a foto não foi enviada. Tente novamente.",
          });
          return;
        }
      }

      setImageFile(null);
      onSaved({ ...mapApiProduct(saved), image });
      setStatus({ type: "success", message: "Alterações salvas." });
    } catch (err) {
      setStatus({ type: "error", message: describeError(err) });
    }
  }

  function handleReset() {
    setDraft(buildDraft(product));
    setImageFile(null);
    setErrors([]);
    setStatus({ type: "idle", message: "" });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 border-t border-line bg-page/60 px-4 pb-5 pt-4"
    >
      <div
        className={`flex items-center justify-between rounded-brand-sm border px-4 py-3 ${
          product.stock > 0
            ? "border-line bg-surface"
            : "border-danger/40 bg-danger/10"
        }`}
      >
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">
          Estoque atual
        </span>
        <strong
          className={`font-display text-xl ${
            product.stock > 0 ? "text-primary-dark" : "text-danger"
          }`}
        >
          {product.stock}{" "}
          {Math.abs(product.stock) === 1 ? "unidade" : "unidades"}
          {product.stock <= 0 && (
            <span className="ml-2 text-xs font-bold uppercase tracking-wide">
              · esgotado
            </span>
          )}
        </strong>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Nome
          <input
            className={inputClass}
            value={draft.name}
            onChange={(e) => setField("name", e.target.value)}
          />
        </label>

        <label className={labelClass}>
          Categoria
          <select
            className={inputClass}
            value={draft.categoria}
            onChange={(e) => setField("categoria", e.target.value)}
          >
            {!isCategoriaAtual(product.categoria) && product.categoria && (
              <option value={product.categoria}>
                {typeLabel(product.categoria)} (antiga — escolha uma nova)
              </option>
            )}
            {CATEGORIAS.map((categoria) => (
              <option key={categoria.value} value={categoria.value}>
                {categoria.label}
              </option>
            ))}
          </select>
        </label>

        <label className={labelClass}>
          Preço (R$)
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">
              R$
            </span>
            <input
              inputMode="decimal"
              className={`${inputClass} pl-9`}
              placeholder="0,00"
              value={draft.price}
              onChange={(e) => setField("price", e.target.value)}
            />
          </div>
        </label>

        <label className={labelClass}>
          {product.imagem ? "Trocar imagem" : "Enviar imagem"}
          <input
            type="file"
            accept="image/*"
            className={`${inputClass} py-1.5`}
            onChange={(e) => {
              setImageFile(e.target.files?.[0] || null);
              setStatus({ type: "idle", message: "" });
            }}
          />
        </label>
      </div>

      {/* Estoque: salvo no banco junto com o produto */}
      <div className="rounded-brand-sm border border-line bg-surface p-3">
        <div className="flex flex-wrap gap-3">
          <label className={labelClass}>
            Estoque (unidades)
            <input
              type="number"
              min="0"
              step="1"
              className={`${inputClass} sm:max-w-[160px]`}
              value={draft.stock}
              onChange={(e) => setField("stock", e.target.value)}
            />
          </label>
          <label className={labelClass}>
            Estoque mínimo
            <input
              type="number"
              min="0"
              step="1"
              className={`${inputClass} sm:max-w-[160px]`}
              value={draft.stockMin}
              onChange={(e) => setField("stockMin", e.target.value)}
            />
          </label>
        </div>
        <p className="m-0 mt-2 text-xs text-muted">
          Salvo no banco de dados. Estoque 0 marca o produto como esgotado. As
          vendas não deixam o estoque ficar abaixo do mínimo.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Data de fabricação
          <input
            type="date"
            className={inputClass}
            value={draft.dataFabricacao}
            onChange={(e) => setField("dataFabricacao", e.target.value)}
          />
        </label>
        <label className={labelClass}>
          Validade
          <input
            type="date"
            className={inputClass}
            value={draft.validade}
            onChange={(e) => setField("validade", e.target.value)}
          />
        </label>
      </div>

      <label className={labelClass}>
        Link da FISPQ
        <input
          type="url"
          className={inputClass}
          placeholder="https://..."
          value={draft.fispq}
          onChange={(e) => setField("fispq", e.target.value)}
        />
      </label>

      <label className={labelClass}>
        Descrição
        <textarea
          rows={3}
          className={`${inputClass} resize-y`}
          value={draft.description}
          onChange={(e) => setField("description", e.target.value)}
        />
      </label>

      <label className="flex items-center gap-2 text-sm font-semibold text-ink">
        <input
          type="checkbox"
          checked={draft.ativo}
          onChange={(e) => setField("ativo", e.target.checked)}
        />
        Produto ativo (aparece na loja)
      </label>

      <p className="m-0 text-xs text-muted">
        Avaliação: ★ {Number(product.rating || 0).toFixed(1)} ({product.ratingCount || 0}{" "}
        avaliações) — gerada pelos clientes, não editável.
      </p>

      {errors.length > 0 && (
        <ul
          role="alert"
          className="m-0 list-disc pl-5 text-[13px] font-semibold text-danger"
        >
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      {status.message && (
        <p
          role="status"
          className={`m-0 text-[13px] font-semibold ${
            status.type === "error" ? "text-danger" : status.type === "saving" ? "text-muted" : "text-success"
          }`}
        >
          {status.message}
        </p>
      )}

      <div className="flex gap-2.5">
        <button
          type="submit"
          disabled={saving}
          className="rounded-full border-none bg-primary px-5 py-[10px] font-body text-sm font-semibold text-white transition hover:-translate-y-px hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? "Salvando..." : "Salvar alterações"}
        </button>
        <button
          type="button"
          onClick={handleReset}
          disabled={saving}
          className="rounded-full border border-line bg-transparent px-5 py-[10px] font-body text-sm font-semibold text-primary-dark transition hover:bg-primary-light disabled:opacity-60"
        >
          Desfazer
        </button>
      </div>
    </form>
  );
}

export default AdminProductEditor;
