import mongoose, { Types } from "mongoose";
import { connectDB } from "../config/db";
import { User } from "../modules/user/user.model";
import { Crop, ICrop } from "../modules/crop/crop.model";
import { Batch, IBatch } from "../modules/batch/batch.model";
import { IOrder, Order } from "../modules/order/order.model";
import { IPayment, Payment } from "../modules/payment/payment.model";
import { IReview, Review } from "../modules/review/review.model";
import {
  BatchStatus,
  CropCategory,
  OrderPaymentStatus,
  OrderStatus,
  PaymentRecordStatus,
  UserRole,
} from "../utils/constants";

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

const DAY_MS = 86_400_000;
const NOW: number = Date.now();
// open batches stay open for months
const OPEN_BATCH_EXTRA_DAYS = 90;

function daysAgo(days: number): Date {
  return new Date(NOW - days * DAY_MS);
}

function daysFromNow(days: number): Date {
  return new Date(NOW + days * DAY_MS);
}

// TODO before submission: replace these placeholder pictures with real photos
// (upload to ImgBB or use any image host) so the design looks professional.
function placeholder(text: string, color: string): string {
  return `https://placehold.co/800x600/${color}/ffffff/png?text=${encodeURIComponent(text)}`;
}

function avatar(name: string): string {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=166534&color=fff&size=200`;
}

// Paste your own photo links here (upload each photo to ImgBB and copy its "Direct link").
// A crop with an empty link keeps the grey placeholder picture.
const CROP_PHOTOS: Record<string, string> = {
  "Himsagar Mango": "https://i.ibb.co.com/9kb5wKdG/mango.jpg",
  Lychee:
    "https://i.ibb.co.com/hJbyLkL7/jamie-trinh-YU6-Mw-Xy-HMI4-unsplash.jpg",
  Pineapple:
    "https://i.ibb.co.com/60vrppkn/hlgiovanni-Ao-M1sex-Ryj-Y-unsplash.jpg",
  "Chinigura Rice":
    "https://i.ibb.co.com/mrhX7kyr/kseniya-nekrasova-M5h-X7319-EBA-unsplash.jpg",
  "Sundarbans Honey":
    "https://i.ibb.co.com/7NkKyqnT/art-rachen-Asj5-DFw8-UAw-unsplash.jpg",
  "River Hilsa": "https://i.ibb.co.com/0VpJ76Wv/fish.jpg",
  "Freshwater Prawn": "https://i.ibb.co.com/7xcBhYZ5/images-3.jpg",
  "Dry Red Chili": "https://i.ibb.co.com/rNMhBM7/chilli.jpg",
  "Winter Tomato": "https://i.ibb.co.com/Nd78fpNF/tomato.jpg",
  Jackfruit: "https://i.ibb.co.com/Kzjrnnrj/jackfruit.jpg",
};

function cropImage(cropName: string, fallback: string): string {
  const url: string | undefined = CROP_PHOTOS[cropName];
  return url !== undefined && url.startsWith("http") ? url : fallback;
}

/* ------------------------------------------------------------------ */
/* accounts (the login accounts are created by the client script)      */
/* ------------------------------------------------------------------ */

type BuyerKey = "buyer1" | "buyer2" | "buyer3";
type OperatorKey = "op1" | "op2";
type AccountKey = "admin" | "op3" | OperatorKey | BuyerKey;

interface SeedAccount {
  key: AccountKey;
  name: string;
  email: string;
  role: UserRole;
  isVerified: boolean;
  phone: string;
  district: string;
  address: string;
  farmName?: string;
}

const SEED_ACCOUNTS: SeedAccount[] = [
  {
    key: "admin",
    name: "KrishiHaat Admin",
    email: "admin@krishihaat.com",
    role: "admin",
    isVerified: false,
    phone: "01711000000",
    district: "Dhaka",
    address: "House 12, Road 5, Dhanmondi, Dhaka",
  },
  {
    key: "op1",
    name: "Abdul Karim",
    email: "operator1@krishihaat.com",
    role: "operator",
    isVerified: true,
    phone: "01711000001",
    district: "Rajshahi",
    address: "Godagari, Rajshahi",
    farmName: "Barind Growers Cooperative",
  },
  {
    key: "op2",
    name: "Nasima Begum",
    email: "operator2@krishihaat.com",
    role: "operator",
    isVerified: true,
    phone: "01711000002",
    district: "Khulna",
    address: "Koyra, Khulna",
    farmName: "Sundarbans Harvest Collective",
  },
  {
    key: "op3",
    name: "Jahangir Alam",
    email: "operator3@krishihaat.com",
    role: "operator",
    isVerified: false,
    phone: "01711000003",
    district: "Sunamganj",
    address: "Tahirpur, Sunamganj",
    farmName: "Haor Fish Farmers Society",
  },
  {
    key: "buyer1",
    name: "Rafiq Ahmed",
    email: "buyer1@krishihaat.com",
    role: "user",
    isVerified: false,
    phone: "01811000001",
    district: "Dhaka",
    address: "Flat 4B, Mirpur DOHS, Dhaka",
  },
  {
    key: "buyer2",
    name: "Sadia Islam",
    email: "buyer2@krishihaat.com",
    role: "user",
    isVerified: false,
    phone: "01811000002",
    district: "Chattogram",
    address: "House 7, Khulshi, Chattogram",
  },
  {
    key: "buyer3",
    name: "Tanvir Hasan",
    email: "buyer3@krishihaat.com",
    role: "user",
    isVerified: false,
    phone: "01811000003",
    district: "Sylhet",
    address: "Zindabazar, Sylhet",
  },
];

const ACCOUNT_BY_KEY: Map<AccountKey, SeedAccount> = new Map(
  SEED_ACCOUNTS.map((account: SeedAccount): [AccountKey, SeedAccount] => [
    account.key,
    account,
  ]),
);

function getAccount(key: AccountKey): SeedAccount {
  const account: SeedAccount | undefined = ACCOUNT_BY_KEY.get(key);
  if (!account) {
    throw new Error(`Unknown seed account: ${key}`);
  }
  return account;
}

async function ensureAccountsExist(): Promise<void> {
  const emails: string[] = SEED_ACCOUNTS.map(
    (account: SeedAccount): string => account.email,
  );
  const found = await User.find({ email: { $in: emails } })
    .select("email")
    .lean<{ email: string }[]>()
    .exec();
  const foundEmails = new Set<string>(
    found.map((user: { email: string }): string => user.email),
  );
  const missing: string[] = emails.filter(
    (email: string): boolean => !foundEmails.has(email),
  );

  if (missing.length > 0) {
    throw new Error(
      `These seed accounts do not exist yet: ${missing.join(", ")}. ` +
        "Create them first with the client account script (Step 11), then run the seed again.",
    );
  }
}

async function applyProfiles(): Promise<void> {
  for (const account of SEED_ACCOUNTS) {
    const fields: Record<string, string | boolean> = {
      name: account.name,
      role: account.role,
      isVerified: account.isVerified,
      phone: account.phone,
      district: account.district,
      address: account.address,
      image: avatar(account.name),
    };
    if (account.farmName) {
      fields.farmName = account.farmName;
    }
    await User.updateOne({ email: account.email }, { $set: fields });
  }
}

/* ------------------------------------------------------------------ */
/* crops                                                               */
/* ------------------------------------------------------------------ */

interface SeedCrop {
  name: string;
  category: CropCategory;
  season: string;
  description: string;
  isActive: boolean;
  color: string;
}

const SEED_CROPS: SeedCrop[] = [
  {
    name: "Himsagar Mango",
    category: "Fruit",
    season: "May to July",
    description:
      "Sweet, fibre-free mangoes from the Barind region, famous for their rich aroma.",
    isActive: true,
    color: "d97706",
  },
  {
    name: "Lychee",
    category: "Fruit",
    season: "May to June",
    description: "Juicy Bombai and China-3 lychees, picked at peak ripeness.",
    isActive: true,
    color: "be123c",
  },
  {
    name: "Pineapple",
    category: "Fruit",
    season: "June to August",
    description:
      "Honey Queen pineapples with low acidity and a naturally sweet taste.",
    isActive: true,
    color: "ca8a04",
  },
  {
    name: "Chinigura Rice",
    category: "Rice & Grain",
    season: "November to December",
    description:
      "Small-grain aromatic rice, the classic choice for polao and payesh.",
    isActive: true,
    color: "78716c",
  },
  {
    name: "Sundarbans Honey",
    category: "Honey & Dairy",
    season: "April to June",
    description:
      "Wild honey collected by honey gatherers from the Sundarbans mangrove forest.",
    isActive: true,
    color: "b45309",
  },
  {
    name: "River Hilsa",
    category: "Fish",
    season: "July to October",
    description:
      "Silver hilsa caught in the Padma and Meghna rivers, packed in ice.",
    isActive: true,
    color: "0369a1",
  },
  {
    name: "Freshwater Prawn",
    category: "Fish",
    season: "September to December",
    description:
      "Large golda prawns from the ponds of the south-west, delivered fresh.",
    isActive: true,
    color: "0e7490",
  },
  {
    name: "Dry Red Chili",
    category: "Spice",
    season: "March to May",
    description:
      "Sun-dried red chili with a deep colour and a strong, clean heat.",
    isActive: true,
    color: "b91c1c",
  },
  {
    name: "Winter Tomato",
    category: "Vegetable",
    season: "November to March",
    description: "Firm, bright red tomatoes grown without a long supply chain.",
    isActive: true,
    color: "dc2626",
  },
  {
    name: "Jackfruit",
    category: "Fruit",
    season: "May to August",
    description:
      "Large sweet jackfruit. Temporarily inactive while the season is being planned.",
    isActive: false,
    color: "65a30d",
  },
];

/* ------------------------------------------------------------------ */
/* batches with their orders                                           */
/* ------------------------------------------------------------------ */

type Outcome = "paid" | "failed" | "cancelled";

interface SeedOrder {
  buyer: BuyerKey;
  quantityKg: number;
  daysAgo: number; // must be smaller than the batch's createdDaysAgo
  outcome: Outcome;
}

interface SeedBatch {
  crop: string;
  operator: OperatorKey;
  title: string;
  description: string;
  district: string;
  harvestInDays: number; // negative = the harvest date is in the past
  createdDaysAgo: number;
  totalKg: number;
  pricePerKg: number;
  minOrderKg: number;
  deliveryCharge: number;
  status: BatchStatus;
  orders: SeedOrder[];
}

const SEED_BATCHES: SeedBatch[] = [
  // ---------------- open, with stock ----------------
  {
    crop: "Himsagar Mango",
    operator: "op1",
    title: "Rajshahi Himsagar Mango, early harvest",
    description:
      "Hand-picked from our family orchards in Godagari. Each mango is graded by size and packed in ventilated crates so it reaches you firm and fragrant.",
    district: "Rajshahi",
    harvestInDays: 14,
    createdDaysAgo: 10,
    totalKg: 2000,
    pricePerKg: 120,
    minOrderKg: 5,
    deliveryCharge: 150,
    status: "open",
    orders: [
      { buyer: "buyer1", quantityKg: 20, daysAgo: 6, outcome: "paid" },
      { buyer: "buyer2", quantityKg: 10, daysAgo: 4, outcome: "paid" },
      { buyer: "buyer3", quantityKg: 8, daysAgo: 5, outcome: "failed" },
    ],
  },
  {
    crop: "Lychee",
    operator: "op1",
    title: "Dinajpur Bombai Lychee, fresh from the orchard",
    description:
      "Bombai lychees from a cooperative of small orchard owners in Dinajpur. Harvested in the morning and packed in leaf-lined baskets.",
    district: "Dinajpur",
    harvestInDays: 9,
    createdDaysAgo: 8,
    totalKg: 500,
    pricePerKg: 260,
    minOrderKg: 3,
    deliveryCharge: 120,
    status: "open",
    orders: [{ buyer: "buyer3", quantityKg: 6, daysAgo: 3, outcome: "paid" }],
  },
  {
    crop: "Pineapple",
    operator: "op1",
    title: "Madhupur Honey Queen Pineapple",
    description:
      "Sweet, low-acid Honey Queen pineapples grown on the red soil hills of Madhupur. Sorted by weight and delivered with the crown on.",
    district: "Tangail",
    harvestInDays: 20,
    createdDaysAgo: 5,
    totalKg: 800,
    pricePerKg: 55,
    minOrderKg: 10,
    deliveryCharge: 130,
    status: "open",
    orders: [],
  },
  {
    crop: "Sundarbans Honey",
    operator: "op2",
    title: "Sundarbans Wild Honey, spring collection",
    description:
      "Raw, unprocessed honey collected by licensed honey gatherers from the Sundarbans. Thick, dark and lightly smoky, bottled without heating.",
    district: "Khulna",
    harvestInDays: 25,
    createdDaysAgo: 3,
    totalKg: 300,
    pricePerKg: 780,
    minOrderKg: 2,
    deliveryCharge: 100,
    status: "open",
    orders: [
      { buyer: "buyer2", quantityKg: 4, daysAgo: 2, outcome: "paid" },
      { buyer: "buyer1", quantityKg: 2, daysAgo: 1, outcome: "cancelled" },
    ],
  },
  {
    crop: "Dry Red Chili",
    operator: "op1",
    title: "Bogura Dry Red Chili, sun-dried",
    description:
      "Dried on raised mats for ten days, so the colour stays deep red and the chili stays free of moisture. Stems removed, packed in airtight bags.",
    district: "Bogura",
    harvestInDays: 30,
    createdDaysAgo: 2,
    totalKg: 400,
    pricePerKg: 320,
    minOrderKg: 2,
    deliveryCharge: 90,
    status: "open",
    orders: [],
  },
  {
    crop: "River Hilsa",
    operator: "op2",
    title: "Padma River Hilsa, ice-packed",
    description:
      "Caught by our fishing group at dawn and packed in ice within the hour. Each fish weighs between 800 g and 1.2 kg and is cleaned on request.",
    district: "Chandpur",
    harvestInDays: 12,
    createdDaysAgo: 6,
    totalKg: 150,
    pricePerKg: 1450,
    minOrderKg: 2,
    deliveryCharge: 200,
    status: "open",
    orders: [
      { buyer: "buyer3", quantityKg: 3, daysAgo: 1, outcome: "paid" },
      { buyer: "buyer1", quantityKg: 2, daysAgo: 1, outcome: "paid" },
    ],
  },
  {
    crop: "Chinigura Rice",
    operator: "op1",
    title: "Dinajpur Chinigura Aromatic Rice",
    description:
      "Small-grain aromatic rice from the new harvest, aged for two weeks to bring out the fragrance. Packed in food-grade 5 kg sacks.",
    district: "Dinajpur",
    harvestInDays: 40,
    createdDaysAgo: 1,
    totalKg: 1000,
    pricePerKg: 135,
    minOrderKg: 10,
    deliveryCharge: 120,
    status: "open",
    orders: [],
  },

  // ---------------- open but SOLD OUT ----------------
  {
    crop: "Himsagar Mango",
    operator: "op1",
    title: "Chapainawabganj Himsagar Mango, premium box",
    description:
      "A small premium lot of extra-large mangoes, selected one by one for size and colour. This batch sold out within days.",
    district: "Chapainawabganj",
    harvestInDays: 7,
    createdDaysAgo: 12,
    totalKg: 50,
    pricePerKg: 150,
    minOrderKg: 5,
    deliveryCharge: 100,
    status: "open",
    orders: [
      { buyer: "buyer1", quantityKg: 30, daysAgo: 9, outcome: "paid" },
      { buyer: "buyer2", quantityKg: 20, daysAgo: 8, outcome: "paid" },
    ],
  },

  // ---------------- dispatched ----------------
  {
    crop: "Freshwater Prawn",
    operator: "op2",
    title: "Bagerhat Golda Prawn, fresh catch",
    description:
      "Large golda prawns from family-run ponds in Bagerhat, cleaned and packed on ice. Already on its way to our buyers.",
    district: "Bagerhat",
    harvestInDays: -3,
    createdDaysAgo: 30,
    totalKg: 120,
    pricePerKg: 980,
    minOrderKg: 2,
    deliveryCharge: 180,
    status: "dispatched",
    orders: [
      { buyer: "buyer1", quantityKg: 5, daysAgo: 20, outcome: "paid" },
      { buyer: "buyer3", quantityKg: 4, daysAgo: 18, outcome: "paid" },
    ],
  },
  {
    crop: "Winter Tomato",
    operator: "op1",
    title: "Rajshahi Winter Tomato, farm fresh",
    description:
      "Firm, bright red winter tomatoes grown on drip-irrigated plots. Harvested at the half-ripe stage so they stay fresh during delivery.",
    district: "Rajshahi",
    harvestInDays: -2,
    createdDaysAgo: 25,
    totalKg: 300,
    pricePerKg: 45,
    minOrderKg: 10,
    deliveryCharge: 100,
    status: "dispatched",
    orders: [{ buyer: "buyer2", quantityKg: 20, daysAgo: 15, outcome: "paid" }],
  },

  // ---------------- delivered ----------------
  {
    crop: "Lychee",
    operator: "op1",
    title: "Dinajpur Lychee, first flush",
    description:
      "The first flush of the season, picked at full sweetness. Delivered to all of our buyers in chilled boxes.",
    district: "Dinajpur",
    harvestInDays: -40,
    createdDaysAgo: 70,
    totalKg: 200,
    pricePerKg: 240,
    minOrderKg: 3,
    deliveryCharge: 110,
    status: "delivered",
    orders: [
      { buyer: "buyer1", quantityKg: 10, daysAgo: 60, outcome: "paid" },
      { buyer: "buyer2", quantityKg: 6, daysAgo: 55, outcome: "paid" },
      { buyer: "buyer3", quantityKg: 8, daysAgo: 52, outcome: "paid" },
    ],
  },
  {
    crop: "Sundarbans Honey",
    operator: "op2",
    title: "Satkhira Sundarbans Honey, early batch",
    description:
      "A small early batch of mangrove honey from the Satkhira side of the Sundarbans. Delivered and loved by our first buyers.",
    district: "Satkhira",
    harvestInDays: -60,
    createdDaysAgo: 100,
    totalKg: 100,
    pricePerKg: 750,
    minOrderKg: 1,
    deliveryCharge: 90,
    status: "delivered",
    orders: [
      { buyer: "buyer3", quantityKg: 5, daysAgo: 90, outcome: "paid" },
      { buyer: "buyer1", quantityKg: 3, daysAgo: 85, outcome: "paid" },
    ],
  },

  // ---------------- cancelled (failed harvest, refunds pending) ----------------
  {
    crop: "River Hilsa",
    operator: "op2",
    title: "Meghna Hilsa, cancelled after a river storm",
    description:
      "This batch was cancelled because a storm kept our boats off the river. All paid orders are waiting for a refund.",
    district: "Bhola",
    harvestInDays: -10,
    createdDaysAgo: 45,
    totalKg: 100,
    pricePerKg: 1500,
    minOrderKg: 2,
    deliveryCharge: 200,
    status: "cancelled",
    orders: [
      { buyer: "buyer2", quantityKg: 4, daysAgo: 35, outcome: "paid" },
      { buyer: "buyer1", quantityKg: 3, daysAgo: 34, outcome: "paid" },
    ],
  },

  // ---------------- more open batches (so /batches has a second page) ----------------
  {
    crop: "Winter Tomato",
    operator: "op2",
    title: "Jashore Winter Tomato, drip-grown",
    description:
      "Bright red tomatoes grown on drip-irrigated plots in Jashore. Picked at the half-ripe stage and packed in ventilated crates so they stay firm until they reach you.",
    district: "Jashore",
    harvestInDays: 18,
    createdDaysAgo: 4,
    totalKg: 250,
    pricePerKg: 48,
    minOrderKg: 10,
    deliveryCharge: 100,
    status: "open",
    orders: [],
  },
  {
    crop: "Freshwater Prawn",
    operator: "op2",
    title: "Khulna Golda Prawn, pond fresh",
    description:
      "Large golda prawns from family-run ponds around Khulna, cleaned and packed on ice within hours of the catch.",
    district: "Khulna",
    harvestInDays: 16,
    createdDaysAgo: 7,
    totalKg: 80,
    pricePerKg: 1050,
    minOrderKg: 2,
    deliveryCharge: 180,
    status: "open",
    orders: [],
  },
  {
    crop: "Himsagar Mango",
    operator: "op1",
    title: "Naogaon Himsagar Mango, standard grade",
    description:
      "Sweet, fibre-free Himsagar mangoes from the orchards of Naogaon. Graded for size, packed in crates and delivered soon after the harvest.",
    district: "Naogaon",
    harvestInDays: 21,
    createdDaysAgo: 6,
    totalKg: 1500,
    pricePerKg: 95,
    minOrderKg: 10,
    deliveryCharge: 140,
    status: "open",
    orders: [],
  },
  {
    crop: "Chinigura Rice",
    operator: "op2",
    title: "Thakurgaon Chinigura Rice, new harvest",
    description:
      "Small-grain aromatic rice from the new harvest in Thakurgaon, aged briefly to bring out the fragrance and packed in 5 kg food-grade sacks.",
    district: "Thakurgaon",
    harvestInDays: 45,
    createdDaysAgo: 9,
    totalKg: 700,
    pricePerKg: 140,
    minOrderKg: 10,
    deliveryCharge: 120,
    status: "open",
    orders: [],
  },
];

/* ------------------------------------------------------------------ */
/* building the documents                                              */
/* ------------------------------------------------------------------ */

interface SeedReview {
  rating: number;
  comment: string;
}

// keyed by the order's transaction id (the delivered orders are SEED-0014 to SEED-0018);
// SEED-0018 is left without a review so the Rate button can be tested
const SEED_REVIEWS: Record<string, SeedReview> = {
  "SEED-0014": {
    rating: 5,
    comment: "Very sweet and fresh lychees, packed well and delivered on time.",
  },
  "SEED-0015": {
    rating: 4,
    comment: "Good quality. A few were small, but the taste was great.",
  },
  "SEED-0016": {
    rating: 5,
    comment: "Excellent. Buying straight from the farm made a real difference.",
  },
  "SEED-0017": {
    rating: 5,
    comment: "Pure, thick honey with a lovely smoky flavour.",
  },
};

const PAID_ORDER_STATUS: Record<BatchStatus, OrderStatus> = {
  open: "confirmed",
  dispatched: "dispatched",
  delivered: "delivered",
  cancelled: "cancelled",
};

const CARD_TYPES: string[] = ["bKash", "VISA", "Nagad", "MasterCard", "Rocket"];

const OUTCOME_RECORD: Record<Outcome, PaymentRecordStatus> = {
  paid: "VALID",
  failed: "FAILED",
  cancelled: "CANCELLED",
};

interface BuiltData {
  crops: ICrop[];
  batches: IBatch[];
  orders: IOrder[];
  payments: IPayment[];
  reviews: IReview[];
}

function buildData(): BuiltData {
  const cropDocs: ICrop[] = SEED_CROPS.map(
    (crop: SeedCrop, index: number): ICrop => ({
      _id: new Types.ObjectId(),
      name: crop.name,
      category: crop.category,
      image: cropImage(crop.name, placeholder(crop.name, crop.color)),
      season: crop.season,
      description: crop.description,
      isActive: crop.isActive,
      createdAt: daysAgo(120 - index),
    }),
  );
  const cropByName: Map<string, ICrop> = new Map(
    cropDocs.map((crop: ICrop): [string, ICrop] => [crop.name, crop]),
  );
  const colorByCrop: Map<string, string> = new Map(
    SEED_CROPS.map((crop: SeedCrop): [string, string] => [
      crop.name,
      crop.color,
    ]),
  );

  const batches: IBatch[] = [];
  const orders: IOrder[] = [];
  const payments: IPayment[] = [];
  let counter = 0;

  for (const seed of SEED_BATCHES) {
    const crop: ICrop | undefined = cropByName.get(seed.crop);
    if (!crop) {
      throw new Error(
        `Seed batch "${seed.title}" uses an unknown crop: ${seed.crop}`,
      );
    }
    const operator: SeedAccount = getAccount(seed.operator);

    const soldKg: number = seed.orders
      .filter((order: SeedOrder): boolean => order.outcome === "paid")
      .reduce(
        (sum: number, order: SeedOrder): number => sum + order.quantityKg,
        0,
      );
    if (soldKg > seed.totalKg) {
      throw new Error(`Seed batch "${seed.title}" sells more kg than it has`);
    }

    const batch: IBatch = {
      _id: new Types.ObjectId(),
      cropId: crop._id,
      cropName: crop.name,
      category: crop.category,
      title: seed.title,
      description: seed.description,
      image: cropImage(
        crop.name,
        placeholder(
          `${crop.name} - ${seed.district}`,
          colorByCrop.get(crop.name) ?? "166534",
        ),
      ),
      district: seed.district,
      harvestDate: daysFromNow(
        seed.harvestInDays +
          (seed.status === "open" ? OPEN_BATCH_EXTRA_DAYS : 0),
      ),
      totalKg: seed.totalKg,
      availableKg: seed.totalKg - soldKg,
      pricePerKg: seed.pricePerKg,
      minOrderKg: seed.minOrderKg,
      deliveryCharge: seed.deliveryCharge,
      status: seed.status,
      operatorName: operator.name,
      operatorEmail: operator.email,
      farmName: operator.farmName ?? "",
      createdAt: daysAgo(seed.createdDaysAgo),
    };
    batches.push(batch);

    for (const seedOrder of seed.orders) {
      if (seedOrder.quantityKg < seed.minOrderKg) {
        throw new Error(
          `An order in "${seed.title}" is below the minimum order`,
        );
      }
      if (seedOrder.daysAgo >= seed.createdDaysAgo) {
        throw new Error(
          `An order in "${seed.title}" is older than the batch itself`,
        );
      }

      counter += 1;
      const buyer: SeedAccount = getAccount(seedOrder.buyer);
      const isPaid: boolean = seedOrder.outcome === "paid";
      const tranId = `SEED-${String(counter).padStart(4, "0")}`;
      const createdAt: Date = daysAgo(seedOrder.daysAgo);
      const totalAmount: number =
        seedOrder.quantityKg * seed.pricePerKg + seed.deliveryCharge;

      const orderStatus: OrderStatus = isPaid
        ? PAID_ORDER_STATUS[seed.status]
        : "failed";
      const paymentStatus: OrderPaymentStatus = !isPaid
        ? "unpaid"
        : seed.status === "cancelled"
          ? "refund_pending"
          : "paid";

      const order: IOrder = {
        _id: new Types.ObjectId(),
        batchId: batch._id,
        batchTitle: batch.title,
        cropName: batch.cropName,
        image: batch.image,
        harvestDate: batch.harvestDate,
        operatorEmail: batch.operatorEmail,
        farmName: batch.farmName,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        buyerPhone: buyer.phone,
        deliveryAddress: buyer.address,
        deliveryDistrict: buyer.district,
        quantityKg: seedOrder.quantityKg,
        pricePerKg: seed.pricePerKg,
        deliveryCharge: seed.deliveryCharge,
        totalAmount,
        status: orderStatus,
        paymentStatus,
        tranId,
        createdAt,
      };
      orders.push(order);

      const payment: IPayment = {
        _id: new Types.ObjectId(),
        orderId: order._id,
        batchId: batch._id,
        tranId,
        valId: isPaid
          ? `SEED-VAL-${String(counter).padStart(4, "0")}`
          : undefined,
        amount: totalAmount,
        currency: "BDT",
        status: OUTCOME_RECORD[seedOrder.outcome],
        cardType: isPaid ? CARD_TYPES[counter % CARD_TYPES.length] : undefined,
        buyerEmail: buyer.email,
        operatorEmail: batch.operatorEmail,
        cropName: batch.cropName,
        createdAt: new Date(createdAt.getTime() + 3 * 60_000),
      };
      payments.push(payment);
    }
  }

  const reviews: IReview[] = [];
  for (const order of orders) {
    const sample: SeedReview | undefined = SEED_REVIEWS[order.tranId];
    if (sample) {
      reviews.push({
        _id: new Types.ObjectId(),
        orderId: order._id,
        batchId: order.batchId,
        operatorEmail: order.operatorEmail,
        farmName: order.farmName,
        buyerEmail: order.buyerEmail,
        buyerName: order.buyerName,
        rating: sample.rating,
        comment: sample.comment,
        createdAt: new Date(order.createdAt.getTime() + 20 * DAY_MS),
      });
    }
  }

  return { crops: cropDocs, batches, orders, payments, reviews };
}

/* ------------------------------------------------------------------ */
/* main                                                                */
/* ------------------------------------------------------------------ */

async function seed(): Promise<void> {
  await connectDB();

  await ensureAccountsExist();
  await applyProfiles();

  // the seed owns these four collections: it clears and refills them
  await Promise.all([
    Payment.deleteMany({}),
    Order.deleteMany({}),
    Batch.deleteMany({}),
    Crop.deleteMany({}),
    Review.deleteMany({}),
  ]);

  const data: BuiltData = buildData();
  await Crop.insertMany(data.crops);
  await Batch.insertMany(data.batches);
  await Order.insertMany(data.orders);
  await Payment.insertMany(data.payments);
  await Review.insertMany(data.reviews);

  const oldest = await Payment.findOne()
    .sort({ createdAt: 1 })
    .lean<IPayment>()
    .exec();
  const newest = await Payment.findOne()
    .sort({ createdAt: -1 })
    .lean<IPayment>()
    .exec();

  console.log("Seed finished:");
  console.log(`  crops:    ${data.crops.length}`);
  console.log(`  batches:  ${data.batches.length}`);
  console.log(`  orders:   ${data.orders.length}`);
  console.log(`  payments: ${data.payments.length}`);
  console.log(
    `  payment dates: ${oldest?.createdAt.toISOString().slice(0, 10)} to ${newest?.createdAt.toISOString().slice(0, 10)}`,
  );
  console.log(`reviews: ${data.reviews.length}`);
}

seed()
  .then(async (): Promise<void> => {
    await mongoose.disconnect();
  })
  .catch(async (error: Error): Promise<void> => {
    console.error("Seed failed:", error.message);
    await mongoose.disconnect();
    process.exit(1);
  });
