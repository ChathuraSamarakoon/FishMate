import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, customerApi, marketplaceApi } from '@/services/api';
import { getSession, getToken } from '@/services/authService';
import {
  mapCustomerInquiry,
  mapCustomerOrder,
  mapFishTypeToCategory,
  mapFishermanUser,
  mapListing,
} from '@/services/mappers';
import type { CustomerCategory, FishListing, FishermanProfile } from '@/types';
import {
  toHalfKg,
  validateCheckout,
  type CartItem,
  type CheckoutDraft,
  type PaymentMethod,
  type ShopOrder,
} from '@/utils/orderUtils';

export type MarketplaceCartItem = CartItem;
export type InquiryStatus = 'pending' | 'responded' | 'closed';
export type CustomerInquiry = {
  id: string;
  sellerId: string;
  listingId?: string;
  message: string;
  requestedKg?: number;
  createdAt: string;
  status: InquiryStatus;
  sellerReply?: string;
};
export type NewInquiry = { sellerId: string; listingId?: string; message: string; requestedKg?: number };
type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

type CartTotals = { subtotal: number; deliveryFee: number; total: number };

type MarketplaceState = {
  fishListings: FishListing[];
  fishermen: FishermanProfile[];
  categories: CustomerCategory[];
  featuredListings: FishListing[];
  nearbyListings: FishListing[];
  cart: MarketplaceCartItem[];
  cartTotals: CartTotals;
  inquiries: CustomerInquiry[];
  orders: ShopOrder[];
  checkoutDraft: CheckoutDraft | null;
  loading: boolean;
  error: string | null;
  refreshMarketplace: () => Promise<void>;
  getListingById: (id?: string) => FishListing | undefined;
  getFishermanById: (id?: string) => FishermanProfile | undefined;
  getListingsBySellerId: (sellerId?: string) => FishListing[];
  setCheckoutDraft: (data: CheckoutDraft) => void;
  remainingStock: (listingId: string) => number;
  addToCart: (listingId: string, kg: number) => Promise<ActionResult>;
  updateCartQuantity: (listingId: string, kg: number) => Promise<ActionResult>;
  removeFromCart: (listingId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  placeOrder: (method: PaymentMethod) => Promise<ActionResult>;
  refreshOrderTracking: (orderId: string) => Promise<void>;
  createInquiry: (data: NewInquiry) => Promise<ActionResult>;
  changeInquiryStatus: (id: string, status: 'closed' | 'pending') => Promise<void>;
};

const defaultCategories: CustomerCategory[] = [
  { id: 'all', label: 'All', icon: '🐟' },
  { id: 'fish', label: 'Ocean Fish', icon: '🐠' },
  { id: 'shellfish', label: 'Shellfish', icon: '🦐' },
  { id: 'premium', label: 'Premium', icon: '⭐' },
];

const Context = createContext<MarketplaceState | null>(null);

function parseCartResponse(raw: any): { items: MarketplaceCartItem[]; totals: CartTotals } {
  const items: MarketplaceCartItem[] = Array.isArray(raw?.items)
    ? raw.items.map((entry: any) => ({
        id: String(entry?.id ?? ''),
        listingId: String(entry?.fish_listing_id ?? entry?.listing?.id ?? ''),
        kg: Number(entry?.quantity_kg ?? 0.5),
        unitPrice: Number(entry?.unit_price ?? entry?.listing?.price ?? 0),
        lineTotal: Number(entry?.line_total ?? 0),
      }))
    : [];

  return {
    items,
    totals: {
      subtotal: Number(raw?.subtotal ?? 0),
      deliveryFee: Number(raw?.delivery_fee ?? 0),
      total: Number(raw?.total ?? 0),
    },
  };
}

export function MarketplaceProvider({ children }: { children: ReactNode }) {
  const [fishListings, setFishListings] = useState<FishListing[]>([]);
  const [fishermen, setFishermen] = useState<FishermanProfile[]>([]);
  const [categories, setCategories] = useState<CustomerCategory[]>(defaultCategories);
  const [cart, setCart] = useState<MarketplaceCartItem[]>([]);
  const [cartTotals, setCartTotals] = useState<CartTotals>({ subtotal: 0, deliveryFee: 0, total: 0 });
  const [inquiries, setInquiries] = useState<CustomerInquiry[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [checkoutDraft, setCheckoutDraft] = useState<CheckoutDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshMarketplace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [typesRes, listingsRes, fishermenRes] = await Promise.all([
        marketplaceApi.getFishTypes(),
        marketplaceApi.getListings(),
        marketplaceApi.getFishermen(),
      ]);

      const mappedListings = Array.isArray(listingsRes) ? listingsRes.map(mapListing) : [];
      const mappedFishermen = Array.isArray(fishermenRes) ? fishermenRes.map(mapFishermanUser) : [];
      const mappedTypes = Array.isArray(typesRes) && typesRes.length > 0
        ? [{ id: 'all', label: 'All', icon: '🐟' }, ...typesRes.map(mapFishTypeToCategory)]
        : defaultCategories;

      setFishListings(mappedListings);
      setFishermen(mappedFishermen);
      setCategories(mappedTypes);

      const session = getSession();
      if (getToken() && session?.role === 'customer') {
        const [cartRes, ordersRes, inquiriesRes] = await Promise.all([
          customerApi.getCart().catch(() => null),
          customerApi.getOrders().catch(() => []),
          customerApi.getInquiries().catch(() => []),
        ]);
        if (cartRes) {
          const parsed = parseCartResponse(cartRes);
          setCart(parsed.items);
          setCartTotals(parsed.totals);
        }
        setOrders(Array.isArray(ordersRes) ? ordersRes.map(mapCustomerOrder) : []);
        setInquiries(Array.isArray(inquiriesRes) ? inquiriesRes.map(mapCustomerInquiry) : []);
      } else {
        setCart([]);
        setCartTotals({ subtotal: 0, deliveryFee: 0, total: 0 });
        setOrders([]);
        setInquiries([]);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load marketplace data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMarketplace();
  }, [refreshMarketplace]);

  const getListingById = useCallback(
    (id?: string) => (id ? fishListings.find((item) => item.id === String(id)) : undefined),
    [fishListings],
  );

  const getFishermanById = useCallback(
    (id?: string) => (id ? fishermen.find((item) => item.id === String(id)) : undefined),
    [fishermen],
  );

  const getListingsBySellerId = useCallback(
    (sellerId?: string) =>
      sellerId ? fishListings.filter((item) => item.sellerId === String(sellerId)) : [],
    [fishListings],
  );

  const remainingStock = useCallback(
    (listingId: string) => {
      const listing = fishListings.find((item) => item.id === String(listingId));
      return listing ? toHalfKg(Math.max(0, listing.availableKg)) : 0;
    },
    [fishListings],
  );

  const addToCart = useCallback(
    async (listingId: string, kg: number): Promise<ActionResult> => {
      if (!getToken() || getSession()?.role !== 'customer') {
        return { ok: false, error: 'Please log in with a customer account to add items to cart.' };
      }
      if (!Number.isFinite(kg) || kg < 0.5 || toHalfKg(kg) !== kg) {
        return { ok: false, error: 'Choose at least 0.5 kg in 0.5 kg steps.' };
      }
      try {
        const res = await customerApi.addCartItem(listingId, kg);
        const parsed = parseCartResponse(res);
        setCart(parsed.items);
        setCartTotals(parsed.totals);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof ApiError ? err.message : 'Could not add to cart.' };
      }
    },
    [],
  );

  const updateCartQuantity = useCallback(
    async (listingId: string, kg: number): Promise<ActionResult> => {
      const existing = cart.find((entry) => entry.listingId === String(listingId));
      if (!existing?.id) return { ok: false, error: 'This item is not in your cart.' };
      if (!Number.isFinite(kg) || kg < 0.5 || toHalfKg(kg) !== kg) {
        return { ok: false, error: 'Minimum order is 0.5 kg in 0.5 kg steps.' };
      }
      try {
        const res = await customerApi.updateCartItem(existing.id, kg);
        const parsed = parseCartResponse(res);
        setCart(parsed.items);
        setCartTotals(parsed.totals);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof ApiError ? err.message : 'Could not update cart.' };
      }
    },
    [cart],
  );

  const removeFromCart = useCallback(
    async (listingId: string) => {
      const existing = cart.find((entry) => entry.listingId === String(listingId));
      if (!existing?.id) return;
      try {
        const res = await customerApi.removeCartItem(existing.id);
        const parsed = parseCartResponse(res);
        setCart(parsed.items);
        setCartTotals(parsed.totals);
      } catch {
        // Ignore
      }
    },
    [cart],
  );

  const clearCart = useCallback(async () => {
    try {
      await customerApi.clearCart();
      setCart([]);
      setCartTotals({ subtotal: 0, deliveryFee: 0, total: 0 });
    } catch {
      // Ignore
    }
  }, []);

  const placeOrder = useCallback(
    async (method: PaymentMethod): Promise<ActionResult> => {
      if (!checkoutDraft) return { ok: false, error: 'Enter delivery details before continuing.' };
      const checkoutError = validateCheckout(checkoutDraft);
      if (checkoutError) return { ok: false, error: checkoutError };

      try {
        const rawOrder = await customerApi.createOrder({
          full_name: checkoutDraft.fullName,
          phone: checkoutDraft.phone,
          city: checkoutDraft.city,
          address: checkoutDraft.address,
          notes: checkoutDraft.notes || undefined,
          payment_method: method,
        });

        let mappedOrder = mapCustomerOrder(rawOrder);

        if (method === 'online') {
          const payment = await customerApi.initiatePayment(mappedOrder.id, {
            method: 'online',
            payment_channel: 'IPG Online Gateway',
          });
          mappedOrder = {
            ...mappedOrder,
            latestPaymentId: String(payment?.id ?? ''),
          };
        }

        setOrders((prev) => [mappedOrder, ...prev]);
        setCart([]);
        setCartTotals({ subtotal: 0, deliveryFee: 0, total: 0 });
        setCheckoutDraft(null);
        // Refresh listings to reflect updated stock
        marketplaceApi
          .getListings()
          .then((list) => setFishListings(Array.isArray(list) ? list.map(mapListing) : []))
          .catch(() => {});

        return { ok: true, id: mappedOrder.id };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof ApiError ? err.message : 'Unable to place order.',
        };
      }
    },
    [checkoutDraft],
  );

  const refreshOrderTracking = useCallback(async (orderId: string) => {
    try {
      const raw = await customerApi.getOrder(orderId);
      const mapped = mapCustomerOrder(raw);
      setOrders((prev) => prev.map((item) => (item.id === mapped.id ? mapped : item)));
    } catch {
      // Ignore
    }
  }, []);

  const createInquiry = useCallback(async (data: NewInquiry): Promise<ActionResult> => {
    if (!getToken() || getSession()?.role !== 'customer') {
      return { ok: false, error: 'Please log in with a customer account to send an inquiry.' };
    }
    try {
      const raw = await customerApi.createInquiry({
        fisherman_id: data.sellerId,
        fish_listing_id: data.listingId,
        requested_quantity_kg: data.requestedKg,
        message: data.message.trim(),
      });
      const mapped = mapCustomerInquiry(raw);
      setInquiries((prev) => [mapped, ...prev]);
      return { ok: true, id: mapped.id };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof ApiError ? err.message : 'Unable to send inquiry.',
      };
    }
  }, []);

  const changeInquiryStatus = useCallback(async (id: string, status: 'closed' | 'pending') => {
    try {
      const raw = await customerApi.updateInquiryStatus(id, status);
      const mapped = mapCustomerInquiry(raw);
      setInquiries((prev) => prev.map((entry) => (entry.id === String(id) ? mapped : entry)));
    } catch {
      // Ignore
    }
  }, []);

  const featuredListings = useMemo(() => fishListings.slice(0, 4), [fishListings]);
  const nearbyListings = useMemo(() => [...fishListings].reverse().slice(0, 4), [fishListings]);

  const state = useMemo(
    () => ({
      fishListings,
      fishermen,
      categories,
      featuredListings,
      nearbyListings,
      cart,
      cartTotals,
      inquiries,
      orders,
      checkoutDraft,
      loading,
      error,
      refreshMarketplace,
      getListingById,
      getFishermanById,
      getListingsBySellerId,
      setCheckoutDraft,
      remainingStock,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      placeOrder,
      refreshOrderTracking,
      createInquiry,
      changeInquiryStatus,
    }),
    [
      fishListings,
      fishermen,
      categories,
      featuredListings,
      nearbyListings,
      cart,
      cartTotals,
      inquiries,
      orders,
      checkoutDraft,
      loading,
      error,
      refreshMarketplace,
      getListingById,
      getFishermanById,
      getListingsBySellerId,
      remainingStock,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      placeOrder,
      refreshOrderTracking,
      createInquiry,
      changeInquiryStatus,
    ],
  );

  return <Context.Provider value={state}>{children}</Context.Provider>;
}

export function useMarketplace() {
  const value = useContext(Context);
  if (!value) throw new Error('useMarketplace must be used inside MarketplaceProvider');
  return value;
}
