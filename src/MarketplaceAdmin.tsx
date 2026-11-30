import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  ImagePlus,
  LoaderCircle,
  MessageCircle,
  Megaphone,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  TicketPercent,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { supabase } from "./lib/supabase";
import { appPath } from "./lib/routes";
import "./marketplace.css";

type AdminKit = {
  id: string;
  name: string;
  description: string;
  contents: string;
  image_url: string | null;
  price: number;
  product_type: "kit" | "loose";
  sale_unit: string;
  is_active: boolean;
  is_featured: boolean;
  display_order: number;
  created_at: string;
};

type OrderItem = {
  id: string;
  order_id: string;
  kit_id: string | null;
  kit_name: string;
  quantity: number;
  unit_label: string;
  unit_price: number;
  line_total: number;
};

type OrderEditorDraft = {
  customer_id: string;
  customer_name: string;
  phone: string;
  delivery_address: string;
  address_number: string;
  neighborhood: string;
  complement: string;
  postal_code: string;
  city: string;
  payment_method: string;
  status: MarketplaceOrder["status"];
  created_at: string;
  items: { kit_id: string | null; kit_name: string; quantity: string; unit_label: string; unit_price: string }[];
};

type MarketplaceOrder = {
  id: string;
  customer_id: string | null;
  customer_name: string;
  phone: string;
  delivery_address: string;
  address_number: string;
  neighborhood: string;
  complement: string;
  postal_code: string;
  city: string;
  payment_method: string;
  status: "pending" | "confirmed" | "preparing" | "delivered" | "cancelled";
  total: number;
  subtotal: number;
  discount_amount: number;
  coupon_code: string;
  created_at: string;
  items: OrderItem[];
};

type PurchaseCost = {
  id: string;
  item_name: string;
  quantity: number;
  unit: string;
  total_cost: number;
  unit_cost: number;
  purchased_on: string;
  notes: string;
};

type MarketplaceSummary = {
  active_kits: number;
  total_orders: number;
  pending_orders: number;
  order_value: number;
  total_purchase_cost: number;
  today_orders: number;
};

type MarketplaceDashboardTotals = {
  confirmed_sales: number;
  purchase_expenses: number;
  confirmed_orders: number;
  pending_orders: number;
  customer_count: number;
  unlinked_orders: number;
};

type MarketplaceDashboardMonth = {
  month: string;
  sales: number;
  expenses: number;
};

type MarketplaceDashboardProduct = {
  name: string;
  units_sold: number;
  revenue: number;
  orders_count: number;
};

type MarketplaceCustomerActivity = {
  user_id: string;
  full_name: string;
  email: string;
  created_at: string;
  last_purchase_at: string | null;
  days_since_purchase: number | null;
  orders_count: number;
  purchase_total: number;
};

type MarketplaceDashboard = {
  totals: MarketplaceDashboardTotals;
  months: MarketplaceDashboardMonth[];
  top_products: MarketplaceDashboardProduct[];
  customer_activity: MarketplaceCustomerActivity[];
};

type CustomerSummary = {
  user_id: string;
  email: string;
  full_name: string;
  phone: string;
  created_at: string;
  order_count: number;
  purchase_total: number;
  last_order_at: string | null;
};

type AdminDirectoryUser = {
  user_id: string;
  email: string;
  full_name: string;
  phone: string;
  created_at: string;
  is_admin: boolean;
};

type MarketplaceCoupon = {
  id: string;
  code: string;
  description: string;
  customer_id: string | null;
  discount_type: "percent" | "fixed";
  discount_value: number;
  max_discount: number | null;
  minimum_order: number;
  starts_at: string;
  expires_at: string | null;
  max_redemptions: number | null;
  per_customer_limit: number;
  redemption_count: number;
  is_active: boolean;
  created_at: string;
};

type CouponForm = Omit<MarketplaceCoupon, "id" | "redemption_count" | "created_at">;

type Supplier = {
  id: string;
  name: string;
  contact_name: string;
  phone: string;
  email: string;
  categories: string;
  notes: string;
  is_active: boolean;
  created_at: string;
};

type SupplierForm = Omit<Supplier, "id" | "created_at">;

type KitForm = {
  name: string;
  description: string;
  contents: string;
  price: string;
  product_type: "kit" | "loose";
  sale_unit: string;
  is_active: boolean;
  is_featured: boolean;
  display_order: string;
};

type CostForm = {
  itemName: string;
  quantity: string;
  unit: string;
  totalCost: string;
  purchasedOn: string;
  notes: string;
};

type CostComparison = {
  id: string;
  item_name: string;
  quantity: number;
  unit: string;
  total_cost: number;
  unit_cost: number;
  purchased_on: string;
  previous_unit_cost: number | null;
  difference: number | null;
  difference_percent: number | null;
};

type StoreAnnouncement = {
  id: string;
  message: string;
  price: number | null;
  unit: string;
  is_active: boolean;
  created_at: string;
};

type AnnouncementForm = {
  message: string;
  price: string;
  unit: string;
};

type AdminSection = "overview" | "kits" | "orders" | "customers" | "suppliers" | "users" | "announcements" | "costs" | "wheel" | "coupons";
export type MarketplaceAdminSection = AdminSection;
type MarketplaceAdminProps = {
  compact?: boolean;
  onOpenStore?: () => void;
  initialSection?: AdminSection;
};

const paymentLabels: Record<string, string> = {
  pix: "Pix",
  cash_on_delivery: "Dinheiro na entrega",
  card_on_delivery: "Cartão na entrega",
};

const sectionHeading: Record<AdminSection, { title: string; description: string }> = {
  overview: { title: "Marketplace Kit Feira", description: "Resumo da loja e da operação." },
  kits: { title: "Produtos e kits", description: "Cadastre, edite, publique ou oculte o que aparece na loja." },
  orders: { title: "Pedidos", description: "Consulte e atualize clientes, itens, entrega, pagamento e status." },
  customers: { title: "Clientes", description: "Consulte e edite os cadastros de clientes e o histórico de compras." },
  suppliers: { title: "Fornecedores", description: "Cadastre e organize seus parceiros de compra." },
  users: { title: "Usuários e acessos", description: "Consulte as contas e gerencie quais podem administrar o painel." },
  announcements: { title: "Recados da feira", description: "Crie e publique chamadas de preço na loja." },
  costs: { title: "Custos de compra", description: "Registre compras e compare o preço dos insumos." },
  wheel: { title: "Roleta da sorte", description: "Cadastre prêmios e as chances relativas de cada um." },
  coupons: { title: "Cupons e benefícios", description: "Crie descontos e envie benefícios para clientes específicos." },
};

const emptyCouponForm = (): CouponForm => {
  const now = new Date();
  const startsAt = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  return {
    code: "", description: "", customer_id: null, discount_type: "percent", discount_value: 10,
    max_discount: null, minimum_order: 0, starts_at: startsAt,
    expires_at: null, max_redemptions: null, per_customer_limit: 1, is_active: true,
  };
};

const orderStatuses: MarketplaceOrder["status"][] = [
  "pending",
  "confirmed",
  "preparing",
  "delivered",
  "cancelled",
];

const orderStatusLabels: Record<MarketplaceOrder["status"], string> = {
  pending: "Aguardando WhatsApp",
  confirmed: "Confirmado",
  preparing: "Em preparo",
  delivered: "Entregue",
  cancelled: "Cancelado",
};

const emptyKitForm = (): KitForm => ({
  name: "",
  description: "",
  contents: "",
  price: "",
  product_type: "kit",
  sale_unit: "kit",
  is_active: true,
  is_featured: false,
  display_order: "0",
});

function todayDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function emptyCostForm(): CostForm {
  return {
    itemName: "",
    quantity: "1",
    unit: "kg",
    totalCost: "",
    purchasedOn: todayDate(),
    notes: "",
  };
}

function emptyAnnouncementForm(): AnnouncementForm {
  return { message: "", price: "", unit: "" };
}

function currency(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function formatQuantity(value: number) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(value);
}

function displayDate(value: string) {
  const date = value.length === 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    ...(value.length > 10 ? { timeStyle: "short" as const } : {}),
  }).format(date);
}

function shortDateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function phoneDigits(value: string) {
  const phone = value.replace(/\D/g, "");
  return phone.length > 11 && phone.startsWith("55") ? phone : `55${phone}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isCostComparison(value: unknown): value is CostComparison {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.item_name === "string" &&
    typeof value.quantity === "number" &&
    typeof value.unit === "string" &&
    typeof value.total_cost === "number" &&
    typeof value.unit_cost === "number" &&
    typeof value.purchased_on === "string" &&
    (value.previous_unit_cost === null || typeof value.previous_unit_cost === "number") &&
    (value.difference === null || typeof value.difference === "number") &&
    (value.difference_percent === null || typeof value.difference_percent === "number")
  );
}

function isMarketplaceDashboard(value: unknown): value is MarketplaceDashboard {
  if (!isRecord(value) || !isRecord(value.totals)) return false;
  const totals = value.totals;
  return (
    typeof totals.confirmed_sales === "number" &&
    typeof totals.purchase_expenses === "number" &&
    typeof totals.confirmed_orders === "number" &&
    typeof totals.pending_orders === "number" &&
    typeof totals.customer_count === "number" &&
    typeof totals.unlinked_orders === "number" &&
    Array.isArray(value.months) &&
    value.months.every((month: unknown) =>
      isRecord(month) &&
      typeof month.month === "string" &&
      typeof month.sales === "number" &&
      typeof month.expenses === "number",
    ) &&
    Array.isArray(value.top_products) &&
    value.top_products.every((product: unknown) =>
      isRecord(product) &&
      typeof product.name === "string" &&
      typeof product.units_sold === "number" &&
      typeof product.revenue === "number" &&
      typeof product.orders_count === "number",
    ) &&
    Array.isArray(value.customer_activity) &&
    value.customer_activity.every((customer: unknown) =>
      isRecord(customer) &&
      typeof customer.user_id === "string" &&
      typeof customer.full_name === "string" &&
      typeof customer.email === "string" &&
      typeof customer.created_at === "string" &&
      (customer.last_purchase_at === null || typeof customer.last_purchase_at === "string") &&
      (customer.days_since_purchase === null || typeof customer.days_since_purchase === "number") &&
      typeof customer.orders_count === "number" &&
      typeof customer.purchase_total === "number",
    )
  );
}

function databaseError(message: string, code?: string) {
  return code && ["PGRST202", "PGRST204", "PGRST205"].includes(code)
    ? "O banco ainda não tem as tabelas da loja. Execute novamente o arquivo supabase/schema.sql no Supabase."
    : message;
}

export default function MarketplaceAdmin({
  compact = false,
  onOpenStore,
  initialSection = "overview",
}: MarketplaceAdminProps = {}) {
  const [section, setSection] = useState<AdminSection>(initialSection);
  const [kits, setKits] = useState<AdminKit[]>([]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [costs, setCosts] = useState<PurchaseCost[]>([]);
  const [summary, setSummary] = useState<MarketplaceSummary | null>(null);
  const [dashboard, setDashboard] = useState<MarketplaceDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingKitId, setDeletingKitId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [kitForm, setKitForm] = useState<KitForm>(emptyKitForm);
  const [editingKitId, setEditingKitId] = useState<string | null>(null);
  const [isProductEditorOpen, setIsProductEditorOpen] = useState(false);
  const [kitImage, setKitImage] = useState<File | null>(null);
  const [costForm, setCostForm] = useState<CostForm>(emptyCostForm);
  const [costComparison, setCostComparison] = useState<CostComparison | null>(null);
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<MarketplaceOrder | null>(null);
  const [orderDraft, setOrderDraft] = useState<OrderEditorDraft | null>(null);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [editingCustomer, setEditingCustomer] = useState<CustomerSummary | null>(null);
  const [customerNameDraft, setCustomerNameDraft] = useState("");
  const [customerPhoneDraft, setCustomerPhoneDraft] = useState("");
  const [directoryUsers, setDirectoryUsers] = useState<AdminDirectoryUser[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [couponSearch, setCouponSearch] = useState("");
  const [coupons, setCoupons] = useState<MarketplaceCoupon[]>([]);
  const [couponForm, setCouponForm] = useState<CouponForm>(emptyCouponForm);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [couponSaving, setCouponSaving] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierForm, setSupplierForm] = useState<SupplierForm>({ name: "", contact_name: "", phone: "", email: "", categories: "", notes: "", is_active: true });
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
  const [savingSupplier, setSavingSupplier] = useState(false);
  const [supplierError, setSupplierError] = useState("");
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customersError, setCustomersError] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerReload, setCustomerReload] = useState(0);
  const [announcements, setAnnouncements] = useState<StoreAnnouncement[]>([]);
  const [announcementForm, setAnnouncementForm] = useState<AnnouncementForm>(emptyAnnouncementForm);
  const [announcementLoading, setAnnouncementLoading] = useState(false);
  const [announcementSaving, setAnnouncementSaving] = useState(false);
  const [announcementError, setAnnouncementError] = useState("");
  const [announcementReload, setAnnouncementReload] = useState(0);
  const [wheelPrizes, setWheelPrizes] = useState<{ id: string; label: string; weight: number; is_active: boolean }[]>([]);
  const [wheelPrizeLabel, setWheelPrizeLabel] = useState("");
  const [wheelPrizeWeight, setWheelPrizeWeight] = useState("1");

  useEffect(() => {
    if (!compact) setSection(initialSection);
  }, [compact, initialSection]);

  const recentOrders = useMemo(() => orders.slice(0, 5), [orders]);
  const visibleCustomers = useMemo(() => {
    const search = customerSearch.trim().toLocaleLowerCase("pt-BR");
    if (!search) return customers;
    return customers.filter((customer) =>
      [customer.full_name, customer.email, customer.phone]
        .some((value) => value.toLocaleLowerCase("pt-BR").includes(search)),
    );
  }, [customerSearch, customers]);
  const visibleDirectoryUsers = useMemo(() => {
    const query = userSearch.trim().toLocaleLowerCase("pt-BR");
    if (!query) return directoryUsers;
    return directoryUsers.filter((user) =>
      [user.full_name, user.email, user.phone, user.user_id, user.is_admin ? "administrador" : "cliente"]
        .some((value) => value.toLocaleLowerCase("pt-BR").includes(query)),
    );
  }, [directoryUsers, userSearch]);
  const visibleOrders = useMemo(() => {
    const query = orderSearch.trim().toLocaleLowerCase("pt-BR");
    if (!query) return orders;
    return orders.filter((order) =>
      [order.id, order.customer_name, order.phone, order.city, order.neighborhood, orderStatusLabels[order.status], ...order.items.map((item) => item.kit_name)]
        .some((value) => value.toLocaleLowerCase("pt-BR").includes(query)),
    );
  }, [orders, orderSearch]);
  const visibleKits = useMemo(() => {
    const query = productSearch.trim().toLocaleLowerCase("pt-BR");
    return query ? kits.filter((kit) => `${kit.name} ${kit.description} ${kit.contents}`.toLocaleLowerCase("pt-BR").includes(query)) : kits;
  }, [kits, productSearch]);
  const visibleCoupons = useMemo(() => {
    const query = couponSearch.trim().toLocaleLowerCase("pt-BR");
    if (!query) return coupons;
    const assignedCustomer = new Map(directoryUsers.map((customer) => [customer.user_id, `${customer.full_name} ${customer.email}`]));
    return coupons.filter((coupon) => `${coupon.code} ${coupon.description} ${assignedCustomer.get(coupon.customer_id ?? "") ?? "todos os clientes"}`.toLocaleLowerCase("pt-BR").includes(query));
  }, [couponSearch, coupons, directoryUsers]);

  async function loadData() {
    if (!supabase) {
      setLoading(false);
      setError("O banco de dados não está configurado neste ambiente.");
      return;
    }

    setLoading(true);
    setError("");
    const orderFields = "id, customer_id, customer_name, phone, delivery_address, address_number, neighborhood, complement, postal_code, city, payment_method, status, total, subtotal, discount_amount, coupon_code, created_at";
    const [
      kitResult,
      recentOrderResult,
      unlinkedOrderResult,
      costResult,
      summaryResult,
      dashboardResult,
    ] = await Promise.all([
      supabase
        .from("marketplace_kits")
        .select("id, name, description, contents, image_url, price, product_type, sale_unit, is_active, is_featured, display_order, created_at")
        .order("display_order", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase
        .from("marketplace_orders")
        .select(orderFields)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("marketplace_orders")
        .select(orderFields)
        .is("customer_id", null)
        .order("created_at", { ascending: false }),
      supabase
        .from("purchase_costs")
        .select("id, item_name, quantity, unit, total_cost, unit_cost, purchased_on, notes")
        .order("purchased_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(50),
      supabase.rpc("admin_marketplace_summary"),
      supabase.rpc("admin_marketplace_dashboard"),
    ]);

    const dataErrors: string[] = [];
    if (kitResult.error) dataErrors.push(`Não foi possível carregar produtos: ${kitResult.error.message}`);
    else setKits((kitResult.data ?? []) as AdminKit[]);
    for (const result of [recentOrderResult, unlinkedOrderResult, costResult, summaryResult, dashboardResult]) {
      if (!result.error) continue;
      dataErrors.push(dashboardResult.error && ["PGRST202", "PGRST204", "PGRST205"].includes(dashboardResult.error.code ?? "")
        ? "Aplique supabase/migrations/20261123_admin_dashboard_required_login.sql para habilitar o resumo do painel."
        : result.error.message);
    }
    if (!isMarketplaceDashboard(dashboardResult.data)) {
      dataErrors.push("O dashboard não retornou os dados esperados. As listas de cadastros continuam disponíveis.");
    }

    const orderMap = new Map<string, Omit<MarketplaceOrder, "items">>();
    for (const order of [...(recentOrderResult.data ?? []), ...(unlinkedOrderResult.data ?? [])]) {
      orderMap.set(order.id, order as Omit<MarketplaceOrder, "items">);
    }
    const nextOrders = [...orderMap.values()].sort(
      (left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime(),
    );
    let orderItems: OrderItem[] = [];
    if (nextOrders.length > 0) {
      const { data, error: itemError } = await supabase
        .from("marketplace_order_items")
        .select("id, order_id, kit_id, kit_name, quantity, unit_label, unit_price, line_total")
        .in("order_id", nextOrders.map((order) => order.id));
      if (itemError) dataErrors.push(`Não foi possível carregar os itens dos pedidos: ${itemError.message}`);
      else orderItems = (data ?? []) as OrderItem[];
    }

    const itemsByOrder = new Map<string, OrderItem[]>();
    for (const item of orderItems) {
      itemsByOrder.set(item.order_id, [
        ...(itemsByOrder.get(item.order_id) ?? []),
        item,
      ]);
    }
    const summaryData = summaryResult.data;
    const summaryRow = Array.isArray(summaryData) ? summaryData[0] : summaryData;
    setOrders(
      nextOrders.map((order) => ({
        ...order,
        items: itemsByOrder.get(order.id) ?? [],
      })),
    );
    setCosts((costResult.data ?? []) as PurchaseCost[]);
    if (isMarketplaceDashboard(dashboardResult.data)) setDashboard(dashboardResult.data);
    setSummary(
      summaryRow
        ? (summaryRow as MarketplaceSummary)
        : {
            active_kits: 0,
            total_orders: 0,
            pending_orders: 0,
            order_value: 0,
            total_purchase_cost: 0,
            today_orders: 0,
          },
    );
    setError(dataErrors[0] ?? "");
    setLoading(false);
  }

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (section !== "wheel" || !supabase) return;
    void supabase.from("marketplace_wheel_prizes").select("id, label, weight, is_active").order("created_at").then(({ data, error: loadError }) => {
      if (loadError) setError(databaseError(loadError.message, loadError.code));
      else setWheelPrizes((data ?? []) as typeof wheelPrizes);
    });
  }, [section]);

  useEffect(() => {
    if (!supabase || section !== "suppliers") return;
    let active = true;
    setSupplierError("");
    void supabase.from("marketplace_suppliers").select("id, name, contact_name, phone, email, categories, notes, is_active, created_at").order("name", { ascending: true }).then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setSupplierError(`Não foi possível carregar os fornecedores: ${loadError.message}`);
      else setSuppliers((data ?? []) as Supplier[]);
    });
    return () => { active = false; };
  }, [section]);

  useEffect(() => {
    if (!supabase || section !== "coupons") return;
    let active = true;
    setCouponError("");
    void supabase.from("marketplace_coupons").select("*").order("created_at", { ascending: false }).then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setCouponError(`Não foi possível carregar os cupons: ${loadError.message}`);
      else setCoupons((data ?? []) as MarketplaceCoupon[]);
    });
    return () => { active = false; };
  }, [section]);

  useEffect(() => {
    if (!supabase || (section !== "users" && section !== "coupons")) return;
    let active = true;
    setDirectoryLoading(true);
    setCustomersError("");
    void supabase.rpc("admin_list_users").then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setCustomersError(`Não foi possível carregar os usuários. Aplique supabase/migrations/20261130_admin_catalog_crud.sql: ${loadError.message}`);
      else setDirectoryUsers((data ?? []) as AdminDirectoryUser[]);
      setDirectoryLoading(false);
    });
    return () => { active = false; };
  }, [section, customerReload]);

  async function saveSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setSavingSupplier(true);
    setSupplierError("");
    const values = {
      name: supplierForm.name.trim(),
      contact_name: supplierForm.contact_name.trim(),
      phone: supplierForm.phone.trim(),
      email: supplierForm.email.trim().toLowerCase(),
      categories: supplierForm.categories.trim(),
      notes: supplierForm.notes.trim(),
      is_active: supplierForm.is_active,
      updated_at: new Date().toISOString(),
    };
    const result = editingSupplierId
      ? await supabase.from("marketplace_suppliers").update(values).eq("id", editingSupplierId).select("id, name, contact_name, phone, email, categories, notes, is_active, created_at").single()
      : await supabase.from("marketplace_suppliers").insert(values).select("id, name, contact_name, phone, email, categories, notes, is_active, created_at").single();
    setSavingSupplier(false);
    if (result.error) { setSupplierError(`Não foi possível salvar o fornecedor: ${result.error.message}`); return; }
    setSuppliers((current) => [...current.filter((supplier) => supplier.id !== result.data.id), result.data as Supplier].sort((left, right) => left.name.localeCompare(right.name, "pt-BR")));
    setSupplierForm({ name: "", contact_name: "", phone: "", email: "", categories: "", notes: "", is_active: true });
    setEditingSupplierId(null);
    setNotice(editingSupplierId ? "Fornecedor atualizado." : "Fornecedor cadastrado.");
  }

  async function deleteSupplier(supplier: Supplier) {
    if (!supabase || !window.confirm(`Excluir o fornecedor “${supplier.name}”?`)) return;
    const { error: deleteError } = await supabase.from("marketplace_suppliers").delete().eq("id", supplier.id);
    if (deleteError) { setSupplierError(`Não foi possível excluir o fornecedor: ${deleteError.message}`); return; }
    setSuppliers((current) => current.filter((item) => item.id !== supplier.id));
    setNotice(`Fornecedor “${supplier.name}” excluído.`);
  }

  async function setUserRole(user: AdminDirectoryUser, isAdmin: boolean) {
    if (!supabase) return;
    setCustomersError("");
    const { error: roleError } = await supabase.rpc("admin_set_user_role", { p_user_id: user.user_id, p_is_admin: isAdmin });
    if (roleError) { setCustomersError(`Não foi possível alterar o acesso: ${roleError.message}`); return; }
    setDirectoryUsers((current) => current.map((item) => item.user_id === user.user_id ? { ...item, is_admin: isAdmin } : item));
    setNotice(isAdmin ? `${user.email} agora é administrador.` : `Acesso administrativo removido de ${user.email}.`);
  }

  async function deleteDirectoryUser(user: AdminDirectoryUser) {
    if (!supabase || !window.confirm(`Excluir a conta ${user.email || user.full_name || user.user_id}? Esta ação também remove os dados da conta vinculados no Supabase.`)) return;
    setCustomersError("");
    const { error: deleteError } = await supabase.rpc("admin_delete_user", { p_user_id: user.user_id });
    if (deleteError) { setCustomersError(`Não foi possível excluir o usuário: ${deleteError.message}`); return; }
    setDirectoryUsers((current) => current.filter((item) => item.user_id !== user.user_id));
    setCustomers((current) => current.filter((item) => item.user_id !== user.user_id));
    setNotice(`Conta ${user.email || user.full_name} excluída.`);
  }

  async function saveCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const code = couponForm.code.trim().toUpperCase().replace(/\s+/g, "-");
    const value = Number(couponForm.discount_value);
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) { setCouponError("Use um código de 3 a 32 caracteres: letras, números, hífen ou sublinhado."); return; }
    if (!Number.isFinite(value) || value <= 0 || (couponForm.discount_type === "percent" && value > 100)) { setCouponError("Confira o valor do desconto; o percentual vai de 1 a 100."); return; }
    setCouponSaving(true);
    setCouponError("");
    const values = {
      code,
      description: couponForm.description.trim(),
      customer_id: couponForm.customer_id || null,
      discount_type: couponForm.discount_type,
      discount_value: value,
      max_discount: couponForm.max_discount == null ? null : Number(couponForm.max_discount),
      minimum_order: Number(couponForm.minimum_order) || 0,
      starts_at: new Date(couponForm.starts_at).toISOString(),
      expires_at: couponForm.expires_at ? new Date(couponForm.expires_at).toISOString() : null,
      max_redemptions: couponForm.max_redemptions == null ? null : Number(couponForm.max_redemptions),
      per_customer_limit: Number(couponForm.per_customer_limit) || 1,
      is_active: couponForm.is_active,
      updated_at: new Date().toISOString(),
    };
    const result = editingCouponId
      ? await supabase.from("marketplace_coupons").update(values).eq("id", editingCouponId).select("*").single()
      : await supabase.from("marketplace_coupons").insert(values).select("*").single();
    setCouponSaving(false);
    if (result.error) { setCouponError(`Não foi possível salvar o cupom: ${result.error.message}`); return; }
    setCoupons((current) => [result.data as MarketplaceCoupon, ...current.filter((item) => item.id !== result.data.id)]);
    setCouponForm(emptyCouponForm());
    setEditingCouponId(null);
    setNotice(editingCouponId ? `Cupom ${code} atualizado.` : `Cupom ${code} criado.`);
  }

  async function deleteCoupon(coupon: MarketplaceCoupon) {
    if (!supabase || !window.confirm(`Excluir o cupom ${coupon.code}? O histórico de pedidos permanece salvo.`)) return;
    const { error: deleteError } = await supabase.from("marketplace_coupons").delete().eq("id", coupon.id);
    if (deleteError) { setCouponError(`Não foi possível excluir o cupom: ${deleteError.message}`); return; }
    setCoupons((current) => current.filter((item) => item.id !== coupon.id));
    setNotice(`Cupom ${coupon.code} excluído.`);
  }

  function editCoupon(coupon: MarketplaceCoupon) {
    const localInput = (value: string | null) => value ? new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "";
    setEditingCouponId(coupon.id);
    setCouponForm({ ...coupon, starts_at: localInput(coupon.starts_at), expires_at: localInput(coupon.expires_at) || null });
    setCouponError("");
  }

  function startCouponForCustomer(customerId: string) {
    setCouponForm({ ...emptyCouponForm(), customer_id: customerId });
    setEditingCouponId(null);
    setCouponError("");
    setSection("coupons");
  }

  async function saveCustomerProfile(customer: CustomerSummary, fullName: string, phone: string) {
    if (!supabase) return;
    const { error: saveError } = await supabase.rpc("admin_update_customer_profile", {
      p_user_id: customer.user_id,
      p_full_name: fullName.trim(),
      p_phone: phone.replace(/\D/g, ""),
    });
    if (saveError) { setCustomersError(`Não foi possível atualizar o cliente: ${saveError.message}`); return; }
    setNotice(`Cadastro de ${fullName.trim() || customer.email} atualizado.`);
    setEditingCustomer(null);
    setCustomerReload((current) => current + 1);
  }

  async function addWheelPrize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const label = wheelPrizeLabel.trim();
    const weight = Number(wheelPrizeWeight);
    if (!label || !Number.isInteger(weight) || weight < 1 || weight > 10000) {
      setError("Informe o prêmio e um peso entre 1 e 10000.");
      return;
    }
    const { error: saveError } = await supabase.from("marketplace_wheel_prizes").insert({ label, weight });
    if (saveError) { setError(databaseError(saveError.message, saveError.code)); return; }
    setWheelPrizeLabel("");
    setWheelPrizeWeight("1");
    setNotice("Prêmio adicionado à roleta.");
    const { data } = await supabase.from("marketplace_wheel_prizes").select("id, label, weight, is_active").order("created_at");
    setWheelPrizes((data ?? []) as typeof wheelPrizes);
  }

  async function removeWheelPrize(id: string) {
    if (!supabase) return;
    const { error: removeError } = await supabase.from("marketplace_wheel_prizes").delete().eq("id", id);
    if (removeError) setError(removeError.message);
    else setWheelPrizes((current) => current.filter((prize) => prize.id !== id));
  }

  useEffect(() => {
    if (section !== "customers" && section !== "orders" && section !== "coupons") return;
    if (!supabase) {
      setCustomersError("O banco de dados não está configurado neste ambiente.");
      return;
    }

    let active = true;
    setCustomersLoading(true);
    setCustomersError("");
    void supabase.rpc("admin_customer_summary").then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setCustomersError(
          ["PGRST202", "PGRST204", "PGRST205"].includes(error.code ?? "")
            ? "Para habilitar o CRM, aplique a migração supabase/migrations/20261123_customer_accounts_crm.sql no Supabase."
            : `Não foi possível carregar os clientes: ${error.message}`,
        );
        setCustomersLoading(false);
        return;
      }
      setCustomers((data ?? []) as CustomerSummary[]);
      setCustomersLoading(false);
    });
    return () => {
      active = false;
    };
  }, [customerReload, section]);

  useEffect(() => {
    if (section !== "announcements") return;
    if (!supabase) {
      setAnnouncementError("O banco de dados não está configurado neste ambiente.");
      return;
    }

    let active = true;
    setAnnouncementLoading(true);
    setAnnouncementError("");
    void supabase
      .from("marketplace_announcements")
      .select("id, message, price, unit, is_active, created_at")
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setAnnouncementError(
            ["PGRST202", "PGRST204", "PGRST205"].includes(error.code ?? "")
              ? "Aplique supabase/migrations/20261123_marketplace_announcements.sql para habilitar os recados da feira."
              : `Não foi possível carregar os recados: ${error.message}`,
          );
          setAnnouncementLoading(false);
          return;
        }
        setAnnouncements((data ?? []) as StoreAnnouncement[]);
        setAnnouncementLoading(false);
      });
    return () => {
      active = false;
    };
  }, [announcementReload, section]);

  function updateKitForm<K extends keyof KitForm>(key: K, value: KitForm[K]) {
    setKitForm((current) => ({ ...current, [key]: value }));
  }

  function editKit(kit: AdminKit) {
    setEditingKitId(kit.id);
    setKitForm({
      name: kit.name,
      description: kit.description,
      contents: kit.contents,
      price: String(kit.price),
      product_type: kit.product_type,
      sale_unit: kit.sale_unit,
      is_active: kit.is_active,
      is_featured: kit.is_featured,
      display_order: String(kit.display_order),
    });
    setKitImage(null);
    setNotice("");
    setError("");
    setIsProductEditorOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelKitEdit() {
    setEditingKitId(null);
    setKitForm(emptyKitForm());
    setKitImage(null);
    setError("");
    setNotice("");
    setIsProductEditorOpen(false);
  }

  function startNewProduct() {
    setEditingKitId(null);
    setKitForm(emptyKitForm());
    setKitImage(null);
    setError("");
    setNotice("");
    setIsProductEditorOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveKit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setError("");
    setNotice("");

    const price = Number(kitForm.price.replace(",", "."));
    const displayOrder = Number(kitForm.display_order);
    if (!Number.isFinite(price) || price < 0 || !Number.isInteger(displayOrder)) {
      setError("Informe um valor válido e uma ordem de exibição inteira.");
      return;
    }
    if (kitImage && !["image/jpeg", "image/png", "image/webp"].includes(kitImage.type)) {
      setError("A foto deve estar no formato JPG, PNG ou WEBP.");
      return;
    }
    if (kitImage && kitImage.size > 5 * 1024 * 1024) {
      setError("A foto deve ter no máximo 5 MB.");
      return;
    }

    setSaving(true);
    let imageUrl = editingKitId
      ? kits.find((kit) => kit.id === editingKitId)?.image_url ?? null
      : null;
    if (kitImage) {
      const extension = kitImage.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("kit-images")
        .upload(path, kitImage, {
          upsert: false,
          contentType: kitImage.type,
        });
      if (uploadError) {
        setError(`Não foi possível enviar a foto: ${uploadError.message}`);
        setSaving(false);
        return;
      }
      imageUrl = supabase.storage.from("kit-images").getPublicUrl(path).data.publicUrl;
    }

    const values = {
      name: kitForm.name.trim(),
      description: kitForm.description.trim(),
      contents: kitForm.contents.trim(),
      price,
      image_url: imageUrl,
      product_type: kitForm.product_type,
      sale_unit: kitForm.product_type === "kit" ? "kit" : kitForm.sale_unit,
      is_active: kitForm.is_active,
      is_featured: kitForm.is_featured,
      display_order: displayOrder,
      updated_at: new Date().toISOString(),
    };
    const result = editingKitId
      ? await supabase.from("marketplace_kits").update(values).eq("id", editingKitId)
      : await supabase.from("marketplace_kits").insert(values);
    setSaving(false);

    if (result.error) {
      setError(databaseError(`Não foi possível salvar o kit: ${result.error.message}`, result.error.code));
      return;
    }

    setNotice(editingKitId ? "Produto atualizado com sucesso." : "Produto publicado na loja.");
    setEditingKitId(null);
    setKitForm(emptyKitForm());
    setKitImage(null);
    setIsProductEditorOpen(false);
    await loadData();
  }

  async function toggleKit(kit: AdminKit) {
    if (!supabase) return;
    setError("");
    setNotice("");
    const { error: updateError } = await supabase
      .from("marketplace_kits")
      .update({ is_active: !kit.is_active, updated_at: new Date().toISOString() })
      .eq("id", kit.id);
    if (updateError) {
      setError(`Não foi possível atualizar o kit: ${updateError.message}`);
      return;
    }
    setNotice(kit.is_active ? "Kit ocultado da loja." : "Kit publicado na loja.");
    await loadData();
  }

  async function deleteKit(kit: AdminKit) {
    if (!supabase || deletingKitId) return;
    if (
      !window.confirm(
        `Excluir "${kit.name}" permanentemente? O item sairá da loja, mas os dados dos pedidos anteriores serão preservados. Esta ação não pode ser desfeita.`,
      )
    ) {
      return;
    }

    setDeletingKitId(kit.id);
    setError("");
    setNotice("");
    const { data, error: deleteError } = await supabase
      .from("marketplace_kits")
      .delete()
      .eq("id", kit.id)
      .select("id")
      .maybeSingle();
    if (deleteError) {
      setError(`Não foi possível excluir o produto: ${deleteError.message}`);
      setDeletingKitId(null);
      return;
    }
    if (!data) {
      await loadData();
      setError("Este produto não foi encontrado ou já foi excluído.");
      setDeletingKitId(null);
      return;
    }

    const imagePath = kit.image_url?.split("/storage/v1/object/public/kit-images/")[1];
    let imageCleanupNotice = "";
    if (imagePath) {
      const { error: imageError } = await supabase.storage
        .from("kit-images")
        .remove([imagePath]);
      if (imageError) {
        imageCleanupNotice = ` Não foi possível remover a foto: ${imageError.message}`;
      }
    }

    setNotice(`"${kit.name}" foi excluído. O histórico dos pedidos foi preservado.${imageCleanupNotice}`);
    await loadData();
    setDeletingKitId(null);
  }

  async function updateOrderStatus(order: MarketplaceOrder, status: MarketplaceOrder["status"]) {
    if (!supabase || status === order.status) return;
    setSavingOrderId(order.id);
    setError("");
    const { error: updateError } = await supabase
      .from("marketplace_orders")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", order.id);
    setSavingOrderId(null);
    if (updateError) {
      setError(`Não foi possível atualizar o pedido: ${updateError.message}`);
      return;
    }
    setNotice(`Pedido ${order.id.slice(0, 8).toUpperCase()} atualizado.`);
    await loadData();
  }

  function openOrderEditor(order: MarketplaceOrder) {
    const localOrderDate = new Date(order.created_at);
    localOrderDate.setMinutes(localOrderDate.getMinutes() - localOrderDate.getTimezoneOffset());
    setEditingOrder(order);
    setOrderDraft({
      customer_id: order.customer_id ?? "",
      customer_name: order.customer_name,
      phone: order.phone,
      delivery_address: order.delivery_address,
      address_number: order.address_number,
      neighborhood: order.neighborhood,
      complement: order.complement,
      postal_code: order.postal_code,
      city: order.city,
      payment_method: order.payment_method,
      status: order.status,
      created_at: localOrderDate.toISOString().slice(0, 16),
      items: order.items.map((item) => ({
        kit_id: item.kit_id,
        kit_name: item.kit_name,
        quantity: String(item.quantity),
        unit_label: item.unit_label,
        unit_price: String(item.unit_price),
      })),
    });
    setError("");
    setNotice("");
  }

  async function saveOrderEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !editingOrder || !orderDraft) return;
    if (!orderDraft.items.length) {
      setError("O pedido precisa ter pelo menos um item.");
      return;
    }
    const items = orderDraft.items.map((item) => ({
      ...item,
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price.replace(",", ".")),
    }));
    if (items.some((item) => !item.kit_name.trim() || !item.unit_label.trim() || !Number.isFinite(item.quantity) || item.quantity <= 0 || item.quantity > 20 || !Number.isFinite(item.unit_price) || item.unit_price < 0)) {
      setError("Confira nome, quantidade (até 20) e preço de cada item.");
      return;
    }
    const cleanPhone = phoneDigits(orderDraft.phone);
    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      setError("Informe um telefone com DDD válido.");
      return;
    }
    const orderPayload = {
      customer_id: orderDraft.customer_id || null,
      customer_name: orderDraft.customer_name.trim(),
      phone: cleanPhone,
      delivery_address: orderDraft.delivery_address.trim(),
      address_number: orderDraft.address_number.trim(),
      neighborhood: orderDraft.neighborhood.trim(),
      complement: orderDraft.complement.trim(),
      postal_code: phoneDigits(orderDraft.postal_code),
      city: orderDraft.city.trim(),
      payment_method: orderDraft.payment_method,
      status: orderDraft.status,
      created_at: new Date(orderDraft.created_at).toISOString(),
    };
    if (orderPayload.customer_name.length < 3 || !orderPayload.delivery_address || !orderPayload.address_number || !orderPayload.neighborhood || !orderPayload.city) {
      setError("Preencha nome, endereço, número, bairro e cidade.");
      return;
    }
    setSavingOrderId(editingOrder.id);
    setError("");
    const { error: saveError } = await supabase.rpc("admin_update_marketplace_order_with_discount", {
      p_order_id: editingOrder.id,
      p_order: orderPayload,
      p_items: items,
    });
    setSavingOrderId(null);
    if (saveError) {
      setError(saveError.code === "PGRST202" || saveError.code === "42883"
        ? "A edição de pedidos ainda não foi habilitada no banco. Aplique supabase/migrations/20261128_admin_order_editor.sql no Supabase e tente novamente."
        : `Não foi possível salvar o pedido: ${saveError.message}`);
      return;
    }
    setEditingOrder(null);
    setOrderDraft(null);
    setNotice(`Pedido ${editingOrder.id.slice(0, 8).toUpperCase()} atualizado com sucesso.`);
    await loadData();
  }

  async function deleteMarketplaceOrder(order: MarketplaceOrder) {
    if (!supabase || !window.confirm(`Excluir o pedido #${order.id.slice(0, 8).toUpperCase()} de ${order.customer_name}? Os itens vinculados também serão removidos.`)) return;
    setSavingOrderId(order.id);
    setCustomersError("");
    const { error: deleteError } = await supabase.rpc("admin_delete_marketplace_order", { p_order_id: order.id });
    setSavingOrderId(null);
    if (deleteError) { setCustomersError(`Não foi possível excluir o pedido: ${deleteError.message}`); return; }
    setOrders((current) => current.filter((item) => item.id !== order.id));
    setNotice(`Pedido #${order.id.slice(0, 8).toUpperCase()} excluído.`);
  }

  async function linkOrderCustomer(order: MarketplaceOrder, nextCustomerId: string) {
    const customerId = nextCustomerId || null;
    if (!supabase || customerId === order.customer_id || savingOrderId) return;

    setSavingOrderId(order.id);
    setError("");
    setNotice("");
    const { data, error: updateError } = await supabase
      .from("marketplace_orders")
      .update({ customer_id: customerId, updated_at: new Date().toISOString() })
      .eq("id", order.id)
      .select("id")
      .maybeSingle();
    setSavingOrderId(null);
    if (updateError) {
      setError(`Não foi possível vincular o cliente ao pedido: ${updateError.message}`);
      return;
    }
    if (!data) {
      setError("Este pedido não foi encontrado ou não pode ser atualizado.");
      return;
    }

    const customer = customers.find((item) => item.user_id === customerId);
    setNotice(
      customer
        ? `Pedido ${order.id.slice(0, 8).toUpperCase()} vinculado a ${customer.full_name || customer.email}.`
        : `Vínculo removido do pedido ${order.id.slice(0, 8).toUpperCase()}.`,
    );
    await loadData();
  }

  function updateCostForm<K extends keyof CostForm>(key: K, value: CostForm[K]) {
    setCostForm((current) => ({ ...current, [key]: value }));
  }

  async function saveCost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setError("");
    setNotice("");
    const quantity = Number(costForm.quantity.replace(",", "."));
    const totalCost = Number(costForm.totalCost.replace(",", "."));
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(totalCost) || totalCost < 0) {
      setError("Informe uma quantidade maior que zero e um valor total válido.");
      return;
    }

    setSaving(true);
    const { data, error: insertError } = await supabase.rpc("admin_record_purchase_cost", {
      p_item_name: costForm.itemName.trim(),
      p_quantity: quantity,
      p_unit: costForm.unit.trim(),
      p_total_cost: totalCost,
      p_purchased_on: costForm.purchasedOn,
      p_notes: costForm.notes.trim(),
    });
    setSaving(false);
    if (insertError) {
      setError(`Não foi possível registrar a compra: ${insertError.message}`);
      return;
    }
    if (!isCostComparison(data)) {
      setError("A compra foi registrada, mas não conseguimos ler a comparação de preços.");
      return;
    }

    setCostForm(emptyCostForm());
    setCostComparison(data);
    await loadData();
  }

  function updateAnnouncementForm<K extends keyof AnnouncementForm>(
    key: K,
    value: AnnouncementForm[K],
  ) {
    setAnnouncementForm((current) => ({ ...current, [key]: value }));
  }

  async function saveAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setAnnouncementError("");

    const message = announcementForm.message.trim();
    const hasPrice = announcementForm.price.trim() !== "";
    const price = hasPrice ? Number(announcementForm.price.replace(",", ".")) : null;
    if (message.length < 3 || message.length > 180) {
      setAnnouncementError("Escreva um recado de 3 a 180 caracteres.");
      return;
    }
    if (price !== null && (!Number.isFinite(price) || price < 0)) {
      setAnnouncementError("Informe um preço válido ou deixe o campo em branco.");
      return;
    }

    setAnnouncementSaving(true);
    const { error: insertError } = await supabase
      .from("marketplace_announcements")
      .insert({
        message,
        price,
        unit: announcementForm.unit.trim(),
        is_active: true,
      });
    setAnnouncementSaving(false);
    if (insertError) {
      setAnnouncementError(`Não foi possível publicar o recado: ${insertError.message}`);
      return;
    }

    setAnnouncementForm(emptyAnnouncementForm());
    setNotice("Recado da feira publicado na loja.");
    setAnnouncementReload((current) => current + 1);
  }

  async function toggleAnnouncement(announcement: StoreAnnouncement) {
    if (!supabase) return;
    setAnnouncementError("");
    const { error: updateError } = await supabase
      .from("marketplace_announcements")
      .update({ is_active: !announcement.is_active, updated_at: new Date().toISOString() })
      .eq("id", announcement.id);
    if (updateError) {
      setAnnouncementError(`Não foi possível atualizar o recado: ${updateError.message}`);
      return;
    }
    setNotice(announcement.is_active ? "Recado ocultado da loja." : "Recado publicado na loja.");
    setAnnouncementReload((current) => current + 1);
  }

  const costChange = costComparison?.difference ?? null;
  const costAlertType =
    costChange === null ? "first" : costChange > 0 ? "increase" : costChange < 0 ? "saving" : "same";

  return (
    <section className={compact ? "marketplace-admin marketplace-admin-compact" : "marketplace-admin"}>
      {!compact && isProductEditorOpen && (
        <div className="marketplace-product-page-heading">
          <button className="marketplace-product-back" type="button" onClick={cancelKitEdit}>
            <ArrowLeft size={16} /> Voltar aos produtos
          </button>
          <div>
            <span className="admin-kicker">{editingKitId ? "EDIÇÃO DE PRODUTO" : "NOVO CADASTRO"}</span>
            <h1>{editingKitId ? "Editar produto" : "Cadastrar produto ou kit"}</h1>
            <p>Preencha as informações que seus clientes verão na loja.</p>
          </div>
        </div>
      )}

      {!compact && !isProductEditorOpen && (
        <div className="admin-page-heading">
          <div>
            <span className="admin-kicker">LOJA E OPERAÇÃO</span>
            <h1>{sectionHeading[section].title}</h1>
            <p>{sectionHeading[section].description}</p>
          </div>
          {section === "kits" && (
            <button
              className="button button-dark"
              type="button"
              onClick={startNewProduct}
            >
              <Plus size={16} /> Novo produto
            </button>
          )}
        </div>
      )}

      {error && <div className="marketplace-admin-error" role="alert"><CircleAlert size={15} /> {error}</div>}
      {notice && <div className="marketplace-admin-success" role="status">{notice}</div>}
      {loading && <div className="admin-loading-inline"><LoaderCircle className="spin" size={17} /> Carregando dados da loja...</div>}

      {(compact || section === "overview") && (
        <div>
          <div className="marketplace-admin-stats">
            <article className="marketplace-admin-stat" style={{ animationDelay: "0ms" }}>
              <i><ShoppingBag size={16} /></i><small>ITENS PUBLICADOS</small>
              <strong>{summary?.active_kits ?? 0}</strong><span>disponíveis na loja</span>
            </article>
            <article className="marketplace-admin-stat" style={{ animationDelay: "60ms" }}>
              <i><ReceiptText size={16} /></i><small>PEDIDOS RECEBIDOS</small>
              <strong>{summary?.total_orders ?? 0}</strong><span>{summary?.today_orders ?? 0} recebidos hoje</span>
            </article>
            <article className="marketplace-admin-stat" style={{ animationDelay: "120ms" }}>
              <i><CircleAlert size={16} /></i><small>AGUARDANDO CONTATO</small>
              <strong>{summary?.pending_orders ?? 0}</strong><span>pedidos aguardando WhatsApp</span>
            </article>
            <article className="marketplace-admin-stat" style={{ animationDelay: "180ms" }}>
              <i><Check size={16} /></i><small>VALOR EM PEDIDOS</small>
              <strong>{currency(summary?.order_value ?? 0)}</strong><span>pedidos não cancelados</span>
            </article>
          </div>
          {dashboard && (
            <section className="marketplace-dashboard">
              <div className="marketplace-admin-toolbar marketplace-dashboard-heading">
                <div>
                  <h2>Desempenho da loja</h2>
                  <p>Vendas confirmadas, gastos registrados e atividade dos clientes.</p>
                </div>
                {dashboard.totals.unlinked_orders > 0 && (
                  <button
                    className="marketplace-dashboard-unlinked"
                    type="button"
                    onClick={() => compact ? onOpenStore?.() : setSection("orders")}
                  >
                    {dashboard.totals.unlinked_orders} {dashboard.totals.unlinked_orders === 1 ? "pedido sem cliente" : "pedidos sem cliente"}
                    {!compact && <ArrowRight size={13} />}
                  </button>
                )}
              </div>
              <div className="marketplace-dashboard-stats">
                <article>
                  <span>VENDAS CONFIRMADAS</span>
                  <strong>{currency(dashboard.totals.confirmed_sales)}</strong>
                  <small>{dashboard.totals.confirmed_orders} pedidos confirmados</small>
                </article>
                <article>
                  <span>GASTOS REGISTRADOS</span>
                  <strong>{currency(dashboard.totals.purchase_expenses)}</strong>
                  <small>compras de frutas e insumos</small>
                </article>
                <article>
                  <span>AGUARDANDO CONFIRMAÇÃO</span>
                  <strong>{dashboard.totals.pending_orders}</strong>
                  <small>pedidos ainda pendentes</small>
                </article>
                <article>
                  <span>CLIENTES CADASTRADOS</span>
                  <strong>{dashboard.totals.customer_count}</strong>
                  <small>contas não administrativas</small>
                </article>
              </div>
              <div className="marketplace-dashboard-grid">
                <section className="marketplace-dashboard-panel">
                  <div className="marketplace-dashboard-panel-heading">
                    <div><h3>Vendas e gastos</h3><p>Últimos seis meses</p></div>
                    <div className="marketplace-dashboard-legend">
                      <span><i className="sales" />Vendas</span>
                      <span><i className="expenses" />Gastos</span>
                    </div>
                  </div>
                  <div className="marketplace-dashboard-chart" role="img" aria-label="Vendas e gastos mensais nos últimos seis meses">
                    {dashboard.months.map((month) => {
                      const highestValue = Math.max(
                        1,
                        ...dashboard.months.flatMap((item) => [item.sales, item.expenses]),
                      );
                      const salesHeight = month.sales > 0 ? Math.max(4, month.sales / highestValue * 100) : 0;
                      const expensesHeight = month.expenses > 0 ? Math.max(4, month.expenses / highestValue * 100) : 0;
                      const monthDate = new Date(`${month.month}-01T12:00:00`);
                      const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "short" })
                        .format(monthDate)
                        .replace(".", "");
                      return (
                        <div className="marketplace-dashboard-month" key={month.month}>
                          <div className="marketplace-dashboard-bars">
                            <span
                              className="sales"
                              style={{ height: `${salesHeight}%` }}
                              title={`Vendas: ${currency(month.sales)}`}
                            />
                            <span
                              className="expenses"
                              style={{ height: `${expensesHeight}%` }}
                              title={`Gastos: ${currency(month.expenses)}`}
                            />
                          </div>
                          <small>{monthLabel}</small>
                        </div>
                      );
                    })}
                  </div>
                </section>
                <section className="marketplace-dashboard-panel">
                  <div className="marketplace-dashboard-panel-heading">
                    <div><h3>Produtos mais vendidos</h3><p>Por quantidade em pedidos confirmados</p></div>
                  </div>
                  {dashboard.top_products.length ? (
                    <div className="marketplace-dashboard-list">
                      {dashboard.top_products.map((product, index) => (
                        <article key={`${product.name}-${index}`}>
                          <span className="marketplace-dashboard-rank">{index + 1}</span>
                          <div><strong>{product.name}</strong><small>{product.orders_count} pedidos · {currency(product.revenue)}</small></div>
                          <b>{formatQuantity(product.units_sold)}</b>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="marketplace-dashboard-empty">Os produtos mais vendidos aparecerão após a confirmação dos primeiros pedidos.</div>
                  )}
                </section>
              </div>
              <section className="marketplace-dashboard-panel marketplace-dashboard-activity">
                <div className="marketplace-dashboard-panel-heading">
                  <div><h3>Clientes há mais tempo sem comprar</h3><p>Mostra a última compra confirmada ou indica quem ainda não comprou.</p></div>
                </div>
                {dashboard.customer_activity.length ? (
                  <div className="marketplace-admin-table-wrap">
                    <table className="marketplace-admin-table marketplace-dashboard-customer-table">
                      <thead><tr><th>Cliente</th><th>Última compra</th><th>Tempo sem comprar</th><th>Pedidos</th></tr></thead>
                      <tbody>
                        {dashboard.customer_activity.slice(0, 8).map((customer) => (
                          <tr key={customer.user_id}>
                            <td><strong>{customer.full_name || customer.email || "Cliente Kit Feira"}</strong><small>{customer.email}</small></td>
                            <td>{customer.last_purchase_at ? shortDateTime(customer.last_purchase_at) : "Nunca comprou"}</td>
                            <td>{customer.days_since_purchase === null ? "—" : `${customer.days_since_purchase} ${customer.days_since_purchase === 1 ? "dia" : "dias"}`}</td>
                            <td>{customer.orders_count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="marketplace-dashboard-empty">Os clientes cadastrados aparecerão aqui após a primeira compra.</div>
                )}
              </section>
            </section>
          )}
          <div className="marketplace-admin-toolbar">
            <div><h2>Pedidos recentes</h2><p>Os pedidos ficam registrados antes da confirmação pelo WhatsApp.</p></div>
            <button
              type="button"
              className="admin-link-button"
              onClick={() => compact ? onOpenStore?.() : setSection("orders")}
            >
              {compact ? "Abrir gestão da loja" : "Ver pedidos"} <ArrowRight size={14} />
            </button>
          </div>
          {recentOrders.length ? (
            <div className="marketplace-admin-table-wrap">
              <table className="marketplace-admin-table">
                <thead><tr><th>Pedido</th><th>Cliente</th><th>Data</th><th>Valor</th><th>Status</th></tr></thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td><strong>#{order.id.slice(0, 8).toUpperCase()}</strong></td>
                      <td>{order.customer_name}</td>
                      <td>{shortDateTime(order.created_at)}</td>
                      <td><strong>{currency(order.total)}</strong></td>
                      <td>{orderStatusLabels[order.status]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : !loading ? (
            <div className="marketplace-admin-empty">Seus primeiros pedidos aparecerão aqui assim que os clientes finalizarem o checkout.</div>
          ) : null}
          {!compact && (
            <div className="marketplace-admin-overview-note">
              <TrendingDown size={16} />
              <span>As compras de frutas e outros insumos são registradas separadamente, sem controle de estoque.</span>
              <button type="button" onClick={() => setSection("costs")}>Registrar custo <ArrowRight size={14} /></button>
            </div>
          )}
        </div>
      )}

      {section === "kits" && (
        <div>
          {isProductEditorOpen ? (
            <form className="marketplace-kit-editor marketplace-product-form" onSubmit={(event) => void saveKit(event)}>
              <div className="marketplace-product-step">
                <span className="marketplace-product-step-label">ETAPA 1 · TIPO DE ITEM</span>
                <h2>O que você vai vender?</h2>
                <p>Escolha um kit pronto ou cadastre um produto para a feira avulsa.</p>
                <div className="marketplace-product-type-choices" role="group" aria-label="Tipo de item">
                  <button
                    className={kitForm.product_type === "kit" ? "marketplace-product-type-button selected" : "marketplace-product-type-button"}
                    type="button"
                    aria-pressed={kitForm.product_type === "kit"}
                    onClick={() => {
                      updateKitForm("product_type", "kit");
                      updateKitForm("sale_unit", "kit");
                    }}
                  >
                    <ShoppingBag size={21} />
                    <span><strong>Kit pronto</strong><small>Um conjunto de produtos com preço fechado.</small></span>
                  </button>
                  <button
                    className={kitForm.product_type === "loose" ? "marketplace-product-type-button selected" : "marketplace-product-type-button"}
                    type="button"
                    aria-pressed={kitForm.product_type === "loose"}
                    onClick={() => {
                      updateKitForm("product_type", "loose");
                      updateKitForm("sale_unit", "kg");
                      updateKitForm("is_featured", false);
                    }}
                  >
                    <Plus size={21} />
                    <span><strong>Produto avulso</strong><small>Um item vendido por quilo, unidade ou pacote.</small></span>
                  </button>
                </div>
              </div>

              <div className="marketplace-product-step">
                <span className="marketplace-product-step-label">ETAPA 2 · INFORMAÇÕES</span>
                <h2>Conte os detalhes</h2>
                <p>Essas informações ajudam o cliente a escolher o que levar.</p>
                <div className="marketplace-kit-fields">
                  <label className="marketplace-kit-field">
                    {kitForm.product_type === "kit" ? "Nome do kit *" : "Nome do produto *"}
                    <input value={kitForm.name} onChange={(event) => updateKitForm("name", event.target.value)} maxLength={120} placeholder={kitForm.product_type === "kit" ? "Ex.: Kit Tropical" : "Ex.: Banana prata"} required />
                  </label>
                  <label className="marketplace-kit-field">
                    {kitForm.product_type === "kit" ? "Preço do kit (R$) *" : `Preço por ${kitForm.sale_unit} (R$) *`}
                    <input type="number" min="0" step="0.01" value={kitForm.price} onChange={(event) => updateKitForm("price", event.target.value)} placeholder="0,00" required />
                    {kitForm.product_type === "loose" && <small className="marketplace-product-field-help">O preço será calculado pela quantidade escolhida pelo cliente.</small>}
                  </label>
                  <label className="marketplace-kit-field full">
                    Descrição *
                    <textarea value={kitForm.description} onChange={(event) => updateKitForm("description", event.target.value)} maxLength={700} placeholder={kitForm.product_type === "kit" ? "Conte o que torna este kit especial." : "Descreva este produto."} required />
                  </label>
                  {kitForm.product_type === "kit" ? (
                    <label className="marketplace-kit-field full">
                      O que vem no kit
                      <textarea value={kitForm.contents} onChange={(event) => updateKitForm("contents", event.target.value)} maxLength={700} placeholder="Ex.: banana, laranja, maçã e frutas da estação." />
                    </label>
                  ) : (
                    <label className="marketplace-kit-field">
                      Unidade de venda *
                      <select value={kitForm.sale_unit} onChange={(event) => updateKitForm("sale_unit", event.target.value)}>
                        <option value="kg">Quilo (kg)</option>
                        <option value="unidade">Unidade</option>
                        <option value="dúzia">Dúzia</option>
                        <option value="bandeja">Bandeja</option>
                        <option value="maço">Maço</option>
                      </select>
                    </label>
                  )}
                  <div className="marketplace-kit-field full">
                    Foto do produto <span className="marketplace-product-optional">(opcional)</span>
                    <label className="marketplace-kit-image">
                      <input type="file" accept="image/*" capture="environment" onChange={(event) => setKitImage(event.target.files?.[0] ?? null)} />
                      {kitImage ? (
                        <><ImagePlus size={20} /><span><strong>{kitImage.name}</strong><small>Clique para escolher outra foto</small></span></>
                      ) : editingKitId && kits.find((kit) => kit.id === editingKitId)?.image_url ? (
                        <><img src={kits.find((kit) => kit.id === editingKitId)?.image_url ?? ""} alt="" /><span><strong>Foto atual</strong><small>Troque pela foto do celular · vertical 4:5 recomendada · JPG, PNG ou WEBP até 5 MB</small></span></>
                      ) : (
                        <><ImagePlus size={20} /><span><strong>Adicionar foto do celular</strong><small>Vertical 4:5 recomendada · JPG, PNG ou WEBP · até 5 MB</small></span></>
                      )}
                    </label>
                  </div>
                </div>
              </div>

              <details className="marketplace-product-advanced">
                <summary>Opções avançadas</summary>
                <label className="marketplace-kit-field">
                  Ordem de exibição
                  <input type="number" step="1" value={kitForm.display_order} onChange={(event) => updateKitForm("display_order", event.target.value)} />
                </label>
              </details>

              <div className="marketplace-product-publish">
                <div><strong>Disponibilidade na loja</strong><small>Você pode ocultar este item sem perder o histórico de pedidos.</small></div>
                <label><input type="checkbox" checked={kitForm.is_active} onChange={(event) => updateKitForm("is_active", event.target.checked)} /> Publicar na loja</label>
                {kitForm.product_type === "kit" && <label><input type="checkbox" checked={kitForm.is_featured} onChange={(event) => updateKitForm("is_featured", event.target.checked)} /> Destacar como mais pedido</label>}
              </div>

              <div className="marketplace-kit-editor-actions">
                <button className="admin-secondary-button" type="button" onClick={cancelKitEdit}>Cancelar</button>
                <button className="button button-dark" type="submit" disabled={saving}>
                  {saving ? <><LoaderCircle className="spin" size={15} /> Salvando...</> : <>{editingKitId ? "Salvar alterações" : "Publicar produto"} <ArrowRight size={15} /></>}
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="marketplace-admin-toolbar">
                <div><h2>Produtos e kits cadastrados</h2><p>Ocultar um produto mantém seu histórico de pedidos.</p></div>
              </div>
              <label className="marketplace-admin-search"><Search size={15} aria-hidden="true" /><input type="search" value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Buscar produto ou kit" aria-label="Buscar produtos" /></label>
              {visibleKits.length ? (
                <div className="marketplace-admin-table-wrap">
                  <table className="marketplace-admin-table">
                    <thead><tr><th>Produto</th><th>Tipo</th><th>Valor</th><th>Ordem</th><th>Status</th><th>Ações</th></tr></thead>
                    <tbody>
                      {visibleKits.map((kit) => (
                        <tr key={kit.id}>
                          <td>
                            {kit.image_url && <img src={kit.image_url} alt="" />}
                            <strong>{kit.name}</strong>
                            {kit.is_featured && <small>Em destaque</small>}
                          </td>
                          <td>{kit.product_type === "kit" ? "Kit pronto" : `Avulso · ${kit.sale_unit}`}</td>
                          <td>{currency(kit.price)}{kit.product_type === "loose" ? ` / ${kit.sale_unit}` : ""}</td>
                          <td>{kit.display_order}</td>
                          <td>{kit.is_active ? "Publicado" : "Oculto"}</td>
                          <td>
                            <div className="marketplace-product-actions">
                              <button className="icon-button" type="button" onClick={() => editKit(kit)} aria-label={`Editar ${kit.name}`} disabled={deletingKitId === kit.id}><Pencil size={14} /></button>
                              <button className="admin-secondary-button" type="button" onClick={() => void toggleKit(kit)} disabled={deletingKitId === kit.id}>{kit.is_active ? "Ocultar" : "Publicar"}</button>
                              <button
                                className="icon-button icon-button-danger"
                                type="button"
                                onClick={() => void deleteKit(kit)}
                                aria-label={`Excluir ${kit.name}`}
                                title={`Excluir ${kit.name}`}
                                disabled={deletingKitId !== null}
                              >
                                {deletingKitId === kit.id ? <LoaderCircle className="spin" size={14} /> : <Trash2 size={14} />}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : !loading ? (
                <div className="marketplace-admin-empty marketplace-product-empty">
                  <span>Seus produtos e kits aparecerão aqui após o cadastro.</span>
                  <button className="button button-dark" type="button" onClick={startNewProduct}><Plus size={15} /> Cadastrar o primeiro item</button>
                </div>
              ) : null}
            </>
          )}
        </div>
      )}

      {section === "orders" && (
        <div>
          <div className="marketplace-admin-toolbar">
            <div><h2>Pedidos da loja</h2><p>Edite o pedido inteiro, localize por cliente e acompanhe o status.</p></div>
          </div>
          <label className="marketplace-admin-search"><Search size={15} aria-hidden="true" /><input type="search" value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} placeholder="Buscar número, cliente, endereço ou produto" aria-label="Buscar pedidos" /></label>
          {customersError && <div className="marketplace-admin-error"><CircleAlert size={15} /> {customersError}</div>}
          {visibleOrders.length ? (
            <div className="marketplace-admin-table-wrap">
              <table className="marketplace-admin-table">
                <thead><tr><th>Pedido / itens</th><th>Cliente / entrega</th><th>Pagamento</th><th>Data</th><th>Total</th><th>Status</th></tr></thead>
                <tbody>
                  {visibleOrders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong>#{order.id.slice(0, 8).toUpperCase()}</strong>
                        <small>{order.items.map((item) => `${formatQuantity(item.quantity)} ${item.unit_label} · ${item.kit_name}`).join(", ")}</small>
                        <div className="marketplace-product-actions"><button className="admin-secondary-button marketplace-order-edit" type="button" onClick={() => openOrderEditor(order)} disabled={savingOrderId === order.id}><Pencil size={13} /> Editar pedido</button><button className="icon-button icon-button-danger" type="button" onClick={() => void deleteMarketplaceOrder(order)} disabled={savingOrderId === order.id} aria-label={`Excluir pedido ${order.id.slice(0, 8)}`}><Trash2 size={14} /></button></div>
                      </td>
                      <td>
                        <strong>{order.customer_name}</strong>
                        <small>{order.phone}</small>
                        <details className="marketplace-order-details">
                          <summary>Ver endereço</summary>
                          <span>{order.delivery_address}, {order.address_number}</span>
                          {order.complement && <span>{order.complement}</span>}
                          <span>{order.neighborhood} · {order.city}{order.postal_code ? ` · CEP ${order.postal_code}` : ""}</span>
                        </details>
                        <label className="marketplace-order-customer-link">
                          Vincular conta
                          <select
                            value={order.customer_id ?? ""}
                            disabled={customersLoading || Boolean(customersError) || savingOrderId === order.id}
                            onChange={(event) => void linkOrderCustomer(order, event.target.value)}
                            aria-label={`Vincular cliente ao pedido ${order.id.slice(0, 8)}`}
                          >
                            <option value="">Sem vínculo</option>
                            {order.customer_id && !customers.some((customer) => customer.user_id === order.customer_id) && (
                              <option value={order.customer_id}>Perfil não localizado</option>
                            )}
                            {customers.map((customer) => (
                              <option value={customer.user_id} key={customer.user_id}>
                                {customer.full_name || customer.email || "Cliente Kit Feira"}
                              </option>
                            ))}
                          </select>
                          {savingOrderId === order.id && <small>Salvando vínculo...</small>}
                        </label>
                      </td>
                      <td>{paymentLabels[order.payment_method] ?? order.payment_method}</td>
                      <td>{shortDateTime(order.created_at)}</td>
                      <td><strong>{currency(order.total)}</strong>{order.discount_amount > 0 && <small className="order-discount-note">Cupom {order.coupon_code} · −{currency(order.discount_amount)}</small>}</td>
                      <td>
                        <select
                          value={order.status}
                          disabled={savingOrderId === order.id}
                          onChange={(event) => void updateOrderStatus(order, event.target.value as MarketplaceOrder["status"])}
                          aria-label={`Status do pedido ${order.id.slice(0, 8)}`}
                        >
                          {orderStatuses.map((status) => <option value={status} key={status}>{orderStatusLabels[status]}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : !loading ? (
            <div className="marketplace-admin-empty">Nenhum pedido recebido ainda. Os novos pedidos aparecerão aqui.</div>
          ) : null}
        </div>
      )}

      {section === "customers" && (
        <div>
          <div className="marketplace-admin-toolbar">
            <div><h2>Clientes Kit Feira</h2><p>Contas cadastradas, contato e histórico de compras.</p></div>
            <div className="marketplace-product-actions"><a className="admin-secondary-button" href={`${appPath("login")}?mode=signup`} target="_blank" rel="noreferrer"><Plus size={13} /> Cadastrar conta</a><button type="button" className="admin-link-button" onClick={() => setCustomerReload((current) => current + 1)}>Atualizar lista <ArrowRight size={14} /></button></div>
          </div>
          <div className="customer-crm-stats">
            <article><Users size={17} /><span>Clientes cadastrados</span><strong>{customers.length}</strong></article>
            <article><ReceiptText size={17} /><span>Pedidos vinculados</span><strong>{customers.reduce((total, customer) => total + customer.order_count, 0)}</strong></article>
            <article><TrendingUp size={17} /><span>Valor não cancelado</span><strong>{currency(customers.reduce((total, customer) => total + customer.purchase_total, 0))}</strong></article>
          </div>
          <label className="customer-crm-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={customerSearch}
              onChange={(event) => setCustomerSearch(event.target.value)}
              placeholder="Buscar por nome, e-mail ou telefone"
              aria-label="Buscar clientes"
            />
          </label>
          {customersError && <div className="marketplace-admin-error"><CircleAlert size={15} /> {customersError}</div>}
          {customersLoading ? (
            <div className="admin-loading-inline"><LoaderCircle className="spin" size={17} /> Carregando clientes...</div>
          ) : visibleCustomers.length ? (
            <div className="marketplace-admin-table-wrap">
              <table className="marketplace-admin-table customer-crm-table">
                <thead><tr><th>Cliente</th><th>Contato</th><th>Cadastro</th><th>Pedidos</th><th>Total não cancelado</th><th>Último pedido</th><th>Ações</th></tr></thead>
                <tbody>
                  {visibleCustomers.map((customer) => (
                    <tr key={customer.user_id}>
                      <td><strong>{customer.full_name || "Cliente Kit Feira"}</strong></td>
                      <td>
                        <a href={`mailto:${customer.email}`}>{customer.email}</a>
                        {customer.phone && (
                          <a className="customer-crm-whatsapp" href={`https://wa.me/${phoneDigits(customer.phone)}`} target="_blank" rel="noreferrer">
                            WhatsApp · {customer.phone}
                          </a>
                        )}
                      </td>
                      <td>{shortDateTime(customer.created_at)}</td>
                      <td><strong>{customer.order_count}</strong></td>
                      <td><strong>{currency(customer.purchase_total)}</strong></td>
                      <td>{customer.last_order_at ? shortDateTime(customer.last_order_at) : "Ainda sem pedidos"}</td>
                      <td><div className="marketplace-product-actions"><button className="admin-secondary-button" type="button" onClick={() => { setEditingCustomer(customer); setCustomerNameDraft(customer.full_name); setCustomerPhoneDraft(customer.phone); setCustomersError(""); }}><Pencil size={12} /> Editar</button><button className="admin-secondary-button benefit-button" type="button" onClick={() => startCouponForCustomer(customer.user_id)}><TicketPercent size={12} /> Dar desconto</button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="marketplace-admin-empty">
              {customerSearch.trim()
                ? `Nenhum cliente encontrado para "${customerSearch.trim()}".`
                : "Os clientes que criarem uma conta aparecerão aqui, junto ao histórico de compras."}
            </div>
          )}
        </div>
      )}

      {section === "suppliers" && (
        <div>
          <div className="marketplace-admin-toolbar"><div><h2>Fornecedores</h2><p>Cadastre contatos e categorias para encontrar seus parceiros de compra.</p></div><span className="supplier-count">{suppliers.length} cadastrados</span></div>
          <form className="marketplace-announcement-form supplier-editor" onSubmit={(event) => void saveSupplier(event)}>
            <div className="marketplace-announcement-form-heading"><i><ShoppingBag size={16} /></i><div><strong>{editingSupplierId ? "Editar fornecedor" : "Novo fornecedor"}</strong><small>Nome e canais de contato ficam organizados nesta lista.</small></div></div>
            <div className="supplier-form-grid">
              <label>Empresa / fornecedor *<input value={supplierForm.name} onChange={(event) => setSupplierForm({ ...supplierForm, name: event.target.value })} maxLength={120} required /></label>
              <label>Contato<input value={supplierForm.contact_name} onChange={(event) => setSupplierForm({ ...supplierForm, contact_name: event.target.value })} maxLength={120} /></label>
              <label>Telefone<input type="tel" value={supplierForm.phone} onChange={(event) => setSupplierForm({ ...supplierForm, phone: event.target.value })} maxLength={30} /></label>
              <label>E-mail<input type="email" value={supplierForm.email} onChange={(event) => setSupplierForm({ ...supplierForm, email: event.target.value })} maxLength={254} /></label>
              <label>Categorias / produtos<input value={supplierForm.categories} onChange={(event) => setSupplierForm({ ...supplierForm, categories: event.target.value })} maxLength={300} placeholder="Frutas, embalagens..." /></label>
              <label>Observações<input value={supplierForm.notes} onChange={(event) => setSupplierForm({ ...supplierForm, notes: event.target.value })} /></label>
            </div>
            <div className="supplier-form-footer"><label><input type="checkbox" checked={supplierForm.is_active} onChange={(event) => setSupplierForm({ ...supplierForm, is_active: event.target.checked })} /> Ativo</label><div>{editingSupplierId && <button type="button" className="admin-secondary-button" onClick={() => { setEditingSupplierId(null); setSupplierForm({ name: "", contact_name: "", phone: "", email: "", categories: "", notes: "", is_active: true }); }}>Cancelar</button>}<button className="button button-dark" type="submit" disabled={savingSupplier}>{savingSupplier ? "Salvando..." : editingSupplierId ? "Salvar fornecedor" : "Cadastrar fornecedor"}</button></div></div>
            {supplierError && <div className="marketplace-admin-error" role="alert"><CircleAlert size={15} /> {supplierError}</div>}
          </form>
          {suppliers.length ? <div className="marketplace-admin-table-wrap"><table className="marketplace-admin-table supplier-table"><thead><tr><th>Fornecedor</th><th>Contato</th><th>Categorias</th><th>Status</th><th>Ações</th></tr></thead><tbody>{suppliers.map((supplier) => <tr key={supplier.id}><td><strong>{supplier.name}</strong><small>{supplier.notes || "Sem observações"}</small></td><td>{supplier.contact_name && <strong>{supplier.contact_name}</strong>}{supplier.phone && <small>{supplier.phone}</small>}{supplier.email && <a href={`mailto:${supplier.email}`}>{supplier.email}</a>}</td><td>{supplier.categories || "—"}</td><td>{supplier.is_active ? "Ativo" : "Inativo"}</td><td><div className="marketplace-product-actions"><button className="admin-secondary-button" type="button" onClick={() => { setEditingSupplierId(supplier.id); setSupplierForm({ name: supplier.name, contact_name: supplier.contact_name, phone: supplier.phone, email: supplier.email, categories: supplier.categories, notes: supplier.notes, is_active: supplier.is_active }); }}><Pencil size={12} /> Editar</button><button className="icon-button icon-button-danger" type="button" onClick={() => void deleteSupplier(supplier)} aria-label={`Excluir ${supplier.name}`}><Trash2 size={14} /></button></div></td></tr>)}</tbody></table></div> : <div className="marketplace-admin-empty">Os fornecedores cadastrados aparecerão aqui.</div>}
        </div>
      )}

      {section === "users" && (
        <div>
          <div className="marketplace-admin-toolbar"><div><h2>Usuários e acessos</h2><p>Pesquise contas, atualize cadastro, altere permissões ou remova usuários.</p></div><a className="admin-secondary-button" href={`${appPath("login")}?mode=signup`} target="_blank" rel="noreferrer"><Plus size={13} /> Novo usuário</a></div>
          <label className="marketplace-admin-search"><Search size={15} aria-hidden="true" /><input type="search" value={userSearch} onChange={(event) => setUserSearch(event.target.value)} placeholder="Buscar por nome, e-mail, telefone ou perfil" aria-label="Buscar usuários" /><span>{visibleDirectoryUsers.length} de {directoryUsers.length}</span></label>
          {customersError && <div className="marketplace-admin-error"><CircleAlert size={15} /> {customersError}</div>}
          {directoryLoading ? <div className="admin-loading-inline"><LoaderCircle className="spin" size={17} /> Carregando usuários...</div> : visibleDirectoryUsers.length ? <div className="marketplace-admin-table-wrap"><table className="marketplace-admin-table supplier-table"><thead><tr><th>Usuário</th><th>Contato</th><th>Cadastro</th><th>Perfil</th><th>Ações</th></tr></thead><tbody>{visibleDirectoryUsers.map((user) => <tr key={user.user_id}><td><strong>{user.full_name || "Sem nome informado"}</strong><small>{user.user_id}</small></td><td><a href={`mailto:${user.email}`}>{user.email}</a>{user.phone && <small>{user.phone}</small>}</td><td>{shortDateTime(user.created_at)}</td><td><span className={user.is_admin ? "user-role-badge admin" : "user-role-badge"}>{user.is_admin ? "Administrador" : "Cliente"}</span></td><td><div className="marketplace-product-actions"><button className="admin-secondary-button" type="button" onClick={() => { setEditingCustomer({ user_id: user.user_id, email: user.email, full_name: user.full_name, phone: user.phone, created_at: user.created_at, order_count: 0, purchase_total: 0, last_order_at: null }); setCustomerNameDraft(user.full_name); setCustomerPhoneDraft(user.phone); setCustomersError(""); }}><Pencil size={12} /> Editar</button><button className="admin-secondary-button" type="button" onClick={() => void setUserRole(user, !user.is_admin)}>{user.is_admin ? "Remover acesso" : "Tornar administrador"}</button><button className="icon-button icon-button-danger" type="button" aria-label={`Excluir usuário ${user.email}`} onClick={() => void deleteDirectoryUser(user)}><Trash2 size={14} /></button></div></td></tr>)}</tbody></table></div> : !customersError ? <div className="marketplace-admin-empty">{userSearch ? `Nenhum usuário encontrado para “${userSearch}”.` : "As contas cadastradas aparecerão aqui."}</div> : null}
        </div>
      )}

      {section === "coupons" && (
        <div className="coupon-admin">
          <div className="marketplace-admin-toolbar"><div><h2>Cupons e benefícios</h2><p>Crie descontos gerais ou exclusivos para um cliente. O cupom é validado no fechamento do pedido.</p></div><span className="supplier-count">{coupons.length} cupons</span></div>
          <form className="marketplace-announcement-form coupon-form" onSubmit={(event) => void saveCoupon(event)}>
            <div className="marketplace-announcement-form-heading"><i><TicketPercent size={16} /></i><div><strong>{editingCouponId ? "Editar cupom" : "Novo benefício"}</strong><small>Use um código simples para o cliente informar no pedido.</small></div></div>
            <div className="coupon-form-grid">
              <label>Código do cupom *<input value={couponForm.code} onChange={(event) => setCouponForm({ ...couponForm, code: event.target.value.toUpperCase().replace(/\s+/g, "-") })} maxLength={32} placeholder="BEMVINDO10" required /></label>
              <label>Beneficiário<select value={couponForm.customer_id ?? ""} onChange={(event) => setCouponForm({ ...couponForm, customer_id: event.target.value || null })}><option value="">Todos os clientes</option>{directoryUsers.filter((user) => !user.is_admin).map((customer) => <option value={customer.user_id} key={customer.user_id}>{customer.full_name || customer.email || customer.phone}</option>)}</select></label>
              <label>Tipo de desconto<select value={couponForm.discount_type} onChange={(event) => setCouponForm({ ...couponForm, discount_type: event.target.value as CouponForm["discount_type"] })}><option value="percent">Percentual (%)</option><option value="fixed">Valor fixo (R$)</option></select></label>
              <label>Desconto *<input type="number" min="0.01" max={couponForm.discount_type === "percent" ? 100 : undefined} step="0.01" value={couponForm.discount_value} onChange={(event) => setCouponForm({ ...couponForm, discount_value: Number(event.target.value) })} required /></label>
              <label>Pedido mínimo (R$)<input type="number" min="0" step="0.01" value={couponForm.minimum_order} onChange={(event) => setCouponForm({ ...couponForm, minimum_order: Number(event.target.value) })} /></label>
              <label>Limite do desconto (R$)<input type="number" min="0" step="0.01" value={couponForm.max_discount ?? ""} onChange={(event) => setCouponForm({ ...couponForm, max_discount: event.target.value ? Number(event.target.value) : null })} placeholder="Sem limite" /></label>
              <label>Válido a partir de *<input type="datetime-local" value={couponForm.starts_at} onChange={(event) => setCouponForm({ ...couponForm, starts_at: event.target.value })} required /></label>
              <label>Válido até<input type="datetime-local" value={couponForm.expires_at ?? ""} onChange={(event) => setCouponForm({ ...couponForm, expires_at: event.target.value || null })} /></label>
              <label>Usos totais<input type="number" min="1" step="1" value={couponForm.max_redemptions ?? ""} onChange={(event) => setCouponForm({ ...couponForm, max_redemptions: event.target.value ? Number(event.target.value) : null })} placeholder="Sem limite" /></label>
              <label>Usos por cliente<input type="number" min="1" step="1" value={couponForm.per_customer_limit} onChange={(event) => setCouponForm({ ...couponForm, per_customer_limit: Number(event.target.value) })} required /></label>
              <label className="coupon-description-field">Descrição<input value={couponForm.description} onChange={(event) => setCouponForm({ ...couponForm, description: event.target.value })} maxLength={240} placeholder="Ex.: Obrigado pela sua primeira compra" /></label>
            </div>
            <div className="supplier-form-footer"><label><input type="checkbox" checked={couponForm.is_active} onChange={(event) => setCouponForm({ ...couponForm, is_active: event.target.checked })} /> Cupom ativo</label><div>{editingCouponId && <button type="button" className="admin-secondary-button" onClick={() => { setEditingCouponId(null); setCouponForm(emptyCouponForm()); }}>Cancelar</button>}<button className="button button-dark" type="submit" disabled={couponSaving}>{couponSaving ? "Salvando..." : editingCouponId ? "Salvar cupom" : "Criar cupom"}</button></div></div>
            {couponError && <div className="marketplace-admin-error" role="alert"><CircleAlert size={15} /> {couponError}</div>}
          </form>
          <label className="marketplace-admin-search"><Search size={15} aria-hidden="true" /><input type="search" value={couponSearch} onChange={(event) => setCouponSearch(event.target.value)} placeholder="Buscar por código, cliente ou descrição" aria-label="Buscar cupons" /><span>{visibleCoupons.length} de {coupons.length}</span></label>
          {visibleCoupons.length ? (
            <div className="marketplace-admin-table-wrap">
              <table className="marketplace-admin-table coupon-table">
                <thead><tr><th>Cupom</th><th>Beneficiário</th><th>Desconto</th><th>Validade</th><th>Utilizações</th><th>Status</th><th>Ações</th></tr></thead>
                <tbody>{visibleCoupons.map((coupon) => {
                  const owner = directoryUsers.find((customer) => customer.user_id === coupon.customer_id);
                  const discountLabel = coupon.discount_type === "percent" ? `${coupon.discount_value}%` : currency(coupon.discount_value);
                  const whatsappMessage = `Olá${owner?.full_name ? ` ${owner.full_name.split(" ")[0]}` : ""}! Você recebeu um benefício do Kit Feira: use o cupom ${coupon.code} para ganhar ${discountLabel} de desconto${coupon.expires_at ? ` até ${displayDate(coupon.expires_at)}` : ""}.`;
                  return (
                    <tr key={coupon.id}>
                      <td><strong className="coupon-code">{coupon.code}</strong><small>{coupon.description || "Sem descrição"}</small></td>
                      <td>{owner ? owner.full_name || owner.email || owner.phone : coupon.customer_id ? "Cliente removido" : "Todos os clientes"}</td>
                      <td><strong>{discountLabel}</strong><small>Mínimo {currency(coupon.minimum_order)}{coupon.max_discount != null ? ` · máximo ${currency(coupon.max_discount)}` : ""}</small></td>
                      <td>{displayDate(coupon.starts_at)}{coupon.expires_at ? <small>até {displayDate(coupon.expires_at)}</small> : <small>Sem vencimento</small>}</td>
                      <td>{coupon.redemption_count}{coupon.max_redemptions != null ? ` / ${coupon.max_redemptions}` : ""}</td>
                      <td><span className={coupon.is_active ? "coupon-status active" : "coupon-status"}>{coupon.is_active ? "Ativo" : "Pausado"}</span></td>
                      <td><div className="marketplace-product-actions">
                        {owner?.phone && <a className="admin-secondary-button benefit-button" href={`https://wa.me/${phoneDigits(owner.phone)}?text=${encodeURIComponent(whatsappMessage)}`} target="_blank" rel="noreferrer"><MessageCircle size={12} /> Enviar</a>}
                        <button className="admin-secondary-button" type="button" onClick={() => editCoupon(coupon)}><Pencil size={12} /> Editar</button>
                        <button className="icon-button icon-button-danger" type="button" onClick={() => void deleteCoupon(coupon)} aria-label={`Excluir cupom ${coupon.code}`}><Trash2 size={14} /></button>
                      </div></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          ) : !couponError ? <div className="marketplace-admin-empty">{couponSearch ? "Nenhum cupom encontrado." : "Seus cupons e benefícios aparecerão aqui."}</div> : null}
        </div>
      )}

      {section === "announcements" && (
        <div>
          <div className="marketplace-admin-toolbar">
            <div>
              <h2>Recados da feira</h2>
              <p>Crie chamadas de preço e novidades que aparecem animadas na loja.</p>
            </div>
          </div>
          <form className="marketplace-announcement-form" onSubmit={(event) => void saveAnnouncement(event)}>
            <div className="marketplace-announcement-form-heading">
              <i><Megaphone size={17} /></i>
              <div><strong>Novo recado</strong><small>Ex.: “Olha a laranja!” ou “Caiu, caiu o preço da maçã!”</small></div>
            </div>
            <div className="marketplace-announcement-fields">
              <label>
                Frase da feira *
                <input
                  value={announcementForm.message}
                  onChange={(event) => updateAnnouncementForm("message", event.target.value)}
                  maxLength={180}
                  placeholder="Caiu, caiu o preço da maçã!"
                  required
                />
              </label>
              <label>
                Preço (opcional)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={announcementForm.price}
                  onChange={(event) => updateAnnouncementForm("price", event.target.value)}
                  placeholder="0,00"
                />
              </label>
              <label>
                Unidade
                <input
                  value={announcementForm.unit}
                  onChange={(event) => updateAnnouncementForm("unit", event.target.value)}
                  maxLength={24}
                  placeholder="kg, unidade..."
                />
              </label>
            </div>
            <div className="marketplace-announcement-preview" aria-live="polite">
              <span>PRÉVIA NA LOJA</span>
              <strong>{announcementForm.message.trim() || "Olha a laranja!"}</strong>
              {announcementForm.price.trim() && Number.isFinite(Number(announcementForm.price)) && Number(announcementForm.price) >= 0 && (
                <b>{currency(Number(announcementForm.price))}{announcementForm.unit.trim() ? ` / ${announcementForm.unit.trim()}` : ""}</b>
              )}
            </div>
            {announcementError && <div className="marketplace-admin-error" role="alert"><CircleAlert size={15} /> {announcementError}</div>}
            <button className="button button-dark marketplace-announcement-submit" type="submit" disabled={announcementSaving}>
              {announcementSaving ? <><LoaderCircle className="spin" size={15} /> Publicando...</> : <>Publicar recado <ArrowRight size={15} /></>}
            </button>
          </form>

          <div className="marketplace-admin-toolbar">
            <div><h2>Recados cadastrados</h2><p>Recados ativos aparecem no canto da tela da loja; os ocultos ficam guardados aqui.</p></div>
            <button type="button" className="admin-link-button" onClick={() => setAnnouncementReload((current) => current + 1)}>
              Atualizar lista <ArrowRight size={14} />
            </button>
          </div>
          {announcementLoading ? (
            <div className="admin-loading-inline"><LoaderCircle className="spin" size={17} /> Carregando recados...</div>
          ) : announcements.length ? (
            <div className="marketplace-announcement-list">
              {announcements.map((announcement) => (
                <article className={announcement.is_active ? "marketplace-announcement-row active" : "marketplace-announcement-row"} key={announcement.id}>
                  <i><Megaphone size={16} /></i>
                  <div>
                    <strong>{announcement.message}</strong>
                    {announcement.price !== null && <small>{currency(announcement.price)}{announcement.unit ? ` / ${announcement.unit}` : ""}</small>}
                  </div>
                  <span className="marketplace-announcement-status">{announcement.is_active ? "Publicado" : "Oculto"}</span>
                  <button type="button" className="admin-secondary-button" onClick={() => void toggleAnnouncement(announcement)}>
                    {announcement.is_active ? "Ocultar" : "Publicar"}
                  </button>
                </article>
              ))}
            </div>
          ) : !announcementError ? (
            <div className="marketplace-admin-empty">Seus recados de preço e novidades aparecerão aqui depois de publicados.</div>
          ) : null}
        </div>
      )}

      {section === "wheel" && (
        <div>
          <div className="marketplace-admin-toolbar">
            <div><h2>Prêmios da roleta</h2><p>Clientes com login podem girar uma vez para cada pedido realizado. O peso define a chance relativa de cada prêmio.</p></div>
          </div>
          <form className="marketplace-announcement-form" onSubmit={(event) => void addWheelPrize(event)}>
            <div className="marketplace-announcement-fields">
              <label>Prêmio *<input value={wheelPrizeLabel} onChange={(event) => setWheelPrizeLabel(event.target.value)} maxLength={100} placeholder="Ex.: 5% de desconto" required /></label>
              <label>Peso (chance relativa)<input type="number" min="1" max="10000" step="1" value={wheelPrizeWeight} onChange={(event) => setWheelPrizeWeight(event.target.value)} required /></label>
            </div>
            <button className="button button-dark marketplace-announcement-submit" type="submit">Adicionar prêmio <Plus size={15} /></button>
          </form>
          {wheelPrizes.length ? (
            <div className="marketplace-announcement-list">
              {wheelPrizes.map((prize) => (
                <article className="marketplace-announcement-row active" key={prize.id}>
                  <i><ShoppingBag size={16} /></i><div><strong>{prize.label}</strong><small>Peso {prize.weight}</small></div>
                  <button type="button" className="admin-secondary-button" onClick={() => void removeWheelPrize(prize.id)}>Remover</button>
                </article>
              ))}
            </div>
          ) : <div className="marketplace-admin-empty">Cadastre pelo menos um prêmio para liberar a roleta.</div>}
        </div>
      )}

      {section === "costs" && (
        <div>
          <div className="marketplace-admin-stats">
            <article className="marketplace-admin-stat">
              <i><ReceiptText size={16} /></i><small>COMPRAS REGISTRADAS</small>
              <strong>{costs.length}</strong><span>últimos registros</span>
            </article>
            <article className="marketplace-admin-stat">
              <i><TrendingDown size={16} /></i><small>TOTAL REGISTRADO</small>
              <strong>{currency(summary?.total_purchase_cost ?? 0)}</strong><span>todos os custos de compra</span>
            </article>
          </div>
          <form className="market-cost-form" onSubmit={(event) => void saveCost(event)}>
            <h2>Registrar compra de insumos</h2>
            <p>Informe quantidade, unidade e valor total. O sistema compara automaticamente o preço por unidade com o registro anterior do mesmo item.</p>
            <div className="market-cost-fields">
              <label className="market-cost-field">
                Produto / insumo *
                <input value={costForm.itemName} onChange={(event) => updateCostForm("itemName", event.target.value)} maxLength={120} placeholder="Ex.: Laranja" required />
              </label>
              <label className="market-cost-field">
                Quantidade *
                <input type="number" min="0.001" step="0.001" value={costForm.quantity} onChange={(event) => updateCostForm("quantity", event.target.value)} required />
              </label>
              <label className="market-cost-field">
                Unidade *
                <input value={costForm.unit} onChange={(event) => updateCostForm("unit", event.target.value)} maxLength={24} placeholder="kg, caixa, unidade..." required />
              </label>
              <label className="market-cost-field">
                Total pago (R$) *
                <input type="number" min="0" step="0.01" value={costForm.totalCost} onChange={(event) => updateCostForm("totalCost", event.target.value)} required />
              </label>
              <label className="market-cost-field">
                Data da compra *
                <input type="date" value={costForm.purchasedOn} onChange={(event) => updateCostForm("purchasedOn", event.target.value)} required />
              </label>
              <label className="market-cost-field full">
                Observação (opcional)
                <input value={costForm.notes} onChange={(event) => updateCostForm("notes", event.target.value)} maxLength={500} placeholder="Fornecedor, qualidade, feira..." />
              </label>
            </div>
            <div className="market-cost-submit">
              <button className="button button-dark" type="submit" disabled={saving}>
                {saving ? <><LoaderCircle className="spin" size={15} /> Registrando...</> : <>Registrar e comparar <ArrowRight size={15} /></>}
              </button>
            </div>
          </form>

          <div className="marketplace-admin-toolbar">
            <div><h2>Histórico de custos</h2><p>Itens iguais são comparados pela unidade registrada.</p></div>
          </div>
          {costs.length ? (
            <div className="marketplace-admin-table-wrap">
              <table className="marketplace-admin-table">
                <thead><tr><th>Data</th><th>Item</th><th>Quantidade</th><th>Total pago</th><th>Preço por unidade</th><th>Observações</th></tr></thead>
                <tbody>
                  {costs.map((cost) => (
                    <tr key={cost.id}>
                      <td>{displayDate(cost.purchased_on)}</td>
                      <td><strong>{cost.item_name}</strong></td>
                      <td>{cost.quantity} {cost.unit}</td>
                      <td>{currency(cost.total_cost)}</td>
                      <td><strong>{currency(cost.unit_cost)} / {cost.unit}</strong></td>
                      <td>{cost.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : !loading ? (
            <div className="marketplace-admin-empty">O histórico de custos aparecerá aqui após o primeiro registro.</div>
          ) : null}
        </div>
      )}

      {editingCustomer && (
        <div className="market-cost-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingCustomer(null); }}>
          <form className="market-cost-modal customer-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="customer-edit-title" onSubmit={(event) => { event.preventDefault(); void saveCustomerProfile(editingCustomer, customerNameDraft, customerPhoneDraft); }}>
            <h2 id="customer-edit-title">Editar {section === "users" ? "usuário" : "cliente"}</h2>
            <p>Atualize o nome e telefone que aparecem no cadastro da conta.</p>
            <label>Nome<input maxLength={120} value={customerNameDraft} onChange={(event) => setCustomerNameDraft(event.target.value)} /></label>
            <label>Telefone<input type="tel" inputMode="numeric" value={customerPhoneDraft} onChange={(event) => setCustomerPhoneDraft(event.target.value)} /></label>
            {customersError && <div className="marketplace-admin-error" role="alert"><CircleAlert size={15} /> {customersError}</div>}
            <div className="market-order-editor-actions"><button className="admin-secondary-button" type="button" onClick={() => setEditingCustomer(null)}>Cancelar</button><button className="button button-dark" type="submit"><Check size={14} /> Salvar cadastro</button></div>
          </form>
        </div>
      )}

      {editingOrder && orderDraft && (
        <div className="market-cost-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingOrderId) { setEditingOrder(null); setOrderDraft(null); } }}>
          <form className="market-order-editor" onSubmit={(event) => void saveOrderEdit(event)} role="dialog" aria-modal="true" aria-labelledby="market-order-editor-title">
            <div className="market-order-editor-heading"><div><span className="admin-kicker">GESTÃO DA LOJA · PEDIDOS</span><h2 id="market-order-editor-title">Editar pedido #{editingOrder.id.slice(0, 8).toUpperCase()}</h2><p>Altere cliente, entrega, pagamento, data, status e todos os itens. O total é recalculado ao salvar.</p></div><button type="button" className="icon-button" aria-label="Fechar edição" disabled={Boolean(savingOrderId)} onClick={() => { setEditingOrder(null); setOrderDraft(null); }}><X size={17} /></button></div>
            <div className="market-order-editor-grid">
              <label>Nome do cliente<input required minLength={3} maxLength={120} value={orderDraft.customer_name} onChange={(event) => setOrderDraft({ ...orderDraft, customer_name: event.target.value })} /></label>
              <label>Telefone<input required inputMode="tel" value={orderDraft.phone} onChange={(event) => setOrderDraft({ ...orderDraft, phone: event.target.value })} /></label>
              <label>Rua / endereço<input required value={orderDraft.delivery_address} onChange={(event) => setOrderDraft({ ...orderDraft, delivery_address: event.target.value })} /></label>
              <label>Número<input required value={orderDraft.address_number} onChange={(event) => setOrderDraft({ ...orderDraft, address_number: event.target.value })} /></label>
              <label>Bairro<input required value={orderDraft.neighborhood} onChange={(event) => setOrderDraft({ ...orderDraft, neighborhood: event.target.value })} /></label>
              <label>Cidade<input required value={orderDraft.city} onChange={(event) => setOrderDraft({ ...orderDraft, city: event.target.value })} /></label>
              <label>Complemento<input value={orderDraft.complement} onChange={(event) => setOrderDraft({ ...orderDraft, complement: event.target.value })} /></label>
              <label>CEP<input inputMode="numeric" maxLength={9} value={orderDraft.postal_code} onChange={(event) => setOrderDraft({ ...orderDraft, postal_code: event.target.value })} /></label>
              <label>Pagamento<select value={orderDraft.payment_method} onChange={(event) => setOrderDraft({ ...orderDraft, payment_method: event.target.value })}><option value="pix">Pix</option><option value="cash_on_delivery">Dinheiro na entrega</option><option value="card_on_delivery">Cartão na entrega</option></select></label>
              <label>Status<select value={orderDraft.status} onChange={(event) => setOrderDraft({ ...orderDraft, status: event.target.value as MarketplaceOrder["status"] })}>{orderStatuses.map((status) => <option value={status} key={status}>{orderStatusLabels[status]}</option>)}</select></label>
              <label>Data do pedido<input type="datetime-local" required value={orderDraft.created_at} onChange={(event) => setOrderDraft({ ...orderDraft, created_at: event.target.value })} /></label>
              <label>Conta vinculada<select value={orderDraft.customer_id} onChange={(event) => setOrderDraft({ ...orderDraft, customer_id: event.target.value })}><option value="">Sem vínculo</option>{customers.map((customer) => <option key={customer.user_id} value={customer.user_id}>{customer.full_name || customer.email || customer.phone}</option>)}</select></label>
            </div>
            <div className="market-order-items-editor-heading"><div><strong>Itens do pedido</strong><small>Atualize nomes, quantidades, unidades e preços unitários.</small></div><button className="admin-secondary-button" type="button" onClick={() => setOrderDraft({ ...orderDraft, items: [...orderDraft.items, { kit_id: null, kit_name: "", quantity: "1", unit_label: "unidade", unit_price: "0" }] })}><Plus size={13} /> Adicionar item</button></div>
            <div className="market-order-items-editor">{orderDraft.items.map((item, index) => <div className="market-order-item-edit-row" key={`${editingOrder.id}-${index}`}><label>Item<input required value={item.kit_name} onChange={(event) => setOrderDraft({ ...orderDraft, items: orderDraft.items.map((line, lineIndex) => lineIndex === index ? { ...line, kit_name: event.target.value, kit_id: null } : line) })} /></label><label>Qtd.<input type="number" min="0.001" max="20" step="0.001" required value={item.quantity} onChange={(event) => setOrderDraft({ ...orderDraft, items: orderDraft.items.map((line, lineIndex) => lineIndex === index ? { ...line, quantity: event.target.value } : line) })} /></label><label>Unidade<input required maxLength={20} value={item.unit_label} onChange={(event) => setOrderDraft({ ...orderDraft, items: orderDraft.items.map((line, lineIndex) => lineIndex === index ? { ...line, unit_label: event.target.value } : line) })} /></label><label>Preço unitário<input type="number" min="0" step="0.01" required value={item.unit_price} onChange={(event) => setOrderDraft({ ...orderDraft, items: orderDraft.items.map((line, lineIndex) => lineIndex === index ? { ...line, unit_price: event.target.value } : line) })} /></label><button type="button" className="icon-button market-order-remove-item" aria-label={`Remover ${item.kit_name || "item"}`} disabled={orderDraft.items.length === 1} onClick={() => setOrderDraft({ ...orderDraft, items: orderDraft.items.filter((_, lineIndex) => lineIndex !== index) })}><Trash2 size={14} /></button></div>)}</div>
            <div className="market-order-editor-total"><span>Novo total do pedido</span><strong>{currency(orderDraft.items.reduce((total, item) => total + Math.round((Number(item.quantity) || 0) * (Number(item.unit_price.replace(",", ".")) || 0) * 100) / 100, 0))}</strong></div>
            {error && <div className="marketplace-admin-error" role="alert"><CircleAlert size={15} /> {error}</div>}
            <div className="market-order-editor-actions"><button className="admin-secondary-button" type="button" disabled={Boolean(savingOrderId)} onClick={() => { setEditingOrder(null); setOrderDraft(null); }}>Cancelar</button><button className="button button-dark" type="submit" disabled={Boolean(savingOrderId)}>{savingOrderId === editingOrder.id ? <><LoaderCircle className="spin" size={15} /> Salvando...</> : <><Check size={15} /> Salvar pedido</>}</button></div>
          </form>
        </div>
      )}

      {costComparison && (
        <div className="market-cost-modal-backdrop">
          <section
            className={`market-cost-modal ${costAlertType}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cost-comparison-title"
          >
            <span className="market-cost-modal-icon">
              {costAlertType === "increase" ? <TrendingUp size={22} /> : costAlertType === "saving" ? <TrendingDown size={22} /> : costAlertType === "same" ? <ArrowDownRight size={22} /> : <Check size={22} />}
            </span>
            <h2 id="cost-comparison-title">
              {costAlertType === "increase"
                ? "O preço aumentou"
                : costAlertType === "saving"
                  ? "Teve economia"
                  : costAlertType === "same"
                    ? "O preço se manteve"
                    : "Primeiro preço registrado"}
            </h2>
            <p>
              {costAlertType === "first"
                ? `Registramos ${costComparison.item_name}. Na próxima compra da mesma unidade, vamos comparar o valor automaticamente.`
                : `${costComparison.item_name}: ${currency(costComparison.unit_cost)} por ${costComparison.unit}.`}
            </p>
            {costComparison.previous_unit_cost !== null && costComparison.difference !== null && (
              <div className="market-cost-comparison">
                Antes: <strong>{currency(costComparison.previous_unit_cost)} / {costComparison.unit}</strong>
                <br />
                Agora: <strong>{currency(costComparison.unit_cost)} / {costComparison.unit}</strong>
                <br />
                Variação: <strong>{costComparison.difference > 0 ? "+" : ""}{currency(costComparison.difference)} / {costComparison.unit}</strong>
                {costComparison.difference_percent !== null && (
                  <> ({costComparison.difference_percent > 0 ? "+" : ""}{costComparison.difference_percent}%)</>
                )}
              </div>
            )}
            <button type="button" onClick={() => setCostComparison(null)}>Entendi</button>
          </section>
        </div>
      )}
    </section>
  );
}
