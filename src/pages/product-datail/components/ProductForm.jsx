import { PRODUCT_TYPES } from "./productFormUtils";

const INPUT_CLASS =
  "w-full rounded-brand-sm border border-line bg-surface px-4 py-3 font-body text-[15px] text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30 read-only:cursor-default read-only:bg-primary-light/40 disabled:cursor-default disabled:bg-primary-light/40 disabled:opacity-100";

function Field({ id, label, error, className = "", children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-ink">
        {label}
      </label>
      {children}
      {error && (
        <p role="alert" className="m-0 mt-1 text-[12px] font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

// formulário do produto; readOnly = só mostrando, sem editar
// os botões (Salvar, Cancelar...) chegam como children
function ProductForm({ values, errors = {}, readOnly = false, onChange, onSubmit, children }) {
  function bind(field) {
    return {
      id: `product-${field}`,
      value: values[field],
      readOnly,
      onChange: (event) => onChange(field, event.target.value),
    };
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field id="product-name" label="Nome" error={errors.name} className="sm:col-span-2">
        <input type="text" className={INPUT_CLASS} {...bind("name")} />
      </Field>

      <Field id="product-price" label="Preço (R$)" error={errors.price}>
        <input type="number" min="0" step="0.01" className={INPUT_CLASS} {...bind("price")} />
      </Field>

      <Field id="product-categoria" label="Categoria" error={errors.categoria}>
        <select
          className={INPUT_CLASS}
          id="product-categoria"
          value={values.categoria}
          disabled={readOnly}
          onChange={(event) => onChange("categoria", event.target.value)}
        >
          <option value="">Selecione...</option>
          {PRODUCT_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>
      </Field>

      <Field id="product-description" label="Descrição" error={errors.description} className="sm:col-span-2">
        <textarea rows={3} className={INPUT_CLASS} {...bind("description")} />
      </Field>

      <Field id="product-quantidade" label="Estoque" error={errors.quantidade}>
        <input type="number" min="0" step="1" className={INPUT_CLASS} {...bind("quantidade")} />
      </Field>

      <Field id="product-quantidadeMinima" label="Estoque mínimo" error={errors.quantidadeMinima}>
        <input type="number" min="0" step="1" className={INPUT_CLASS} {...bind("quantidadeMinima")} />
      </Field>

      <Field id="product-dataFabricacao" label="Fabricação" error={errors.dataFabricacao}>
        <input type="date" className={INPUT_CLASS} {...bind("dataFabricacao")} />
      </Field>

      <Field id="product-validade" label="Validade" error={errors.validade}>
        <input type="date" className={INPUT_CLASS} {...bind("validade")} />
      </Field>

      <Field id="product-fispq" label="Link da FISPQ" error={errors.fispq} className="sm:col-span-2">
        <input type="url" className={INPUT_CLASS} {...bind("fispq")} />
      </Field>

      <label className="flex items-center gap-2 text-[14px] font-semibold text-ink sm:col-span-2">
        <input
          type="checkbox"
          checked={values.ativo}
          disabled={readOnly}
          onChange={(event) => onChange("ativo", event.target.checked)}
        />
        Produto ativo (aparece no catálogo)
      </label>

      {children && (
        <div className="mt-2 flex flex-wrap justify-end gap-3 sm:col-span-2">{children}</div>
      )}
    </form>
  );
}

export default ProductForm;
