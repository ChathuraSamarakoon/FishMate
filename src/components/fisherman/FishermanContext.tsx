import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, fishermanApi } from '@/services/api';
import { getSession, getToken } from '@/services/authService';
import {
  mapFishermanActivity,
  mapFishermanInquiry,
  mapFishermanOrder,
  mapFishermanOwnProfile,
  mapFishermanPayment,
  mapFishermanSummary,
  mapFishingTrip,
  mapListing,
} from '@/services/mappers';
import { defaultShopImages, resolveFishermanAvatar } from '@/utils/mediaFallbacks';
import type {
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
  PaymentStatusType,
  TripCatchRecord,
  TripExpenseRecord,
  TripSaleRecord,
} from '@/types';

type FishermanContextType = {
  profile: FishermanProfile;
  orders: FishermanOrder[];
  transactions: FishermanPaymentTransaction[];
  inquiries: FishermanInquiryItem[];
  trips: FishingTrip[];
  listings: FishListing[];
  activities: FishermanActivity[];
  summary: FishermanDashboardSummary;
  loading: boolean;
  error: string | null;
  refreshAll: () => Promise<void>;
  updateProfile: (updates: Partial<FishermanProfile>) => Promise<void>;
  addListing: (newListing: FishListing) => Promise<void>;
  updateListing: (listingId: string, updates: Partial<FishListing>) => Promise<void>;
  toggleListingStock: (listingId: string) => Promise<void>;
  addTrip: (newTrip: FishingTrip) => Promise<void>;
  updateTrip: (tripId: string, updates: Partial<FishingTrip>) => Promise<void>;
  addTripCatch: (tripId: string, record: TripCatchRecord) => Promise<void>;
  updateTripCatch: (tripId: string, catchId: string, updates: Partial<TripCatchRecord>) => Promise<void>;
  deleteTripCatch: (tripId: string, catchId: string) => Promise<void>;
  addTripExpense: (tripId: string, record: TripExpenseRecord) => Promise<void>;
  updateTripExpense: (tripId: string, expenseId: string, updates: Partial<TripExpenseRecord>) => Promise<void>;
  deleteTripExpense: (tripId: string, expenseId: string) => Promise<void>;
  addTripSale: (tripId: string, record: TripSaleRecord) => Promise<void>;
  updateTripSale: (tripId: string, saleId: string, updates: Partial<TripSaleRecord>) => Promise<void>;
  deleteTripSale: (tripId: string, saleId: string) => Promise<void>;
  updateOrderStatus: (orderId: string, nextStatus?: FishermanOrderStatus) => Promise<void>;
  updateOrder: (orderId: string, updates: Partial<FishermanOrder>) => Promise<void>;
  updateTransactionStatus: (transactionId: string, status: PaymentStatusType) => Promise<void>;
  replyInquiry: (inquiryId: string, replyText: string) => Promise<void>;
  closeInquiry: (inquiryId: string) => Promise<void>;
  updateInquiryStatus: (inquiryId: string, status: FishermanInquiryStatus) => Promise<void>;
  clearOrders: () => void;
  clearInquiries: () => void;
};

const emptyProfile: FishermanProfile = {
  id: '',
  name: 'Fisherman',
  title: 'Fisherman',
  village: '',
  contactNumber: '',
  bio: '',
  deliveryRadius: '',
  joined: '',
  responseTime: '',
  rating: 0,
  completedOrders: 0,
  avatar: resolveFishermanAvatar(null, 1),
  shopImages: defaultShopImages,
  specialties: [],
  deliveryAvailable: true,
  maxDistanceKm: 15,
  deliveryFee: 250,
  deliveryTowns: [],
};

const emptySummary: FishermanDashboardSummary = {
  activeListingsCount: 0,
  newInquiriesCount: 0,
  pendingOrdersCount: 0,
  totalTripsCount: 0,
  monthlyRevenue: 0,
  estimatedProfit: 0,
  revenueGrowthPercent: 0,
  profitMarginPercent: 0,
  fuelCost: 0,
  iceBaitCost: 0,
  harborFee: 0,
};

const FishermanContext = createContext<FishermanContextType | null>(null);

export function FishermanProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<FishermanProfile>(emptyProfile);
  const [orders, setOrders] = useState<FishermanOrder[]>([]);
  const [transactions, setTransactions] = useState<FishermanPaymentTransaction[]>([]);
  const [inquiries, setInquiries] = useState<FishermanInquiryItem[]>([]);
  const [trips, setTrips] = useState<FishingTrip[]>([]);
  const [listings, setListings] = useState<FishListing[]>([]);
  const [activities, setActivities] = useState<FishermanActivity[]>([]);
  const [serverSummary, setServerSummary] = useState<FishermanDashboardSummary>(emptySummary);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshDashboard = useCallback(async () => {
    try {
      const dash = await fishermanApi.getDashboard();
      if (dash?.summary) setServerSummary(mapFishermanSummary(dash.summary));
      if (Array.isArray(dash?.recent_activities)) {
        setActivities(dash.recent_activities.map(mapFishermanActivity));
      }
    } catch {
      // Ignore transient dashboard refresh errors
    }
  }, []);

  const refreshAll = useCallback(async () => {
    const session = getSession();
    if (!getToken() || !session || session.role !== 'fisherman') {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [
        profileRes,
        dashRes,
        listingsRes,
        tripsRes,
        ordersRes,
        paymentsRes,
        inquiriesRes,
      ] = await Promise.all([
        fishermanApi.getProfile(),
        fishermanApi.getDashboard(),
        fishermanApi.getListings(),
        fishermanApi.getTrips(),
        fishermanApi.getOrders(),
        fishermanApi.getPayments(),
        fishermanApi.getInquiries(),
      ]);

      if (profileRes) setProfile(mapFishermanOwnProfile(profileRes));
      if (dashRes?.summary) setServerSummary(mapFishermanSummary(dashRes.summary));
      if (Array.isArray(dashRes?.recent_activities)) {
        setActivities(dashRes.recent_activities.map(mapFishermanActivity));
      }
      setListings(Array.isArray(listingsRes) ? listingsRes.map(mapListing) : []);
      setTrips(Array.isArray(tripsRes) ? tripsRes.map(mapFishingTrip) : []);
      setOrders(Array.isArray(ordersRes) ? ordersRes.map(mapFishermanOrder) : []);
      setTransactions(Array.isArray(paymentsRes) ? paymentsRes.map(mapFishermanPayment) : []);
      setInquiries(Array.isArray(inquiriesRes) ? inquiriesRes.map(mapFishermanInquiry) : []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load fisherman dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const updateProfile = async (updates: Partial<FishermanProfile>) => {
    const payload: Record<string, unknown> = {};
    if (updates.name !== undefined) payload.full_name = updates.name;
    if (updates.title !== undefined) payload.title = updates.title;
    if (updates.village !== undefined) payload.village = updates.village;
    if (updates.contactNumber !== undefined) payload.contact_number = updates.contactNumber;
    if (updates.bio !== undefined) payload.bio = updates.bio;
    if (updates.deliveryRadius !== undefined) payload.delivery_radius = updates.deliveryRadius;
    if (updates.responseTime !== undefined) payload.response_time = updates.responseTime;
    if (updates.specialties !== undefined) payload.specialties = updates.specialties;
    if (updates.boatName !== undefined) payload.boat_name = updates.boatName;
    if (updates.registrationNumber !== undefined) payload.registration_number = updates.registrationNumber;
    if (updates.stallAddress !== undefined) payload.stall_address = updates.stallAddress;
    if (updates.harborMooring !== undefined) payload.harbor_mooring = updates.harborMooring;
    if (updates.operatingHours !== undefined) payload.operating_hours = updates.operatingHours;
    if (updates.deliveryAvailable !== undefined) payload.delivery_available = updates.deliveryAvailable;
    if (updates.maxDistanceKm !== undefined) payload.max_distance_km = updates.maxDistanceKm;
    if (updates.deliveryFee !== undefined) payload.delivery_fee = updates.deliveryFee;
    if (updates.freeDeliveryThreshold !== undefined) payload.free_delivery_threshold = updates.freeDeliveryThreshold;
    if (updates.deliveryTowns !== undefined) payload.delivery_towns = updates.deliveryTowns;

    const updated = await fishermanApi.updateProfile(payload);
    setProfile(mapFishermanOwnProfile(updated));
  };

  const addListing = async (newListing: FishListing) => {
    const created = await fishermanApi.createListing({
      name: newListing.name,
      category: newListing.category || 'Ocean Fish',
      short_description: newListing.shortDescription || newListing.description,
      description: newListing.description || newListing.shortDescription,
      price: newListing.price,
      unit: newListing.unit || '/kg',
      available_kg: newListing.availableKg,
      stock_label: newListing.stockLabel,
      freshness: newListing.freshness || undefined,
      location: newListing.location || profile.village,
      selling_location: newListing.sellingLocation || profile.stallAddress,
      delivery_eta: newListing.deliveryEta || undefined,
      tags: newListing.tags ?? [],
      listing_date: newListing.listingDate,
    });
    const mapped = mapListing(created);
    setListings((prev) => [mapped, ...prev]);
    void refreshDashboard();
  };

  const updateListing = async (listingId: string, updates: Partial<FishListing>) => {
    const payload: Record<string, unknown> = {};
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.category !== undefined) payload.category = updates.category;
    if (updates.shortDescription !== undefined) payload.short_description = updates.shortDescription;
    if (updates.description !== undefined) payload.description = updates.description;
    if (updates.price !== undefined) payload.price = updates.price;
    if (updates.unit !== undefined) payload.unit = updates.unit;
    if (updates.availableKg !== undefined) payload.available_kg = updates.availableKg;
    if (updates.stockLabel !== undefined) payload.stock_label = updates.stockLabel;
    if (updates.freshness !== undefined) payload.freshness = updates.freshness;
    if (updates.location !== undefined) payload.location = updates.location;
    if (updates.sellingLocation !== undefined) payload.selling_location = updates.sellingLocation;
    if (updates.deliveryEta !== undefined) payload.delivery_eta = updates.deliveryEta;
    if (updates.tags !== undefined) payload.tags = updates.tags;

    const updated = await fishermanApi.updateListing(listingId, payload);
    const mapped = mapListing(updated);
    setListings((prev) => prev.map((item) => (item.id === String(listingId) ? mapped : item)));
    void refreshDashboard();
  };

  const toggleListingStock = async (listingId: string) => {
    const updated = await fishermanApi.toggleListingStock(listingId);
    const mapped = mapListing(updated);
    setListings((prev) => prev.map((item) => (item.id === String(listingId) ? mapped : item)));
    void refreshDashboard();
  };

  const addTrip = async (newTrip: FishingTrip) => {
    const created = await fishermanApi.createTrip({
      boat_name: newTrip.boatName || profile.boatName || 'Boat',
      harbor: newTrip.harbor || profile.village || '',
      trip_date: newTrip.tripDate || new Date().toISOString().slice(0, 10),
      fuel_cost: newTrip.fuelCost || 0,
      ice_bait_cost: newTrip.iceBaitCost || 0,
      other_cost: newTrip.otherCost || 0,
      nautical_miles: newTrip.nauticalMiles,
      target_species: newTrip.targetSpecies ?? [],
      crew_count: newTrip.crewCount || 1,
      is_overnight: Boolean(newTrip.isOvernight),
      status: newTrip.status || 'planned',
    });
    setTrips((prev) => [mapFishingTrip(created), ...prev]);
    void refreshDashboard();
  };

  const updateTrip = async (tripId: string, updates: Partial<FishingTrip>) => {
    const payload: Record<string, unknown> = {};
    if (updates.boatName !== undefined) payload.boat_name = updates.boatName;
    if (updates.harbor !== undefined) payload.harbor = updates.harbor;
    if (updates.tripDate !== undefined) payload.trip_date = updates.tripDate;
    if (updates.fuelCost !== undefined) payload.fuel_cost = updates.fuelCost;
    if (updates.iceBaitCost !== undefined) payload.ice_bait_cost = updates.iceBaitCost;
    if (updates.otherCost !== undefined) payload.other_cost = updates.otherCost;
    if (updates.nauticalMiles !== undefined) payload.nautical_miles = updates.nauticalMiles;
    if (updates.targetSpecies !== undefined) payload.target_species = updates.targetSpecies;
    if (updates.crewCount !== undefined) payload.crew_count = updates.crewCount;
    if (updates.isOvernight !== undefined) payload.is_overnight = updates.isOvernight;
    if (updates.status !== undefined) payload.status = updates.status;

    const updated = await fishermanApi.updateTrip(tripId, payload);
    const mapped = mapFishingTrip(updated);
    setTrips((prev) => prev.map((t) => (t.id === String(tripId) ? mapped : t)));
    void refreshDashboard();
  };

  const addTripCatch = async (tripId: string, record: TripCatchRecord) => {
    const res = await fishermanApi.addCatch(tripId, {
      species: record.species,
      weight_kg: record.weightKg,
      grade: record.grade,
      storage_method: record.storageMethod,
      estimated_value: record.estimatedValue ?? 0,
    });
    if (res?.trip) {
      const mapped = mapFishingTrip(res.trip);
      setTrips((prev) => prev.map((t) => (t.id === String(tripId) ? mapped : t)));
    }
    void refreshDashboard();
  };

  const updateTripCatch = async (
    tripId: string,
    catchId: string,
    updates: Partial<TripCatchRecord>,
  ) => {
    const res = await fishermanApi.updateCatch(tripId, catchId, {
      ...(updates.species !== undefined ? { species: updates.species } : {}),
      ...(updates.weightKg !== undefined ? { weight_kg: updates.weightKg } : {}),
      ...(updates.grade !== undefined ? { grade: updates.grade } : {}),
      ...(updates.storageMethod !== undefined ? { storage_method: updates.storageMethod } : {}),
      ...(updates.estimatedValue !== undefined ? { estimated_value: updates.estimatedValue } : {}),
    });
    if (res?.trip) {
      const mapped = mapFishingTrip(res.trip);
      setTrips((prev) => prev.map((t) => (t.id === String(tripId) ? mapped : t)));
    }
    void refreshDashboard();
  };

  const deleteTripCatch = async (tripId: string, catchId: string) => {
    const res = await fishermanApi.deleteCatch(tripId, catchId);
    if (res?.trip) {
      const mapped = mapFishingTrip(res.trip);
      setTrips((prev) => prev.map((t) => (t.id === String(tripId) ? mapped : t)));
    }
    void refreshDashboard();
  };

  const addTripExpense = async (tripId: string, record: TripExpenseRecord) => {
    const res = await fishermanApi.addExpense(tripId, {
      category: record.category,
      title: record.title,
      amount: record.amount,
      receipt_note: record.receiptNote,
    });
    if (res?.trip) {
      const mapped = mapFishingTrip(res.trip);
      setTrips((prev) => prev.map((t) => (t.id === String(tripId) ? mapped : t)));
    }
    void refreshDashboard();
  };

  const updateTripExpense = async (
    tripId: string,
    expenseId: string,
    updates: Partial<TripExpenseRecord>,
  ) => {
    const res = await fishermanApi.updateExpense(tripId, expenseId, {
      ...(updates.category !== undefined ? { category: updates.category } : {}),
      ...(updates.title !== undefined ? { title: updates.title } : {}),
      ...(updates.amount !== undefined ? { amount: updates.amount } : {}),
      ...(updates.receiptNote !== undefined ? { receipt_note: updates.receiptNote } : {}),
    });
    if (res?.trip) {
      const mapped = mapFishingTrip(res.trip);
      setTrips((prev) => prev.map((t) => (t.id === String(tripId) ? mapped : t)));
    }
    void refreshDashboard();
  };

  const deleteTripExpense = async (tripId: string, expenseId: string) => {
    const res = await fishermanApi.deleteExpense(tripId, expenseId);
    if (res?.trip) {
      const mapped = mapFishingTrip(res.trip);
      setTrips((prev) => prev.map((t) => (t.id === String(tripId) ? mapped : t)));
    }
    void refreshDashboard();
  };

  const addTripSale = async (tripId: string, record: TripSaleRecord) => {
    const res = await fishermanApi.addSale(tripId, {
      buyer_name: record.buyerName,
      buyer_type: record.buyerType,
      species_sold: record.speciesSold,
      quantity_kg: record.quantityKg,
      price_per_kg: record.pricePerKg,
      payment_status: record.paymentStatus,
    });
    if (res?.trip) {
      const mapped = mapFishingTrip(res.trip);
      setTrips((prev) => prev.map((t) => (t.id === String(tripId) ? mapped : t)));
    }
    void refreshDashboard();
  };

  const updateTripSale = async (
    tripId: string,
    saleId: string,
    updates: Partial<TripSaleRecord>,
  ) => {
    const res = await fishermanApi.updateSale(tripId, saleId, {
      ...(updates.buyerName !== undefined ? { buyer_name: updates.buyerName } : {}),
      ...(updates.buyerType !== undefined ? { buyer_type: updates.buyerType } : {}),
      ...(updates.speciesSold !== undefined ? { species_sold: updates.speciesSold } : {}),
      ...(updates.quantityKg !== undefined ? { quantity_kg: updates.quantityKg } : {}),
      ...(updates.pricePerKg !== undefined ? { price_per_kg: updates.pricePerKg } : {}),
      ...(updates.paymentStatus !== undefined ? { payment_status: updates.paymentStatus } : {}),
    });
    if (res?.trip) {
      const mapped = mapFishingTrip(res.trip);
      setTrips((prev) => prev.map((t) => (t.id === String(tripId) ? mapped : t)));
    }
    void refreshDashboard();
  };

  const deleteTripSale = async (tripId: string, saleId: string) => {
    const res = await fishermanApi.deleteSale(tripId, saleId);
    if (res?.trip) {
      const mapped = mapFishingTrip(res.trip);
      setTrips((prev) => prev.map((t) => (t.id === String(tripId) ? mapped : t)));
    }
    void refreshDashboard();
  };

  const updateOrderStatus = async (orderId: string, nextStatus?: FishermanOrderStatus) => {
    const current = orders.find((o) => o.id === String(orderId));
    let resolvedNext: FishermanOrderStatus = nextStatus ?? 'preparing';
    if (!nextStatus && current) {
      if (current.status === 'pending') resolvedNext = 'confirmed';
      else if (current.status === 'confirmed') resolvedNext = 'preparing';
      else if (current.status === 'preparing') resolvedNext = 'ready';
      else if (current.status === 'ready') resolvedNext = 'dispatched';
      else if (current.status === 'dispatched') resolvedNext = 'completed';
    }

    const updated =
      resolvedNext === 'confirmed'
        ? await fishermanApi.acceptOrder(orderId)
        : await fishermanApi.updateOrderStatus(orderId, { status: resolvedNext });

    setOrders((prev) => prev.map((o) => (o.id === String(orderId) ? mapFishermanOrder(updated) : o)));
    void refreshDashboard();
  };

  const updateOrder = async (orderId: string, updates: Partial<FishermanOrder>) => {
    if (updates.status === 'cancelled' && updates.rejectionReason) {
      const updated = await fishermanApi.rejectOrder(orderId, updates.rejectionReason);
      setOrders((prev) => prev.map((o) => (o.id === String(orderId) ? mapFishermanOrder(updated) : o)));
      void refreshDashboard();
      return;
    }

    const status = updates.status ?? orders.find((o) => o.id === String(orderId))?.status ?? 'confirmed';
    const updated = await fishermanApi.updateOrderStatus(orderId, {
      status,
      ...(updates.note ? { note: updates.note } : {}),
      ...(updates.deliveryRiderName ? { delivery_rider_name: updates.deliveryRiderName } : {}),
      ...(updates.deliveryRiderPhone ? { delivery_rider_phone: updates.deliveryRiderPhone } : {}),
      ...(updates.deliveryTime ? { delivery_time: updates.deliveryTime } : {}),
      ...(updates.rejectionReason ? { rejection_reason: updates.rejectionReason } : {}),
    });
    setOrders((prev) => prev.map((o) => (o.id === String(orderId) ? mapFishermanOrder(updated) : o)));
    void refreshDashboard();
  };

  const updateTransactionStatus = async (transactionId: string, status: PaymentStatusType) => {
    const mappedStatus: 'paid' | 'cod_completed' | 'refunded' =
      status === 'refunded' ? 'refunded' : 'paid';
    const updated = await fishermanApi.updatePaymentStatus(transactionId, mappedStatus);
    const mapped = mapFishermanPayment(updated);
    setTransactions((prev) =>
      prev.map((t) =>
        t.id === String(transactionId) || t.transactionRef === transactionId ? mapped : t,
      ),
    );
    void refreshDashboard();
  };

  const replyInquiry = async (inquiryId: string, replyText: string) => {
    await fishermanApi.replyInquiry(inquiryId, replyText);
    setInquiries((prev) =>
      prev.map((inq) =>
        inq.id === String(inquiryId)
          ? {
              ...inq,
              unread: false,
              replied: true,
              status: 'responded',
              replyMessage: replyText,
              repliedAt: 'Just now',
            }
          : inq,
      ),
    );
    void refreshDashboard();
  };

  const closeInquiry = async (inquiryId: string) => {
    await fishermanApi.updateInquiryStatus(inquiryId, 'closed');
    setInquiries((prev) =>
      prev.map((inq) =>
        inq.id === String(inquiryId)
          ? { ...inq, unread: false, status: 'closed', closedAt: 'Just now' }
          : inq,
      ),
    );
    void refreshDashboard();
  };

  const updateInquiryStatus = async (inquiryId: string, nextStatus: FishermanInquiryStatus) => {
    await fishermanApi.updateInquiryStatus(inquiryId, nextStatus);
    setInquiries((prev) =>
      prev.map((inq) =>
        inq.id === String(inquiryId)
          ? {
              ...inq,
              status: nextStatus,
              unread: nextStatus === 'new',
              replied: nextStatus === 'responded',
              closedAt: nextStatus === 'closed' ? 'Just now' : inq.closedAt,
            }
          : inq,
      ),
    );
    void refreshDashboard();
  };

  const clearOrders = () => setOrders([]);
  const clearInquiries = () => setInquiries([]);
  const value: FishermanContextType = {
    profile,
    orders,
    transactions,
    inquiries,
    trips,
    listings,
    activities,
    summary: serverSummary,
    loading,
    error,
    refreshAll,
    updateProfile,
    addListing,
    updateListing,
    toggleListingStock,
    addTrip,
    updateTrip,
    addTripCatch,
    updateTripCatch,
    deleteTripCatch,
    addTripExpense,
    updateTripExpense,
    deleteTripExpense,
    addTripSale,
    updateTripSale,
    deleteTripSale,
    updateOrderStatus,
    updateOrder,
    updateTransactionStatus,
    replyInquiry,
    closeInquiry,
    updateInquiryStatus,
    clearOrders,
    clearInquiries,
  };

  return <FishermanContext.Provider value={value}>{children}</FishermanContext.Provider>;
}

export function useFisherman() {
  const context = useContext(FishermanContext);
  if (!context) {
    throw new Error('useFisherman must be used within a FishermanProvider');
  }
  return context;
}
