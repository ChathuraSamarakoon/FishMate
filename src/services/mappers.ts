import { apiConfiguration } from '@/services/api';
import type {
  CustomerCategory,
  FishListing,
  FishermanActivity,
  FishermanDashboardSummary,
  FishermanInquiryItem,
  FishermanInquiryStatus,
  FishermanOrder,
  FishermanOrderStatus,
  FishermanPaymentTransaction,
  FishermanProfile,
  FishingTrip,
  PaymentMethodType,
  PaymentStatusType,
  TripCatchRecord,
  TripExpenseRecord,
  TripSaleRecord,
} from '@/types';
import type { CustomerProfileSnapshot } from '@/services/authService';
import type { OrderStatus, PaymentMethod, PaymentStatus, ShopOrder } from '@/utils/orderUtils';
import type { AvatarTheme } from '@/utils/customerProfileUtils';
import {
  defaultShopImages,
  resolveFishImage,
  resolveFishermanAvatar,
  resolveShopImage,
} from '@/utils/mediaFallbacks';

function toNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function formatRelativeTime(iso?: string | null): string {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function mapFishTypeToCategory(raw: any): CustomerCategory {
  return {
    id: String(raw?.slug ?? raw?.id ?? 'all'),
    label: String(raw?.name ?? 'Seafood'),
    icon: String(raw?.icon ?? '🐟'),
  };
}

export function mapListing(raw: any): FishListing {
  const origin = apiConfiguration.origin;
  const images = Array.isArray(raw?.images) ? raw.images : [];
  const primary = images.find((img: any) => img?.is_primary) ?? images[0];
  const primaryUrl = primary?.url ?? (primary?.image_path ? `/storage/${primary.image_path}` : null);
  const availableKg = toNumber(raw?.available_kg, 0);
  const name = String(raw?.name ?? 'Fresh Fish');
  const category = String(raw?.category ?? raw?.fish_type?.name ?? 'Ocean Fish');

  return {
    id: String(raw?.id ?? ''),
    name,
    category,
    shortDescription: String(raw?.short_description ?? raw?.description ?? ''),
    description: String(raw?.description ?? raw?.short_description ?? ''),
    price: toNumber(raw?.price, 0),
    unit: String(raw?.unit ?? '/kg'),
    weightLabel: `${availableKg} kg available`,
    availableKg,
    stockLabel: String(raw?.stock_label ?? (availableKg > 0 ? 'Ready stock' : 'Unavailable')),
    freshness: String(raw?.freshness ?? ''),
    rating: toNumber(raw?.rating, 0),
    reviewCount: toNumber(raw?.review_count, 0),
    location: String(raw?.location ?? ''),
    deliveryEta: String(raw?.delivery_eta ?? ''),
    distance: String(raw?.distance ?? ''),
    image: resolveFishImage(primaryUrl, `${name} ${category}`, origin),
    sellerId: String(raw?.fisherman_id ?? raw?.fisherman?.id ?? ''),
    tags: Array.isArray(raw?.tags) ? raw.tags.map(String) : [],
    galleryImages: images.length > 0
      ? images.map((img: any) =>
          resolveFishImage(
            img?.url ?? (img?.image_path ? `/storage/${img.image_path}` : null),
            name,
            origin,
          ),
        )
      : undefined,
    listingDate: raw?.listing_date ? String(raw.listing_date).slice(0, 10) : undefined,
    sellingLocation: raw?.selling_location ? String(raw.selling_location) : undefined,
  };
}

export function mapFishermanUser(raw: any): FishermanProfile {
  const origin = apiConfiguration.origin;
  const fp = raw?.fisherman_profile ?? raw ?? {};
  const profileImages = Array.isArray(raw?.profile_images) ? raw.profile_images : [];
  const avatarRec = profileImages.find((img: any) => img?.type === 'avatar');
  const avatarUrl =
    raw?.avatar_url ??
    (avatarRec?.image_path ? `/storage/${avatarRec.image_path}` : null);

  const shopImageRecs = Array.isArray(raw?.shop_images)
    ? raw.shop_images
    : profileImages.filter((img: any) => img?.type === 'shop');

  const shopImages = shopImageRecs.length > 0
    ? shopImageRecs.map((img: any, idx: number) =>
        resolveShopImage(
          img?.url ?? (img?.image_path ? `/storage/${img.image_path}` : null),
          idx,
          origin,
        ),
      )
    : defaultShopImages;

  const userId = String(raw?.id ?? fp?.user_id ?? '');
  const joinedRaw = fp?.joined_at ?? raw?.created_at;
  const joined = joinedRaw
    ? new Date(joinedRaw).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : 'Member';

  return {
    id: userId,
    name: String(raw?.full_name ?? raw?.name ?? 'Fisherman'),
    title: String(fp?.title ?? 'Fisherman'),
    village: String(fp?.village ?? ''),
    contactNumber: String(fp?.contact_number ?? raw?.phone ?? ''),
    bio: String(fp?.bio ?? ''),
    deliveryRadius: String(fp?.delivery_radius ?? `${toNumber(fp?.max_distance_km, 15)} km radius`),
    joined,
    responseTime: String(fp?.response_time ?? ''),
    rating: toNumber(fp?.rating, 0),
    completedOrders: toNumber(fp?.completed_orders, 0),
    avatar: resolveFishermanAvatar(avatarUrl, userId, origin),
    shopImages,
    specialties: Array.isArray(fp?.specialties) ? fp.specialties.map(String) : [],
    boatName: fp?.boat_name ? String(fp.boat_name) : undefined,
    registrationNumber: fp?.registration_number ? String(fp.registration_number) : undefined,
    stallAddress: fp?.stall_address ? String(fp.stall_address) : undefined,
    harborMooring: fp?.harbor_mooring ? String(fp.harbor_mooring) : undefined,
    operatingHours: fp?.operating_hours ? String(fp.operating_hours) : undefined,
    deliveryAvailable: fp?.delivery_available !== undefined ? Boolean(fp.delivery_available) : true,
    maxDistanceKm: toNumber(fp?.max_distance_km, 15),
    deliveryFee: toNumber(fp?.delivery_fee, 350),
    freeDeliveryThreshold: fp?.free_delivery_threshold ? toNumber(fp.free_delivery_threshold) : undefined,
    deliveryTowns: Array.isArray(fp?.delivery_towns) ? fp.delivery_towns.map(String) : [],
  };
}

export function mapFishermanOwnProfile(raw: any): FishermanProfile {
  return mapFishermanUser({
    id: raw?.user_id ?? raw?.id,
    full_name: raw?.name ?? raw?.full_name,
    phone: raw?.phone,
    avatar_url: raw?.avatar_url,
    shop_images: raw?.shop_images,
    fisherman_profile: raw,
  });
}

export function mapCustomerProfile(raw: any): CustomerProfileSnapshot {
  return {
    role: 'customer',
    fullName: String(raw?.full_name ?? ''),
    phone: String(raw?.phone ?? ''),
    email: String(raw?.email ?? ''),
    city: String(raw?.city ?? ''),
    address: String(raw?.address ?? ''),
    avatarTheme: (raw?.avatar_theme ?? 'aqua') as AvatarTheme,
  };
}

function normalizeCustomerOrderStatus(status: string): OrderStatus {
  const s = (status || 'placed').toLowerCase();
  if (s === 'pending') return 'placed';
  if (s === 'ready' || s === 'dispatched') return 'out_for_delivery';
  if (s === 'completed') return 'delivered';
  if (
    s === 'awaiting_payment' ||
    s === 'placed' ||
    s === 'confirmed' ||
    s === 'preparing' ||
    s === 'out_for_delivery' ||
    s === 'delivered' ||
    s === 'cancelled'
  ) {
    return s;
  }
  return 'placed';
}

function normalizeCustomerPaymentStatus(status: string, method: PaymentMethod): PaymentStatus {
  const s = (status || '').toLowerCase();
  if (s === 'paid' || s === 'pending' || s === 'failed' || s === 'cod_due' || s === 'cod_completed') {
    return s;
  }
  if (s === 'processing') return 'pending';
  return method === 'cod' ? 'cod_due' : 'pending';
}

export function mapCustomerOrder(raw: any): ShopOrder {
  const method: PaymentMethod = raw?.payment_method === 'online' ? 'online' : 'cod';
  const items = Array.isArray(raw?.items)
    ? raw.items.map((item: any) => ({
        listingId: String(item?.fish_listing_id ?? ''),
        name: String(item?.fish_name_snapshot ?? item?.fish_name ?? 'Fish'),
        sellerId: String(raw?.fisherman_id ?? ''),
        kg: toNumber(item?.quantity_kg, 0.5),
        unitPrice: toNumber(item?.unit_price, 0),
        lineTotal: toNumber(item?.line_total, 0),
      }))
    : [];

  return {
    id: String(raw?.id ?? ''),
    orderNumber: String(raw?.order_number ?? `FM-${raw?.id ?? ''}`),
    sellerId: String(raw?.fisherman_id ?? ''),
    items,
    createdAt: String(raw?.created_at ?? new Date().toISOString()),
    customer: {
      fullName: String(raw?.customer_name ?? ''),
      phone: String(raw?.customer_phone ?? ''),
      city: String(raw?.delivery_city ?? ''),
      address: String(raw?.delivery_address ?? ''),
      notes: String(raw?.delivery_notes ?? ''),
    },
    subtotal: toNumber(raw?.subtotal, 0),
    deliveryFee: toNumber(raw?.delivery_fee, 0),
    total: toNumber(raw?.total_amount, 0),
    paymentMethod: method,
    paymentStatus: normalizeCustomerPaymentStatus(String(raw?.payment_status ?? ''), method),
    status: normalizeCustomerOrderStatus(String(raw?.status ?? 'placed')),
    latestPaymentId: raw?.payments?.[0]?.id ? String(raw.payments[0].id) : undefined,
  };
}

export function mapCustomerInquiry(raw: any) {
  const messages = Array.isArray(raw?.messages) ? raw.messages : [];
  const sellerReply = raw?.latest_reply
    ?? messages.find((m: any) => Number(m?.sender_id) === Number(raw?.fisherman_id))?.body
    ?? undefined;
  const rawStatus = String(raw?.status ?? 'pending').toLowerCase();
  const status: 'pending' | 'responded' | 'closed' =
    rawStatus === 'responded' ? 'responded' : rawStatus === 'closed' ? 'closed' : 'pending';

  return {
    id: String(raw?.id ?? ''),
    sellerId: String(raw?.fisherman_id ?? ''),
    listingId: raw?.fish_listing_id ? String(raw.fish_listing_id) : undefined,
    message: String(raw?.message ?? ''),
    requestedKg: raw?.requested_quantity_kg ? toNumber(raw.requested_quantity_kg) : undefined,
    createdAt: String(raw?.created_at ?? new Date().toISOString()),
    status,
    sellerReply: sellerReply ? String(sellerReply) : undefined,
  };
}

function normalizeFishermanOrderStatus(status: string): FishermanOrderStatus {
  const s = (status || 'pending').toLowerCase();
  if (s === 'placed' || s === 'awaiting_payment') return 'pending';
  if (s === 'out_for_delivery') return 'dispatched';
  if (
    s === 'pending' ||
    s === 'confirmed' ||
    s === 'preparing' ||
    s === 'ready' ||
    s === 'dispatched' ||
    s === 'delivered' ||
    s === 'completed' ||
    s === 'cancelled'
  ) {
    return s;
  }
  return 'pending';
}

export function mapFishermanOrder(raw: any): FishermanOrder {
  const rawMethod = String(raw?.payment_method ?? 'cod');
  const paymentMethod: FishermanOrder['paymentMethod'] =
    rawMethod === 'online'
      ? 'online_card'
      : rawMethod === 'bank_transfer'
      ? 'bank_transfer'
      : 'cash_on_delivery';

  const rawPayStatus = String(raw?.payment_status ?? 'pending');
  const paymentStatus: FishermanOrder['paymentStatus'] =
    rawPayStatus === 'paid' || rawPayStatus === 'cod_completed'
      ? 'paid'
      : rawPayStatus === 'refunded'
      ? 'refunded'
      : 'pending';

  return {
    id: String(raw?.id ?? ''),
    orderNumber: String(raw?.order_number ?? `FM-${raw?.id ?? ''}`),
    customerName: String(raw?.customer_name ?? raw?.customer?.full_name ?? 'Customer'),
    customerPhone: String(raw?.customer_phone ?? raw?.customer?.phone ?? ''),
    customerLocation: [raw?.delivery_address, raw?.delivery_city].filter(Boolean).join(', ') || '',
    items: Array.isArray(raw?.items)
      ? raw.items.map((item: any) => ({
          listingId: String(item?.fish_listing_id ?? ''),
          fishName: String(item?.fish_name_snapshot ?? 'Fish'),
          quantityKg: toNumber(item?.quantity_kg, 0.5),
          pricePerKg: toNumber(item?.unit_price, 0),
          totalPrice: toNumber(item?.line_total, 0),
        }))
      : [],
    totalAmount: toNumber(raw?.total_amount, 0),
    status: normalizeFishermanOrderStatus(String(raw?.status ?? 'pending')),
    createdAt: formatRelativeTime(raw?.created_at),
    deliveryTime: String(raw?.delivery_time ?? 'Today'),
    note: raw?.delivery_notes ? String(raw.delivery_notes) : undefined,
    subtotal: toNumber(raw?.subtotal, 0),
    deliveryFee: toNumber(raw?.delivery_fee, 0),
    paymentMethod,
    paymentStatus,
    deliveryRiderName: raw?.delivery_rider_name ?? raw?.delivery?.rider_name ?? undefined,
    deliveryRiderPhone: raw?.delivery_rider_phone ?? raw?.delivery?.rider_phone ?? undefined,
    rejectionReason: raw?.rejection_reason ?? undefined,
    transactionRef: raw?.payments?.[0]?.transaction_ref ?? undefined,
  };
}

export function mapFishermanPayment(raw: any): FishermanPaymentTransaction {
  const m = String(raw?.method ?? 'cod').toLowerCase();
  const method: PaymentMethodType =
    m === 'online' ? 'Online' : m === 'bank_transfer' ? 'Bank Transfer' : 'COD';
  const s = String(raw?.status ?? 'pending').toLowerCase();
  const status: PaymentStatusType =
    s === 'paid' || s === 'cod_completed'
      ? 'paid'
      : s === 'failed'
      ? 'failed'
      : s === 'refunded'
      ? 'refunded'
      : 'pending';

  return {
    id: String(raw?.id ?? ''),
    transactionRef: String(raw?.transaction_ref ?? `TXN-${raw?.id ?? ''}`),
    orderId: String(raw?.order_id ?? ''),
    orderNumber: String(raw?.order?.order_number ?? `FM-${raw?.order_id ?? ''}`),
    customerName: String(raw?.customer?.full_name ?? raw?.order?.customer_name ?? 'Customer'),
    customerPhone: raw?.customer?.phone ?? raw?.order?.customer_phone ?? undefined,
    method,
    amount: toNumber(raw?.amount, 0),
    status,
    transactionDate: raw?.paid_at
      ? String(raw.paid_at).slice(0, 16).replace('T', ' ')
      : String(raw?.created_at ?? '').slice(0, 16).replace('T', ' '),
    gatewayFee: toNumber(raw?.gateway_fee, 0),
    netPayout: toNumber(raw?.net_payout, toNumber(raw?.amount, 0)),
    paymentChannel: raw?.payment_channel ? String(raw.payment_channel) : undefined,
    cardLastFour: raw?.card_last_four ? String(raw.card_last_four) : undefined,
    notes: raw?.notes ? String(raw.notes) : undefined,
  };
}

export function mapFishermanInquiry(raw: any): FishermanInquiryItem {
  const rawStatus = String(raw?.status ?? 'pending').toLowerCase();
  const status: FishermanInquiryStatus =
    rawStatus === 'responded' ? 'responded' : rawStatus === 'closed' ? 'closed' : 'new';

  return {
    id: String(raw?.id ?? ''),
    customerName: String(raw?.customer?.full_name ?? 'Customer'),
    customerPhone: raw?.customer?.phone ? String(raw.customer.phone) : undefined,
    customerLocation: raw?.customer?.customer_profile?.city ?? undefined,
    listingId: raw?.fish_listing_id ? String(raw.fish_listing_id) : undefined,
    listingName: String(raw?.listing_name_snapshot ?? raw?.listing?.name ?? 'Direct Inquiry'),
    requestedQuantityKg: raw?.requested_quantity_kg ? toNumber(raw.requested_quantity_kg) : undefined,
    message: String(raw?.message ?? ''),
    timeAgo: formatRelativeTime(raw?.created_at),
    receivedDate: raw?.created_at ? String(raw.created_at).slice(0, 10) : undefined,
    unread: !raw?.is_read_by_fisherman && status === 'new',
    replied: status === 'responded',
    status,
    replyMessage: raw?.latest_reply ? String(raw.latest_reply) : undefined,
    repliedAt: raw?.replied_at ? formatRelativeTime(raw.replied_at) : undefined,
    closedAt: raw?.closed_at ? formatRelativeTime(raw.closed_at) : undefined,
  };
}

export function mapFishingTrip(raw: any): FishingTrip {
  const catches: TripCatchRecord[] = Array.isArray(raw?.catches)
    ? raw.catches.map((c: any) => ({
        id: String(c?.id ?? ''),
        species: String(c?.species ?? ''),
        weightKg: toNumber(c?.weight_kg, 0),
        grade: c?.grade ? String(c.grade) : undefined,
        storageMethod: c?.storage_method ? String(c.storage_method) : undefined,
        recordedAt: String(c?.recorded_at ?? ''),
        estimatedValue: toNumber(c?.estimated_value, 0),
      }))
    : [];

  const expensesList: TripExpenseRecord[] = Array.isArray(raw?.expenses)
    ? raw.expenses.map((e: any) => ({
        id: String(e?.id ?? ''),
        category: (e?.category ?? 'other') as TripExpenseRecord['category'],
        title: String(e?.title ?? ''),
        amount: toNumber(e?.amount, 0),
        receiptNote: e?.receipt_note ? String(e.receipt_note) : undefined,
        recordedAt: String(e?.recorded_at ?? ''),
      }))
    : [];

  const salesList: TripSaleRecord[] = Array.isArray(raw?.sales)
    ? raw.sales.map((s: any) => ({
        id: String(s?.id ?? ''),
        buyerName: String(s?.buyer_name ?? ''),
        buyerType: (s?.buyer_type ?? 'direct_consumer') as TripSaleRecord['buyerType'],
        speciesSold: String(s?.species_sold ?? ''),
        quantityKg: toNumber(s?.quantity_kg, 0),
        pricePerKg: toNumber(s?.price_per_kg, 0),
        totalAmount: toNumber(s?.total_amount, 0),
        paymentStatus: (s?.payment_status ?? 'paid_cash') as TripSaleRecord['paymentStatus'],
        recordedAt: String(s?.recorded_at ?? ''),
        sourceType: s?.source_type ?? 'harbor_direct',
        orderId: s?.order_id ? String(s.order_id) : undefined,
      }))
    : [];

  return {
    id: String(raw?.id ?? ''),
    tripNumber: String(raw?.trip_number ?? `TR-${raw?.id ?? ''}`),
    boatName: String(raw?.boat_name ?? 'Boat'),
    harbor: String(raw?.harbor ?? ''),
    departureDate: String(raw?.departure_at ?? raw?.trip_date ?? ''),
    returnDate: String(raw?.return_at ?? raw?.trip_date ?? ''),
    catchVolumeKg: toNumber(raw?.catch_volume_kg, 0),
    fuelCost: toNumber(raw?.fuel_cost, 0),
    iceBaitCost: toNumber(raw?.ice_bait_cost, 0),
    otherCost: toNumber(raw?.other_cost, 0),
    status: (raw?.status ?? 'planned') as FishingTrip['status'],
    revenue: toNumber(raw?.revenue, 0),
    profit: toNumber(raw?.profit, 0),
    nauticalMiles: raw?.nautical_miles ? toNumber(raw.nautical_miles) : undefined,
    targetSpecies: Array.isArray(raw?.target_species) ? raw.target_species.map(String) : [],
    crewCount: toNumber(raw?.crew_count, 1),
    isOvernight: Boolean(raw?.is_overnight),
    tripDate: raw?.trip_date ? String(raw.trip_date).slice(0, 10) : undefined,
    catches,
    expensesList,
    salesList,
  };
}

export function mapFishermanActivity(raw: any): FishermanActivity {
  return {
    id: String(raw?.id ?? ''),
    type: (raw?.type ?? 'order') as FishermanActivity['type'],
    title: String(raw?.title ?? ''),
    description: String(raw?.description ?? ''),
    timeAgo: formatRelativeTime(raw?.created_at),
    badge: raw?.badge ? String(raw.badge) : undefined,
  };
}

export function mapFishermanSummary(raw: any): FishermanDashboardSummary {
  return {
    activeListingsCount: toNumber(raw?.active_listings_count, 0),
    newInquiriesCount: toNumber(raw?.new_inquiries_count, 0),
    pendingOrdersCount: toNumber(raw?.pending_orders_count, 0),
    totalTripsCount: toNumber(raw?.total_trips_count, 0),
    monthlyRevenue: toNumber(raw?.monthly_revenue, 0),
    estimatedProfit: toNumber(raw?.estimated_profit, 0),
    revenueGrowthPercent: toNumber(raw?.revenue_growth_percent, 0),
    profitMarginPercent: toNumber(raw?.profit_margin_percent, 0),
    fuelCost: toNumber(raw?.fuel_cost, 0),
    iceBaitCost: toNumber(raw?.ice_bait_cost, 0),
    harborFee: toNumber(raw?.harbor_fee, 0),
  };
}
