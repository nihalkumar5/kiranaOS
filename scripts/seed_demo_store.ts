// Fills the first store with a realistic kirana catalogue for demos.
// Run: npx tsx scripts/seed_demo_store.ts   (safe to re-run: skips products that already exist)
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const icon = (n: string) => `/icons/kirana/${n}.png`;

// [name, brand, unit, mrp-ish selling price, purchase price, stock, icon, barcode]
type Row = [string, string, string, number, number, number, string, string];

const CATALOGUE: Record<string, Row[]> = {
  'Dairy, Bread & Eggs': [
    ['Amul Taaza Toned Milk', 'Amul', '500 ml', 28, 25, 40, 'milk', '8901262010016'],
    ['Amul Butter', 'Amul', '100 g', 58, 52, 18, 'butter', '8901262150019'],
    ['Fresh Paneer', 'Mother Dairy', '200 g', 90, 78, 12, 'paneer', '8904004400125'],
    ['Brown Bread', 'Harvest Gold', '400 g', 50, 42, 15, 'bread', '8906009070019'],
    ['Farm Eggs (Tray)', 'Local', '6 pcs', 48, 40, 4, 'eggs', '2000000000011'],
  ],
  'Atta, Rice & Dal': [
    ['Aashirvaad Shudh Chakki Atta', 'Aashirvaad', '5 kg', 265, 238, 22, 'wheat', '8901725181215'],
    ['India Gate Basmati Rice', 'India Gate', '1 kg', 145, 126, 16, 'rice', '8906001020014'],
    ['Toor Dal', 'Tata Sampann', '1 kg', 168, 150, 14, 'dal', '8901052004027'],
    ['Sugar', 'Local', '1 kg', 46, 41, 30, 'sugar', '2000000000028'],
    ['Tata Salt', 'Tata', '1 kg', 28, 24, 35, 'salt', '8904043901015'],
  ],
  'Oil, Ghee & Masala': [
    ['Fortune Sunflower Oil', 'Fortune', '1 L', 155, 140, 20, 'oil', '8906007280013'],
    ['Everest Red Chilli Powder', 'Everest', '100 g', 42, 36, 25, 'chili', '8901786140015'],
    ['Black Pepper Whole', 'Catch', '50 g', 75, 64, 9, 'pepper', '8902167000218'],
    ['Dabur Honey', 'Dabur', '250 g', 125, 108, 3, 'honey', '8901207012013'],
  ],
  'Snacks & Munchies': [
    ["Lay's Classic Salted", "Lay's", '52 g', 20, 17, 48, 'chips', '8901491101837'],
    ['Parle-G Biscuits', 'Parle', '250 g', 30, 26, 40, 'cookie', '8901719110016'],
    ['Dairy Milk Chocolate', 'Cadbury', '50 g', 50, 43, 26, 'chocolate', '7622201693053'],
    ['Kissan Tomato Ketchup', 'Kissan', '500 g', 120, 104, 11, 'ketchup', '8901030704055'],
  ],
  'Cold Drinks & Juices': [
    ['Coca-Cola', 'Coca-Cola', '750 ml', 40, 34, 30, 'soda', '8901764012273'],
    ['Real Orange Juice', 'Real', '1 L', 115, 99, 10, 'juice', '8901207040016'],
    ['Bisleri Water', 'Bisleri', '1 L', 20, 15, 60, 'water', '8906017290019'],
    ['Tata Tea Gold', 'Tata', '250 g', 155, 138, 2, 'tea', '8901052082513'],
    ['Nescafe Classic', 'Nescafe', '50 g', 185, 165, 8, 'coffee', '8901058005233'],
  ],
  'Instant & Frozen Food': [
    ['Maggi 2-Minute Noodles', 'Maggi', '280 g', 56, 49, 36, 'noodles', '8901058851427'],
  ],
  'Cleaning Essentials': [
    ['Surf Excel Easy Wash', 'Surf Excel', '1 kg', 135, 118, 14, 'detergent', '8901030673016'],
    ['Lifebuoy Soap', 'Lifebuoy', '4 x 100 g', 112, 98, 20, 'soap', '8901030763016'],
  ],
  'Personal Care': [
    ['Colgate Strong Teeth', 'Colgate', '200 g', 110, 96, 18, 'toothpaste', '8901314010322'],
    ['Clinic Plus Shampoo', 'Clinic Plus', '340 ml', 199, 172, 7, 'lotion', '8901030789016'],
  ],
  'Paan Corner': [
    ['Meetha Paan', 'Local', '1 pc', 25, 15, 50, 'leaf', '2000000000035'],
  ],
};

async function main() {
  const store = await prisma.store.findFirst();
  if (!store) throw new Error('No store found. Register a store first.');
  let added = 0;
  for (const [catName, rows] of Object.entries(CATALOGUE)) {
    const category = await prisma.category.upsert({
      where: { name_storeId: { name: catName, storeId: store.id } },
      update: {},
      create: { name: catName, storeId: store.id },
    });
    for (const [name, brand, unit, sell, buy, stock, ic, barcode] of rows) {
      const exists = await prisma.product.findFirst({ where: { storeId: store.id, name } });
      if (exists) {
        await prisma.product.update({ where: { id: exists.id }, data: { image: icon(ic) } });
        continue;
      }
      await prisma.product.create({
        data: { name, brand, unit, sellingPrice: sell, purchasePrice: buy, stock, image: icon(ic), barcode, gst: 5, categoryId: category.id, storeId: store.id },
      });
      added++;
    }
  }
  const CUSTOMERS: [string, string][] = [
    ['Ramesh Kumar', '9876543210'], ['Sunita Verma', '9893012345'], ['Amit Sahu', '9425098765'],
    ['Priya Dewangan', '9827011223'], ['Mohd. Irfan', '9977155660'], ['Kavita Patel', '9300456789'],
  ];
  for (const [name, mobile] of CUSTOMERS) {
    await prisma.customer.upsert({
      where: { mobile_storeId: { mobile, storeId: store.id } },
      update: {},
      create: { name, mobile, storeId: store.id },
    });
  }
  console.log(`Seeded ${added} products and ${CUSTOMERS.length} customers into "${store.name}".`);
}

main().finally(() => prisma.$disconnect());
