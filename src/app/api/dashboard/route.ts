import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, unauthorizedResponse } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const user = getAuthUser(req);
    if (!user) return unauthorizedResponse();

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    // Today's orders
    const todayOrders = await prisma.order.findMany({
      where: {
        storeId: user.storeId,
        createdAt: { gte: todayStart, lte: todayEnd },
        status: 'COMPLETED',
      },
      select: {
        id: true,
        billNumber: true,
        createdAt: true,
        totalAmount: true,
        paymentMode: true,
        customer: { select: { name: true } },
        items: {
          select: {
            price: true,
            quantity: true,
            product: {
              select: {
                name: true,
                brand: true,
                unit: true,
                category: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    let todaySales = 0;
    let cashSales = 0;
    let upiSales = 0;
    let cardSales = 0;
    let creditSales = 0;
    const billsCount = todayOrders.length;

    const itemMap: Record<string, { name: string; brand: string; unit: string; price: number; quantitySold: number }> = {};
    const categoryMap: Record<string, number> = {};

    for (const order of todayOrders) {
      const amount = Number(order.totalAmount);
      todaySales += amount;
      if (order.paymentMode === 'CASH') cashSales += amount;
      else if (order.paymentMode === 'UPI') upiSales += amount;
      else if (order.paymentMode === 'CREDIT') creditSales += amount;
      else cardSales += amount;

      for (const item of order.items) {
        const pName = item.product?.name || 'Unknown Item';
        const brand = item.product?.brand || '';
        const unit = item.product?.unit || 'pcs';
        const price = Number(item.price);
        const qty = Number(item.quantity);

        if (!itemMap[pName]) {
          itemMap[pName] = { name: pName, brand, unit, price, quantitySold: 0 };
        }
        itemMap[pName].quantitySold += qty;

        const catName = item.product?.category?.name || 'General';
        categoryMap[catName] = (categoryMap[catName] || 0) + (price * qty);
      }
    }

    const bestSellers = Object.values(itemMap)
      .sort((a, b) => b.quantitySold - a.quantitySold)
      .slice(0, 5);

    const categorySales = Object.keys(categoryMap)
      .map(name => ({ name, value: categoryMap[name] }))
      .sort((a, b) => b.value - a.value);

    // Last 7 days revenue (including today) for the trend chart
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 6);
    const weekOrders = await prisma.order.findMany({
      where: { storeId: user.storeId, createdAt: { gte: weekStart, lte: todayEnd }, status: 'COMPLETED' },
      select: { totalAmount: true, createdAt: true },
    });
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      return { date: d.toISOString().slice(0, 10), label: d.toLocaleDateString('en-IN', { weekday: 'short' }), value: 0, bills: 0 };
    });
    for (const o of weekOrders) {
      const d = new Date(o.createdAt);
      d.setHours(0, 0, 0, 0);
      const idx = Math.round((d.getTime() - weekStart.getTime()) / 86400000);
      if (last7Days[idx]) { last7Days[idx].value += Number(o.totalAmount); last7Days[idx].bills += 1; }
    }
    const yesterdaySales = last7Days[5]?.value || 0;

    const recentOrders = [...todayOrders]
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
      .slice(0, 6)
      .map((o) => ({
        id: o.id,
        billNumber: o.billNumber,
        createdAt: o.createdAt,
        customer: o.customer?.name || null,
        amount: Number(o.totalAmount),
        paymentMode: o.paymentMode,
        items: o.items.length,
      }));

    // Low stock
    const lowStockProducts = await prisma.product.findMany({
      where: { storeId: user.storeId, stock: { lte: 5 } },
      take: 10,
      select: { id: true, name: true, stock: true, unit: true }
    });
    
    const lowStockCount = await prisma.product.count({
      where: { storeId: user.storeId, stock: { lte: 5 } }
    });

    // Calculate total credit dues from market
    const creditDueTransactions = await prisma.creditTransaction.findMany({
      where: { storeId: user.storeId },
      select: { type: true, amount: true },
    });
    let totalCreditDue = 0;
    for (const t of creditDueTransactions) {
      if (t.type === 'GIVE_CREDIT') totalCreditDue += Number(t.amount);
      else if (t.type === 'PAYMENT_RECEIVED') totalCreditDue -= Number(t.amount);
    }
    totalCreditDue = Math.max(0, Math.round(totalCreditDue * 100) / 100);

    return NextResponse.json({
      success: true,
      data: {
        todaySales,
        billsCount,
        cashSales,
        upiSales,
        cardSales,
        creditSales,
        yesterdaySales,
        last7Days,
        recentOrders,
        totalCreditDue,
        bestSellers,
        categorySales,
        lowStock: {
          count: lowStockCount,
          items: lowStockProducts.map(p => ({
            id: p.id,
            name: p.name,
            stock: String(p.stock),
            unit: p.unit || 'pcs'
          }))
        }
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to fetch dashboard metrics' },
      { status: 500 },
    );
  }
}
